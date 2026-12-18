import { ref, onMounted, computed, watch, watchEffect } from 'vue';
import { socketIO } from '../services/api/socket';
import { authService } from '../services/authService';

/**
 * Composable for using the Frappe Socket connection
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.autoConnect - Whether to auto-connect if socket isn't connected
 * @param {Function} options.onConnectionError - Callback when connection error occurs
 * @returns {Object} Socket utilities and state
 */
export function useFrappeSocket(options = {}) {
  const { 
    autoConnect = false, // Changed default to false to respect login state
    onConnectionError = null,
    allowWithoutLogin = false // Added new option
  } = options;
  
  const isConnected = ref(false);
  const connectionError = ref(null);
  const socketId = computed(() => socketIO.getSocket()?.id);
  
  // Status of the last socket test
  const isSocketWorking = ref(false);
  
  /**
   * Connect to the socket server
   * @param {Object} tokenParams - Token parameters for authentication
   */
  const connect = (tokenParams = null) => {
    try {
      // Check if socket is already connected
      if (socketIO.isConnected()) {
        isConnected.value = true;
        return socketIO.getSocket();
      }
      
      if (socketIO.isConnectionDisabled()) {
        return null;
      }
      
      // Only check login state if we're being strict about it
      if (!allowWithoutLogin && !authService.isLoggedIn) {
        return null;
      }
      
      const socket = socketIO.connect(tokenParams);
      isConnected.value = socketIO.isConnected();
      connectionError.value = socketIO.getError();
      
      if (connectionError.value && onConnectionError) {
        onConnectionError(connectionError.value);
      }
      
      return socket;
    } catch (err) {
      console.error('[Socket] Connection error:', err);
      connectionError.value = err.message;
      
      if (onConnectionError) {
        onConnectionError(err);
      }
      return null;
    }
  };
  
  /**
   * Disconnect from the socket server
   */
  const disconnect = () => {
    try {
      socketIO.disconnect();
      connectionError.value = null;
    } catch (err) {
      console.error('[Socket] Disconnect error:', err);
      connectionError.value = err.message;
    }
  };
  
  /**
   * Reset socket connection state to try again
   */
  const resetConnection = () => {
    // Don't reset connection if not logged in
    if (!authService.isLoggedIn) {
      return null;
    }
    
    socketIO.resetConnection();
    connectionError.value = null;
    return connect();
  };
  
  onMounted(() => {
    // Only connect if logged in and autoConnect is true
    if (autoConnect && !socketIO.isConnected() && authService.isLoggedIn) {
      connect();
    }
    
  });
  
  // Watch for connection changes
  watchEffect(() => {
    if (socketIO.isConnected()) {
      isConnected.value = true;
      connectionError.value = null;
      isSocketWorking.value = true;
    } else {
      isConnected.value = false;
      connectionError.value = socketIO.getError();
      isSocketWorking.value = false;
    }
  });
  
  return {
    isConnected,
    connect,
    disconnect,
    resetConnection,
    isSocketWorking,
    connectionError,
    socketId,
    getSocket: () => socketIO.getSocket(),
    isConnectionDisabled: () => socketIO.isConnectionDisabled()
  };
} 