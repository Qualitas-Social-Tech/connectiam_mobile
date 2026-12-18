import { onMounted, onUnmounted, ref } from 'vue';
import { useFrappeEventListener } from './useFrappeEventListener';
import { socketIO } from '../services/api/socket';
import { authService } from '../services/authService';

/**
 * Composable for listening to doctype events
 * @param {string} doctype - The doctype to subscribe to
 * @param {Function} onListUpdateCallback - Callback when documents of this type are updated
 * @returns {Object} Doctype event utilities
 */
export function useFrappeDocTypeListener(doctype, onListUpdateCallback) {
  const isSubscribed = ref(false);
  
  const subscribeToDocType = () => {
    try {
      // Don't subscribe if not logged in
      if (!authService.isLoggedIn) {
        return;
      }
      
      socketIO.emitDoctypeSubscribe(doctype);
      isSubscribed.value = true;
    } catch (err) {
      console.error(`[Socket] Error subscribing to doctype ${doctype}:`, err);
    }
  };
  
  const unsubscribeFromDocType = () => {
    if (!isSubscribed.value) return;
    
    try {
      socketIO.emitDoctypeUnsubscribe(doctype);
      isSubscribed.value = false;
    } catch (err) {
      console.error(`[Socket] Error unsubscribing from doctype ${doctype}:`, err);
    }
  };
  
  // Listen for list_update events
  const listUpdateListener = useFrappeEventListener('list_update', (data) => {
    if (data.doctype === doctype) {
      onListUpdateCallback(data);
    }
  });
  
  onMounted(() => {
    // Only connect if user is logged in
    if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_SOCKET === 'true') && 
        authService.isLoggedIn && 
        !socketIO.isConnected() && 
        !socketIO.hasAttemptedConnection() && 
        !socketIO.isConnectionDisabled()) {
      socketIO.connect();
    } else if (!authService.isLoggedIn) {
      console.error('[Socket] User not logged in, skipping doctype listener connection');
      return;
    }
    
    // Only subscribe if logged in
    if (authService.isLoggedIn) {
      // Always call subscribe - it will be queued if not connected
      subscribeToDocType();
      
      // Resubscribe on reconnect
      const socket = socketIO.getSocket();
      if (socket) {
        socket.on('reconnect', () => {
          subscribeToDocType();
        });
      }
    }
  });
  
  onUnmounted(() => {
    unsubscribeFromDocType();
  });
  
  return {
    isSubscribed,
    subscribeToDocType,
    unsubscribeFromDocType
  };
} 