import { onMounted, onUnmounted, ref } from 'vue';
import { socketIO } from '../services/api/socket';
import { authService } from '../services/authService';

/**
 * Composable for listening to Frappe server events
 * @param {string} eventName - Name of the event to listen for
 * @param {Function} callback - Callback function when event is triggered
 * @param {Object} options - Additional options
 * @param {boolean} options.autoConnect - Whether to auto-connect if socket isn't connected
 * @returns {Object} Event listener utilities
 */
export function useFrappeEventListener(eventName, callback, options = {}) {
  const { autoConnect = true } = options;
  const isListening = ref(false);
  const error = ref(null);
  
  const subscribe = () => {
    try {
      // Don't subscribe if not logged in
      if (!authService.isLoggedIn) {
        error.value = 'User not logged in';
        return null;
      }
      
      const socket = socketIO.getSocket();
      
      // Special handling for wildcard
      const isWildcard = eventName === '*';
      
      if (!socket && autoConnect) {
        // Auto-connect if needed
        try {
          socketIO.connect();
        } catch (err) {
          console.warn(`[Socket] Failed to connect socket for event: ${eventName}`, err);
          error.value = err.message;
          return null;
        }
      }
      
      const newSocket = socketIO.getSocket();
      if (!newSocket) {
        const errorMsg = `Socket not connected. Cannot subscribe to event: ${eventName}`;
        console.warn(`[Socket] ${errorMsg}`);
        error.value = errorMsg;
        return null;
      }
      
      // Add the event listener
      try {
        if (isWildcard) {
          // For wildcard, we need to register listeners for common Frappe events
          // since socket.io-client doesn't support true wildcards
          const commonEvents = [
            'message', 'message_created', 'message_edited', 'message_deleted',
            'typing_indicator', 'presence', 'channel_update', 'channel_members_updated',
            'doc_update', 'list_update', 'thread_reply', 'connect', 'disconnect', 'reconnect', 
            'connect_error', 'error',
            // Add Raven-specific prefixed events
            'raven:unread_channel_count_updated', 'raven:message', 'raven:channel_update',
            'raven:typing_indicator'
          ];
          
          // For each common event, add a listener that calls the callback with event name and data
          for (const event of commonEvents) {
            newSocket.on(event, (data) => {
              try {
                callback(event, data);
                
                // Special handling for raven:unread_channel_count_updated - fetch the actual message
                if (event === 'raven:unread_channel_count_updated' && data && data.channel_id) {
                  // Dispatch a custom event to trigger message refresh for this channel
                  window.dispatchEvent(new CustomEvent('new-message', { 
                    detail: { 
                      channelId: data.channel_id,
                      message: {
                        channel: data.channel_id,
                        sent_by: data.sent_by,
                        timestamp: data.last_message_timestamp
                      }
                    }
                  }));
                }
              } catch (err) {
                console.error(`[Socket] Error in wildcard callback for ${event}:`, err);
              }
            });
          }
        } else if (eventName === 'message') {
          // Regular event listener with special handling for message events
          // Wrap callback in try/catch to prevent unhandled exceptions
          newSocket.on(eventName, (data) => {
            try {
              callback(data);
            } catch (err) {
              console.error(`[Socket] Error in event callback for ${eventName}:`, err);
              error.value = err.message;
            }
          });
          
          // Also listen for raven:message and raven:unread_channel_count_updated events
          newSocket.on('raven:message', (data) => {
            try {
              callback(data); // Pass the data to the same callback
            } catch (err) {
              console.error(`[Socket] Error in event callback for raven:message:`, err);
            }
          });
          
          newSocket.on('raven:unread_channel_count_updated', (data) => {
            try {
              // Pass along the data and convert to message format
              if (data && data.channel_id) {
                // Add content field from last_message_details if available
                const messageContent = data.last_message_details?.content || '';
                const messageData = {
                  channel: data.channel_id,
                  owner: data.sent_by,
                  content: messageContent,  // Add content field directly
                  creation: data.last_message_timestamp
                };
                callback(messageData);
                
                // Also dispatch a custom event to trigger message fetch
                window.dispatchEvent(new CustomEvent('new-message', { 
                  detail: { 
                    channelId: data.channel_id,
                    messageContent: messageContent  // Pass message content for easier access
                  }
                }));
              }
            } catch (err) {
              console.error(`[Socket] Error in event callback for raven:unread_channel_count_updated:`, err);
            }
          });
        } else {
          // Regular event listener
          // Wrap callback in try/catch to prevent unhandled exceptions
          newSocket.on(eventName, (data) => {
            try {
              callback(data);
            } catch (err) {
              console.error(`[Socket] Error in event callback for ${eventName}:`, err);
              error.value = err.message;
            }
          });
        }
        
        isListening.value = true;
        error.value = null;
      } catch (err) {
        console.error(`[Socket] Error subscribing to event ${eventName}:`, err);
        error.value = err.message;
      }
      
      return () => {
        unsubscribe();
      };
    } catch (err) {
      console.error(`[Socket] Unexpected error in useFrappeEventListener (${eventName}):`, err);
      error.value = err.message;
      return null;
    }
  };
  
  const unsubscribe = () => {
    try {
      const socket = socketIO.getSocket();
      if (socket && isListening.value) {

        // Special handling for wildcard
        if (eventName === '*') {
          const commonEvents = [
            'message', 'message_created', 'message_edited', 'message_deleted',
            'typing_indicator', 'presence', 'channel_update', 'channel_members_updated',
            'doc_update', 'list_update', 'thread_reply', 'connect', 'disconnect', 'reconnect', 
            'connect_error', 'error',
            // Add Raven-specific prefixed events
            'raven:unread_channel_count_updated', 'raven:message', 'raven:channel_update',
            'raven:typing_indicator'
          ];
          
          for (const event of commonEvents) {
            socket.off(event);
          }
        } else if (eventName === 'message') {
          socket.off(eventName);
          socket.off('raven:message');
          socket.off('raven:unread_channel_count_updated');
        } else {
          socket.off(eventName);
        }
        
        isListening.value = false;
      }
    } catch (err) {
      console.error(`[Socket] Error unsubscribing from event ${eventName}:`, err);
      error.value = err.message;
    }
  };
  
  onMounted(() => {
    // Only attempt to connect if user is logged in
    if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_SOCKET === 'true') && authService.isLoggedIn) {
      // If socket is not connected, try to connect only if not already attempting connection
      if (!socketIO.isConnected() && !socketIO.hasAttemptedConnection() && !socketIO.isConnectionDisabled()) {
        try {
          socketIO.connect();
        } catch (err) {
          console.error('[Socket] Failed to force socket connection:', err);
        }
      }

      // Always subscribe - the queue will handle it if not connected
      subscribe();
    } else if (!authService.isLoggedIn) {
    }
  });
  
  onUnmounted(() => {
    unsubscribe();
  });
  
  return {
    subscribe,
    unsubscribe,
    isListening,
    error
  };
}
