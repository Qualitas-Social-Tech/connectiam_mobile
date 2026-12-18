import axiosInstance, { setAuthService } from './api/axiosInstance';
import { API_ENDPOINTS, apiMethod } from './api/endpoints';
import { socketIO } from './api/socket';

class Auth {
  constructor() {
    this.isLoggedIn = false;
    this.user = null;
    this.cookie = null;
    this.manualLoginState = false;
    this.bootinfo = null;

    // Try to restore login state from localStorage
    const storedState = localStorage.getItem('auth_state');
    if (storedState) {
      try {
        const parsedState = JSON.parse(storedState);
        this.isLoggedIn = parsedState.isLoggedIn || false;
        this.user = parsedState.user || null;
        this.manualLoginState = parsedState.isLoggedIn || false;
        this.bootinfo = parsedState.bootinfo || null;
      } catch (e) {
        console.error('Failed to parse stored auth state', e);
      }
    }

    // Also try to detect cookies
    this.refreshCookieState();
  }

  refreshCookieState() {
    try {
      // Parse all cookies into an object
      this.cookie = Object.fromEntries(
        document.cookie
          .split('; ')
          .filter(part => part.includes('='))
          .map((part) => part.split('='))
          .map((d) => [d[0], decodeURIComponent(d[1])])
      );

      // Frappe uses 'user_id', 'sid', or 'full_name' cookies for auth
      const hasUserCookie = this.cookie.user_id && this.cookie.user_id !== 'Guest';
      const hasSidCookie = !!this.cookie.sid;
      
      // Set login state based on cookies or manual state
      const cookieLogin = hasUserCookie || hasSidCookie;
      this.isLoggedIn = cookieLogin || this.manualLoginState;
      
      return this.isLoggedIn;
    } catch (err) {
      console.error('Error refreshing cookie state:', err);
      // Fall back to manual login state if cookie parsing fails
      this.isLoggedIn = this.manualLoginState;
      return this.isLoggedIn;
    }
  }

  _saveState() {
    localStorage.setItem('auth_state', JSON.stringify({
      isLoggedIn: this.isLoggedIn,
      user: this.user,
      bootinfo: this.bootinfo
    }));
  }

  getStoredSession() {
    this.refreshCookieState();
    
    if (!this.isLoggedIn) return null;
    
    return {
      token: this.cookie?.sid || 'manual-session',
      user: this.user || this.cookie?.user_id || this.cookie?.full_name || 'User',
      isLoggedIn: this.isLoggedIn,
      bootinfo: this.bootinfo
    };
  }

  async login(credentials) {
    try {
      if (!credentials?.email || !credentials?.password) {
        return {
          error: 'Email and password are required',
          data: null
        };
      }

      const response = await axiosInstance.post(API_ENDPOINTS.LOGIN, {
        usr: credentials.email,
        pwd: credentials.password,
      });

      // Force refresh cookie state after login
      this.refreshCookieState();
      
      if (response.data.message === 'Logged In' || response.data.message === 'ok') {
        // Even if cookies aren't detected, set manual login state
        this.isLoggedIn = true;
        this.manualLoginState = true;
        this.user = response.data.full_name || credentials.email;
        
        // Fetch bootinfo after successful login
        try {
          await this.fetchBootinfo();
        } catch (bootinfoError) {
          console.error('Failed to fetch bootinfo:', bootinfoError);
        }
        
        this._saveState();
        
        return { 
          error: null, 
          data: {
            isLoggedIn: true,
            user: this.user,
            bootinfo: this.bootinfo
          }
        };
      }
      
      throw new Error('Invalid credentials');
    } catch (err) {
      console.error('Login error:', err?.message);
      return { 
        error: err.response?.data?.message || 'Login failed. Please check your credentials.',
        data: null
      };
    }
  }

  // Fetch bootinfo from Frappe
  async fetchBootinfo() {
    try {
      // Use the custom boot API endpoint
      const response = await axiosInstance.get(apiMethod('boot_api.get_boot'));
      
      if (response.data && response.data.message) {
        const bootData = response.data.message;
        // Store roles and workspace
        this.bootinfo = {
          roles: bootData.roles || [],
          workspace: bootData.connectiam_raven_workspace || null
        };
        this._saveState();
        return this.bootinfo;
      }
      
      throw new Error('Failed to get boot data');
    } catch (error) {
      console.error('Error fetching boot data:', error);
      throw error;
    }
  }

  async logout() {
    try {
      await axiosInstance.get(API_ENDPOINTS.LOGOUT);
      this.isLoggedIn = false;
      this.manualLoginState = false;
      this.user = null;
      this.bootinfo = null;
      this._saveState();
      
      // Disconnect socket on logout
      if (socketIO) {
        socketIO.disconnect();
      }
      
      return { error: null };
    } catch (err) {
      console.error('Logout error:', err);
      // Even if the server logout fails, clear local state
      this.isLoggedIn = false;
      this.manualLoginState = false;
      this.user = null;
      this.bootinfo = null;
      this._saveState();
      
      // Disconnect socket on logout even if server logout failed
      if (socketIO) {
        socketIO.disconnect();
      }
      
      return { error: 'Failed to logout from server, but local session was cleared' };
    }
  }

  async refreshSession() {
    try {
      // Try cookie refresh first
      this.refreshCookieState();
      
      if (this.isLoggedIn) {
        // Verify with server if still logged in
        const response = await axiosInstance.get(API_ENDPOINTS.GET_USER);
        if (response.data?.message) {
          this.user = response.data.message;
          
          // Also refresh bootinfo data
          try {
            await this.fetchBootinfo();
          } catch (error) {
            console.warn('Failed to refresh bootinfo during session refresh');
          }
          
          this._saveState();
          return this.getStoredSession();
        }
      }
      
      // If we get here, session is invalid
      this.isLoggedIn = false;
      this.manualLoginState = false;
      this.bootinfo = null;
      this._saveState();
      throw new Error('Session expired');
    } catch (err) {
      console.error('Session refresh error:', err);
      this.isLoggedIn = false;
      this.manualLoginState = false;
      this.bootinfo = null;
      this._saveState();
      throw new Error('Session expired');
    }
  }

  // Public method to get bootinfo data
  async getBootinfo(forceRefresh = false) {
    // If we have bootinfo data and don't need to refresh, return it
    if (this.bootinfo && !forceRefresh) {
      return this.bootinfo;
    }
    
    // Otherwise fetch it
    if (this.isLoggedIn) {
      try {
        return await this.fetchBootinfo();
      } catch (error) {
        console.error('Failed to get bootinfo:', error);
        return null;
      }
    }
    
    return null;
  }

  // Get the logged-in Frappe user id (e.g., the email/ID, not full name)
  async getFrappeUserId() {
    try {
      this.refreshCookieState();
      if (this.cookie?.user_id && this.cookie.user_id !== 'Guest') {
        return this.cookie.user_id;
      }
      const response = await axiosInstance.get(API_ENDPOINTS.GET_USER);
      if (response?.data?.message) {
        return response.data.message;
      }
      return null;
    } catch (error) {
      console.error('Failed to get Frappe user id:', error);
      return null;
    }
  }
}

// Create single instance of the auth service
export const authService = new Auth();

// Register with axiosInstance for auth handling
setAuthService(authService);

export default authService;