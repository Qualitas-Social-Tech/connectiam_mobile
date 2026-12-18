import axios from 'axios';
import { API_CONFIG } from './config';
import { shouldRetry, getRetryDelay } from './retryConfig';
import { getStoredLanguage } from '../../utils/languageUtils';

let authServiceInstance = null;
let routerInstance = null;

export const setAuthService = (service) => {
  authServiceInstance = service;
};

export const setRouter = (router) => {
  routerInstance = router;
};

const createAxiosInstance = () => {
  const instance = axios.create({
    ...API_CONFIG,
    withCredentials: true, // Enable cookies to be sent with requests
    timeout: 30000,
    headers: {
      ...API_CONFIG.headers,
      'Accept-Language': getStoredLanguage(),
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache'
    }
  });

  // Request interceptor
  instance.interceptors.request.use(
    (config) => {
      config.retryCount = 0;
      config.headers['Accept-Language'] = getStoredLanguage();

      return config;
    },
    (error) => {
      console.error('Request Error:', error.message);
      return Promise.reject(error);
    }
  );

  // Response interceptor with retry logic
  instance.interceptors.response.use(
    (response) => {
      return response;
    },
    async (error) => {
      console.error('API error:', error.message, error.response?.status);

      const config = error.config;
      
      if (!config || !config.hasOwnProperty('retryCount')) {
        return Promise.reject(error);
      }

      const shouldRetryRequest = shouldRetry(error, config.retryCount);
      
      if (shouldRetryRequest) {
        config.retryCount += 1;
        const delay = getRetryDelay(config.retryCount);
        await new Promise(resolve => setTimeout(resolve, delay));
        return instance(config);
      }

      const cleanError = {
        message: error.message,
        response: error.response ? {
          status: error.response.status,
          data: error.response.data
        } : null,
        retryCount: config.retryCount
      };
      console.error('Response Error:', cleanError);
      
      return Promise.reject(error);
    }
  );

  // Smart authentication interceptor - only logs out on session-level failures
  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;
      const statusCode = error.response?.status;
      const requestUrl = originalRequest?.url || '';
      
      // Define patterns that should NOT trigger logout (resource-specific failures)
      const resourceSpecificPatterns = [
        '/files/',           // File access endpoints
        '/private/files/',   // Private file access
        '/upload_file',      // File upload endpoints  
        '/api/method/upload_file', // Upload method
        'user_image',        // User avatar/image requests
        '/attachments/',     // File attachments
        '/images/',          // Image resources
        'file_url'           // Any file URL requests
      ];
      
      // Define endpoints that ARE session-critical (should trigger logout)
      const sessionCriticalPatterns = [
        '/api/method/frappe.auth.get_logged_user',
        '/api/method/raven.api.raven_users.get_list', 
        '/api/method/raven.api.raven_channel.get_all_channels',
        '/api/resource/User/',  // But only if not user_image related
        '/api/method/logout',
        '/api/method/login'
      ];
      
      // Check if this is a resource-specific request that shouldn't trigger logout
      const isResourceSpecific = resourceSpecificPatterns.some(pattern => 
        requestUrl.includes(pattern)
      );
      
      // Check if this is a session-critical request
      const isSessionCritical = sessionCriticalPatterns.some(pattern => 
        requestUrl.includes(pattern)
      ) && !isResourceSpecific; // But not if it's also resource-specific
      
      // Only handle auth errors for session-critical endpoints or severe session failures
      const isAuthError = statusCode === 401 || statusCode === 403;
      
      if (isAuthError && !originalRequest._retry && authServiceInstance) {
        // For resource-specific requests, just log the error and let it fail gracefully
        if (isResourceSpecific) {
          console.warn(`[Auth] Resource access failed (${statusCode}): ${requestUrl}. This is normal for deleted/missing resources.`);
          return Promise.reject(error);
        }
        
        // For session-critical requests or multiple 401s, handle as potential session failure
        if (isSessionCritical || statusCode === 401) {
          originalRequest._retry = true;
          
          try {
            // Check if we're still logged in according to our auth service  
            authServiceInstance.refreshCookieState();
            const isLoggedIn = authServiceInstance.isLoggedIn;
            
            // Only retry 401s, not 403s (which are permission-based)
            if (isLoggedIn && statusCode === 401) {
              return instance(originalRequest);
            } else if (statusCode === 401) {
              // True session failure - logout user
              console.warn(`[Auth] Session expired. Logging out user. URL: ${requestUrl}`);
              
              if (authServiceInstance.logout) {
                await authServiceInstance.logout();
              }
              
              disableFirebaseNotifications();
              
              if (routerInstance) {
                routerInstance.push({ 
                  path: '/login', 
                  query: { message: 'Your session has expired. Please log in again.' } 
                });
              } else {
                setTimeout(() => {
                  window.location.href = '/login';
                }, 100);
              }
              return Promise.reject(error);
            } else {
              // 403 on session-critical endpoint - log but don't logout
              console.warn(`[Auth] Permission denied for session-critical endpoint: ${requestUrl}`);
              return Promise.reject(error);
            }
          } catch (refreshError) {
            console.error('[Auth] Session refresh failed:', refreshError);
            
            // Only logout if this was a session refresh failure
            if (authServiceInstance.logout) {
              await authServiceInstance.logout();  
            }
            
            disableFirebaseNotifications();
            
            if (routerInstance) {
              routerInstance.push({ 
                path: '/login', 
                query: { message: 'Your session has expired. Please log in again.' } 
              });
            } else {
              setTimeout(() => {
                window.location.href = '/login';
              }, 100);
            }
            return Promise.reject(refreshError);
          }
        }
        
        // For non-session-critical 403s, just log and continue
        if (statusCode === 403) {
          console.warn(`[Auth] Access denied to: ${requestUrl}. This may be normal for restricted resources.`);
          return Promise.reject(error);
        }
      }

      return Promise.reject(error);
    }
  );

  return instance;
};

// Function to disable Firebase notifications
const disableFirebaseNotifications = () => {
  try {
    // Save preference in localStorage
    localStorage.setItem('notifications_enabled', 'false');
    
    // If application has loaded notification token, unsubscribe it
    const token = localStorage.getItem('notification_token');
    if (token) {
      // Create a one-time axios instance to avoid recursion issues
      const oneTimeAxios = axios.create(API_CONFIG);
      
      // Try to unsubscribe the token
      oneTimeAxios.post('/api/method/raven.api.notification.unsubscribe', {
        fcm_token: token
      }).catch(err => {
        console.error('Failed to unsubscribe notifications during logout:', err);
      });
      
      // Clear the stored token
      localStorage.removeItem('notification_token');
    }
    
  } catch (error) {
    console.error('Error disabling Firebase notifications:', error);
  }
};

export default createAxiosInstance();