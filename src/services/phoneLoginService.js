import { authService } from './authService';
import axiosInstance from './api/axiosInstance';
import { apiMethod } from './api/endpoints';

export const phoneLoginService = {
  /**
   * Handle phone login from SMS deep link
   * @param {Object} params - Parameters from the URL
   * @returns {Promise<Object>} - Login result
   */
  async handleSMSLogin(params) {
    try {
      
      // Extract the token from the URL parameters
      const { token } = params;
      
      if (token) {
        // If there's a login token in the URL, verify it
        return await this.verifyLoginToken(token);
      } else {
        throw new Error('No login token found in URL');
      }
    } catch (error) {
      console.error('Error handling SMS login:', error?.message);
      throw error;
    }
  },

  /**
   * Verify login token from SMS link
   * @param {string} token - Login token from SMS
   */
  async verifyLoginToken(token) {
    try {

      const response = await axiosInstance.get(apiMethod('phone_login.verify_login_link'), {
        params: { token }
      });

      if (import.meta.env.DEV) {
      }
      
      if (response.data && response.data.message === 'Logged In') {
        
        // Update auth service with the complete session data from the single response
        authService.refreshCookieState();
        authService.isLoggedIn = true;
        authService.manualLoginState = true;
        
        // Set user info directly from response
        authService.user = response.data.full_name || response.data.user || 'User';
        
        // Set bootinfo directly from response (no separate API call needed)
        if (response.data.bootinfo) {
          authService.bootinfo = response.data.bootinfo;
        } else {
          // Fallback: construct bootinfo from individual fields if needed
          authService.bootinfo = {
            roles: response.data.roles || [],
            workspace: response.data.bootinfo?.workspace || null
          };
        }

        // NEW: Ensure we have full bootinfo (roles, workspace) by fetching from server
        try {
          const fetchedBootinfo = await authService.fetchBootinfo();
          if (fetchedBootinfo) {
            authService.bootinfo = fetchedBootinfo;
          }
        } catch (bootinfoErr) {
          console.warn('[PhoneLoginService] Could not fetch bootinfo after login:', bootinfoErr);
        }

        // Save complete auth state
        authService._saveState();
        
        return { 
          success: true, 
          message: 'Login successful',
          data: response.data,
          bootinfo: authService.bootinfo
        };
      } else {
        throw new Error('Invalid login token');
      }
    } catch (error) {
      console.error('[PhoneLoginService] Token verification failed:', error?.message);
      
      // Special case: if server returned "Logged In" but with HTTP error status,
      // check if we can still process the login
      if (error.response?.data?.message === 'Logged In') {
        
        try {
          // Update auth service with the response data
          authService.refreshCookieState();
          authService.isLoggedIn = true;
          authService.manualLoginState = true;
          
          // Set user info directly from response
          authService.user = error.response.data.full_name || error.response.data.user || 'User';
          
          // Set bootinfo directly from response
          if (error.response.data.bootinfo) {
            authService.bootinfo = error.response.data.bootinfo;
          } else {
            authService.bootinfo = {
              roles: error.response.data.roles || [],
              workspace: error.response.data.bootinfo?.workspace || null
            };
          }
          
          // NEW: Ensure we have full bootinfo (roles, workspace) by fetching from server
          try {
            const fetchedBootinfo = await authService.fetchBootinfo();
            if (fetchedBootinfo) {
              authService.bootinfo = fetchedBootinfo;
            }
          } catch (bootinfoErr) {
            console.warn('[PhoneLoginService] Could not fetch bootinfo after login (special case):', bootinfoErr);
          }
          
          // Save complete auth state
          authService._saveState();
          
          return { 
            success: true, 
            message: 'Login successful',
            data: error.response.data,
            bootinfo: authService.bootinfo
          };
        } catch (authError) {
          console.error('[PhoneLoginService] Failed to process auth despite "Logged In" message:', authError);
        }
      }
      
      throw new Error(error.response?.data?.message || 'Invalid or expired login link');
    }
  },

  /**
   * Request login link via SMS
   * @param {string} phoneNumber - Phone number with country code
   */
  async requestLoginLink(phoneNumber) {
    try {
      
      const response = await axiosInstance.post(apiMethod('phone_login.request_login_link'), {
        phone_number: phoneNumber
      });
      
      
      // Handle the exact server response format: { status: "success", message: "..." }
      if (response.data && response.data.status === 'success') {
        return { 
          success: true, 
          message: response.data.message || 'Login link sent successfully'
        };
      }
      
      // Fallback: if we have a 200 status and data, consider it successful
      if (response.status === 200 && response.data) {
        return { 
          success: true, 
          message: response.data.message || 'Login link sent successfully'
        };
      }
      
      // If we get here, something went wrong
      throw new Error(response.data?.message || 'Failed to send login link');
    } catch (error) {
      console.error('Login link request failed:', error?.message);
      throw new Error(error.response?.data?.message || error.response?.data?.exc || 'Failed to send login link');
    }
  },

  /**
   * Parse SMS URL and extract parameters
   * @param {string} url - The full URL from SMS
   */
  parseSMSUrl(url) {
    try {
      const urlObj = new URL(url);
      const params = {};
      
      // Extract query parameters
      urlObj.searchParams.forEach((value, key) => {
        params[key] = value;
      });
      
      return params;
    } catch (error) {
      console.error('Error parsing SMS URL:', error);
      return {};
    }
  }
}; 