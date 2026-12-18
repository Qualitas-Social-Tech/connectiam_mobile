import { io } from "socket.io-client";

// Get site name and socket URL from environment variables
const DEFAULT_SITE_NAME = import.meta.env.VITE_FRAPPE_SITE_NAME || window.location.hostname;
const FRAPPE_URL = import.meta.env.VITE_FRAPPE_API_URL || window.location.origin;

// Max connection attempts before giving up
const MAX_CONNECTION_ATTEMPTS = 3;

export class SocketIO {
  constructor() {
    this.socket = null;
    this.connected = false;
    this.connectionError = null;
    this.connectionAttempted = false;
    this.subscriptionInterval = null;
    this.connectionAttempts = 0;
    this.connectionDisabled = false;
    this.subscriptionQueue = [];
    this.hasConnectionHandler = false;
    
    // Track whether at least one successful connection has happened
    this.didConnectOnce = false;

    // Track connecting state and keep-alive interval
    this.isConnecting = false;
    this.keepAliveInterval = null;
    
    // Site name for namespacing
    this.site_name = DEFAULT_SITE_NAME;
  }

  connect(tokenParams = null) {
    try {
      // If already connected (or in progress), reuse existing socket
      if (this.socket && (this.connected || this.isConnecting || this.socket.connected || this.socket.connecting)) {
        return this.socket;
      }
      
      // Allow reconnection attempts even if connection disabled
      // Only skip if explicitly passed in as an option
      if (tokenParams?.respectDisabled && this.connectionDisabled) {
        return null;
      }
      
      // Reset attempts if we're forcing a connection
      if (tokenParams?.forceReset) {
        this.connectionAttempts = 0;
        this.connectionDisabled = false;
        this.connectionError = null;
      }
      
      // We're attempting a connection
      this.connectionAttempted = true;
      this.connectionAttempts++;
      
      // Use relative path to leverage Vite proxy
      // This avoids CORS issues by having the request appear to come from same origin
      const namespace = `/${this.site_name}`;
      
      // When running in development, connect to local proxy
      // In production, this should be updated to use the actual URL
      let connectionUrl;
      if (import.meta.env.DEV) {
        // Use relative URL to connect through Vite proxy
        connectionUrl = namespace;
      } else {
        // In production, use the full URL
        connectionUrl = `${FRAPPE_URL}${namespace}`;
      }
   
      
      // Set options - Frappe-specific socket.io setup
      const options = {
        withCredentials: true, // Send cookies for authentication
        autoConnect: true,
        forceNew: false, // reuse existing Manager to prevent dupes
        reconnectionAttempts: Infinity, // never give up automatically
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000, // handshake timeout
        pingTimeout: 60000, // allow 60s without server heartbeat before closing
        // transports could be forced if needed
        //transports: ['websocket', 'polling']
      };
      
      // Add token auth if provided
      if (tokenParams?.useToken && tokenParams?.token) {
        const authToken = tokenParams.token();
        options.extraHeaders = {
          'Authorization': `${tokenParams.type} ${authToken}`
        };
      }

      // Create socket with proper Frappe configuration - connect directly to namespace
      this.isConnecting = true;
      this.socket = io(connectionUrl, options);
      
      // Set up listeners
      this.socket.on('connect', () => {

        this.connected = true;
        this.connectionError = null;
        this.connectionAttempts = 0; // Reset counter on successful connection
        
        const isReconnect = this.didConnectOnce; // true if we had already connected once
        this.didConnectOnce = true;
        
        // Process any queued subscriptions
        this.processSubscriptionQueue();
        
        // Notify the rest of the app in case we missed events while offline
        if (isReconnect) {
          window.dispatchEvent(new CustomEvent('socket-reconnected'));
        }
        
        // ---- Keep-alive: emit lightweight ping every 20 s ----
        if (this.keepAliveInterval) clearInterval(this.keepAliveInterval);

        // Timestamp to detect inactivity
        this.lastActivity = Date.now();

        // Update activity timestamp on any inbound event
        this.socket.onAny(() => {
          this.lastActivity = Date.now();
        });

        // Send lightweight ping every 15 s and check for inactivity > 60 s
        this.keepAliveInterval = setInterval(() => {
          const now = Date.now();
          if (this.socket?.connected) {
            this.socket.emit('ping_custom', now);
          }

          // We no longer force a disconnect on inactivity; relying on server pings
        }, 15000);
        
        // Subscribe to all relevant Frappe Chat channels
        setTimeout(() => {
          if (this.socket?.connected) {
            // Subscribe to ALL relevant message events directly
            
            // Subscribe to specific message events
            this.socket.emit('event_subscribe', 'message_created');
            this.socket.emit('event_subscribe', 'message_edited');
            this.socket.emit('event_subscribe', 'message_deleted');
            this.socket.emit('event_subscribe', 'message');
            
            // Subscribe to main Raven Channel doctype for general updates
            this.socket.emit('doctype_subscribe', 'Raven Channel');
           
            // Subscribe to message-specific events
            this.socket.emit('doctype_subscribe', 'Raven Chat Message');
       
            
            // Subscribe to additional chat-related doctypes
            const chatDoctypes = [
              'Raven Chat',
              'Raven Chat Profile',
              'Raven Chat Settings',
              'Raven Chat Member'
            ];
            
            chatDoctypes.forEach(doctype => {
              this.socket.emit('doctype_subscribe', doctype);
            });
            
            // Set up periodic resubscription
            if (this.subscriptionInterval) this.clearSubscriptionInterval();
            this.subscriptionInterval = setInterval(() => {
              if (this.socket?.connected) {
                // Resubscribe to all events
                this.socket.emit('event_subscribe', 'message_created');
                this.socket.emit('event_subscribe', 'message_edited');
                this.socket.emit('event_subscribe', 'message_deleted');
                this.socket.emit('event_subscribe', 'message');
                
                // Resubscribe to all chat doctypes periodically
                this.socket.emit('doctype_subscribe', 'Raven Channel');
                this.socket.emit('doctype_subscribe', 'Raven Chat Message');
                
                chatDoctypes.forEach(doctype => {
                  this.socket.emit('doctype_subscribe', doctype);
                });
              }
            }, 30000);
          }
        }, 1000);
      });
      
      this.socket.on('disconnect', (reason) => {
        this.connected = false;
        this.isConnecting = false;
        // Clear keep-alive interval
        if (this.keepAliveInterval) {
          clearInterval(this.keepAliveInterval);
          this.keepAliveInterval = null;
        }
      });
      
      this.socket.on('connect_error', (error) => {
        console.error(`[Socket] Connection error: ${error.message}`, error);
        this.connectionError = error.message;
        this.connected = false;
        this.isConnecting = false;
        
        // Log detailed error information
        console.error('[Socket] Connection error details:', {
          errorName: error.name,
          errorMessage: error.message,
          errorStack: error.stack,
          transportType: this.socket?.io?.engine?.transport?.name,
          readyState: this.socket?.io?.engine?.readyState,
          connectionUrl: connectionUrl,
          connectionAttempts: this.connectionAttempts
        });
        
        // If we've reached max attempts, disable future connections
        if (this.connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
          this.connectionDisabled = true;
        }
      });
      
      // Add more specific error handlers
      this.socket.on('error', (error) => {
        console.error('[Socket] General socket error:', error);
      });
      
      this.socket.io.on('error', (error) => {
        console.error('[Socket] Transport error:', error);
      });
      
      this.socket.io.on('reconnect_attempt', (attemptNumber) => {
        console.warn(`[Socket] Reconnect attempt ${attemptNumber}`);
      });
      
      this.socket.io.on('reconnect_error', (error) => {
        console.error('[Socket] Reconnection error:', error);
      });
      
      this.socket.io.on('reconnect_failed', () => {
        console.error('[Socket] Failed to reconnect after all attempts');
      });
      
      // Log all events in debug mode
      this.socket.onAny((event, ...args) => {
        // Only log Raven events and important socket events
        if (event.startsWith('raven:') || 
            event === 'connect' || 
            event === 'disconnect' || 
            event === 'connect_error'||
            event === 'message_created') {
        }
        
        // Special handling for Raven events
        if (event.startsWith('raven:')) {
          // Handle user active state updates
          if (event === 'raven:user_active_state_updated' && args[0]) {
            const data = args[0];
            
            // Dispatch custom event for the user active states composable
            window.dispatchEvent(new CustomEvent('user-active-state-updated', {
              detail: {
                user: data.user,
                active: data.active
              }
            }));
          }
          
          // For unread_channel_count_updated, also dispatch a browser event
          if (event === 'raven:unread_channel_count_updated' && args[0] && args[0].channel_id) {
            const data = args[0];
            
            // Extract the necessary data from the event
            const channelId = data.channel_id;
            const timestamp = data.last_message_timestamp || data.last_message_time || new Date().toISOString();
            
            // Extract message details if available, but don't create fake ones
            let messageDetails = data.last_message_details;
            
            // Try to parse message details if they're in string format
            if (typeof messageDetails === 'string' && messageDetails.trim().startsWith('{')) {
              try {
                messageDetails = JSON.parse(messageDetails);
              } catch (e) {
                // If parsing fails, leave as is (don't create fake details)
                messageDetails = null;
              }
            }
            
            // Handle via the global app object for channel list updates
            if (window.app && window.app.refreshChannelPreview) {
              // Use a single consolidated handler to prevent duplicates
              if (messageDetails) {
                window.app.refreshChannelPreview(channelId, timestamp, messageDetails);
              } else {
                // Just update the timestamp without message details
                window.app.refreshChannelPreview(channelId, timestamp);
              }
            } else {
              // Direct update of channel list if no global handler
              // Schedule refresh after a small delay to allow for batching
              setTimeout(() => {
                if (window.refreshChannelData) {
                  window.refreshChannelData();
                }
              }, 200);
            }
            
            // Dispatch a channel-updated event with the data we actually have
            window.dispatchEvent(new CustomEvent('channel-updated', { 
              detail: { 
                type: 'unread_count_updated',
                channelId,
                timestamp,
                sender: data.sent_by,
                messageDetails,
                last_message_time: timestamp,
                last_message_timestamp: timestamp
              }
            }));
            
            // Only dispatch a new-message event if we actually have message details
            // Otherwise, just update unread counts
            if (messageDetails) {
              window.dispatchEvent(new CustomEvent('new-message', { 
                detail: { 
                  channelId,
                  message: {
                    channel: channelId,
                    sent_by: data.sent_by,
                    timestamp: timestamp,
                    creation: timestamp,
                    last_message_time: timestamp,
                    last_message_timestamp: timestamp,
                    content: messageDetails.content,
                    text: messageDetails.text || messageDetails.content, // Prioritize text field for HTML formatting
                    name: messageDetails.message_id || `temp-${Date.now()}`,
                    // Preserve critical fields for proper message type rendering
                    message_type: messageDetails.message_type,
                    file: messageDetails.file,
                    poll_id: messageDetails.poll_id,
                    // Preserve all other message details fields
                    ...messageDetails
                  },
                  messageContent: messageDetails.content
                }
              }));
            } else {
            }
            
            // Always dispatch unread_channel_count_updated for badge counts
            window.dispatchEvent(new CustomEvent('unread_channel_count_updated', { 
              detail: { 
                channelId,
                timestamp,
                last_message_time: timestamp,
                last_message_timestamp: timestamp,
                messageDetails
              }
            }));
          }
        }
        
        // Handle message_created event - this works for any message_created event regardless of prefix
        if (event === 'message_created' && args[0]) {
          const data = args[0];
          
          if (data.channel_id) {
           
            // Extract message details from the nested structure
            const details = data.message_details;
            // Construct the message content from the appropriate fields
            const messageContent = details.content;
            const timestamp = details.creation || details.timestamp || data.creation || new Date().toISOString();
            const sender = details.owner || data.sender || "Unknown";
            const messageId = details.name || data.message_id || `temp-${Date.now()}`;
            const file = details.file;
            const message_type = details.message_type;
            const poll_id = details.poll_id;
            
            // Dispatch a new-message event with the actual message content preserving all fields
            window.dispatchEvent(new CustomEvent('new-message', { 
              detail: { 
                channelId: data.channel_id,
                message: {
                  channel: data.channel_id,
                  sent_by: sender,
                  timestamp: timestamp,
                  creation: timestamp,
                  content: messageContent,
                  text: details.text || messageContent, // Prioritize text field for HTML formatting
                  name: messageId,
                  file: file,
                  message_type: message_type,
                  poll_id: poll_id,
                  // Preserve all other details fields
                  ...details
                },
                messageContent: messageContent
              }
            }));
            
            // Also update the channel list
            window.dispatchEvent(new CustomEvent('channel-updated', { 
              detail: {
                type: 'message_created',
                channelId: data.channel_id,
                messageContent: messageContent,
                timestamp: timestamp,
                sender: sender,
                messageDetails: details
              }
            }));
          }
        }
      });
      
      return this.socket;
      
    } catch (error) {
      console.error(`[Socket] Setup error: ${error.message}`, error);
      console.error('[Socket] Error stack:', error.stack);
      this.connectionError = error.message;
      this.connected = false;
      
      // Increment attempts on error
      if (this.connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
        console.error('[Socket] Maximum connection attempts reached, disabling socket');
        this.connectionDisabled = true;
      }
      
      return null;
    }
  }

  // Add a subscription to the queue or execute immediately if connected
  addToSubscriptionQueue(subscriptionFn) {
    if (!subscriptionFn || typeof subscriptionFn !== 'function') {
      console.error('[Socket] Invalid subscription function provided');
      return;
    }
    
    if (this.connected && this.socket) {
      // If already connected, execute immediately
      subscriptionFn();
    } else {
      // Add to queue to be executed on connection
      this.subscriptionQueue.push(subscriptionFn);
    }
  }
  
  // Process all queued subscriptions
  processSubscriptionQueue() {
    if (this.subscriptionQueue.length > 0) {
      // Execute all queued subscriptions
      this.subscriptionQueue.forEach(subscriptionFn => {
        try {
          subscriptionFn();
        } catch (error) {
          console.error('[Socket] Error executing queued subscription:', error);
        }
      });
      
      // Clear the queue
      this.subscriptionQueue = [];
    }
  }

  disconnect() {
    if (this.socket) {
      if (this.subscriptionInterval) {
        clearInterval(this.subscriptionInterval);
        this.subscriptionInterval = null;
      }
      // Clear keep-alive interval
      if (this.keepAliveInterval) {
        clearInterval(this.keepAliveInterval);
        this.keepAliveInterval = null;
      }
      
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      
      // Clear the subscription queue
      this.subscriptionQueue = [];
    }
  }

  // Reset connection state to try again
  resetConnection() {
    this.connectionAttempts = 0;
    this.connectionDisabled = false;
    this.connectionError = null;
    this.connectionAttempted = false;
    this.subscriptionQueue = [];
    
    // Also disconnect any existing socket
    if (this.socket) {
      this.disconnect();
    }
    
  }

  isConnected() {
    return this.connected;
  }

  getSocket() {
    return this.socket;
  }
  
  hasError() {
    return !!this.connectionError;
  }
  
  getError() {
    return this.connectionError;
  }
  
  hasAttemptedConnection() {
    return this.connectionAttempted;
  }
  
  isConnectionDisabled() {
    return this.connectionDisabled;
  }
  
  // Event emission helpers with safe queueing
  emitDocSubscribe(doctype, docname) {
    if (this.socket && this.connected) {
      this.socket.emit('doc_subscribe', doctype, docname);
    } else {
      this.addToSubscriptionQueue(() => this.emitDocSubscribe(doctype, docname));
    }
  }
  
  emitDocUnsubscribe(doctype, docname) {
    if (this.socket && this.connected) {
      this.socket.emit('doc_unsubscribe', doctype, docname);
    }
  }
  
  emitDocOpen(doctype, docname) {
    if (this.socket && this.connected) {
      this.socket.emit('doc_open', doctype, docname);
    } else {
      this.addToSubscriptionQueue(() => this.emitDocOpen(doctype, docname));
    }
  }
  
  emitDocClose(doctype, docname) {
    if (this.socket && this.connected) {
      this.socket.emit('doc_close', doctype, docname);
    }
  }
  
  emitDoctypeSubscribe(doctype) {
    if (this.socket && this.connected) {
      this.socket.emit('doctype_subscribe', doctype);
    } else {
      this.addToSubscriptionQueue(() => this.emitDoctypeSubscribe(doctype));
    }
  }
  
  emitDoctypeUnsubscribe(doctype) {
    if (this.socket && this.connected) {
      this.socket.emit('doctype_unsubscribe', doctype);
    }
  }

  // Helper function to clear the subscription interval
  clearSubscriptionInterval() {
    if (this.subscriptionInterval) {
      clearInterval(this.subscriptionInterval);
      this.subscriptionInterval = null;
    }
  }
}

// Export a singleton instance
export const socketIO = new SocketIO(); 