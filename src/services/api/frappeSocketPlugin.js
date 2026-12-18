import { socketIO } from './socket';

// Get the site name from environment variables
const DEFAULT_SITE_NAME = import.meta.env.VITE_FRAPPE_SITE_NAME || window.location.hostname;

/**
 * Vue plugin for Frappe Socket integration
 */
export const frappeSocketPlugin = {
  /**
   * Install method for the plugin
   * @param {Object} app - Vue application instance
   * @param {Object} options - Plugin options
   * @param {boolean} options.autoConnect - Whether to connect automatically
   * @param {Object} options.tokenParams - Token parameters for authentication
   */
  install: (app, options = {}) => {
    const { 
      autoConnect = false,
      tokenParams = null
    } = options;
    
    // Add socket to Vue global properties
    app.config.globalProperties.$frappeSocket = socketIO;
    
    // Make socket accessible via inject
    app.provide('frappeSocket', socketIO);
    
    // Define a global method to connect socket after login
    app.config.globalProperties.$connectSocket = (token = null) => {
      try {
        // Force reconnection by disconnecting first if already connected
        if (socketIO.isConnected()) {
          socketIO.disconnect();
        }
        
        // Reset connection state to avoid cached errors
        socketIO.resetConnection();
        
        // Try to connect 
        const socket = socketIO.connect(token ? { useToken: true, token: () => token, type: 'Bearer' } : null);
        if (socket) {
          return true;
        } else {
          console.warn('[Socket] Failed to initiate connection');
          return false;
        }
      } catch (err) {
        console.error('[Socket] Failed to connect socket:', err);
        return false;
      }
    };
    
    // Also expose this method globally
    window.connectSocketAfterLogin = app.config.globalProperties.$connectSocket;
    
    // Add a mixin to handle socket lifecycle
    app.mixin({
      beforeUnmount() {
        // We don't automatically disconnect to allow persistent connections
        // This can be handled manually when needed
      }
    });
  }
}; 