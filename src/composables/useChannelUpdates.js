import { ref, onMounted, onUnmounted } from 'vue';

export function useChannelUpdates(updateChannelLastMessage) {
  // Keep track of whether setup has been done
  const isSetup = ref(false);
  
  const refreshChannelPreview = (channelId, timestamp, messageDetails) => {
 
    // Format the message details if needed
    let formattedDetails = messageDetails;
    
    if (typeof messageDetails === 'string' && !messageDetails.startsWith('{')) {
      // Convert plain text to an object
      formattedDetails = { content: messageDetails };
    } else if (!messageDetails) {
      // Create default message details if none provided
      formattedDetails = { content: "New message" };
    }
    
    // Use the global refreshChannelPreview if available
    if (window.app && window.app.refreshChannelPreview) {
      window.app.refreshChannelPreview(channelId, timestamp, formattedDetails);
    } else {
      // Fall back to the provided updateChannelLastMessage function
      updateChannelLastMessage(channelId, timestamp, formattedDetails);
    }
  };
  
  const setupListeners = () => {
    if (isSetup.value) return;
    
    // Listen for the unread_channel_count_updated event
    window.addEventListener('unread_channel_count_updated', handleUnreadCountUpdated);
    
    // Listen for the message_created event
    window.addEventListener('message_created', handleMessageCreated);
    
    // Listen for message updates in the chat view
    window.addEventListener('new-message-received', handleNewMessageReceived);
    
    isSetup.value = true;
  };
  
  const handleUnreadCountUpdated = (event) => {
    // Make sure event.detail exists before destructuring
    if (!event || !event.detail) {
      console.warn('[ChannelUpdates] Received unread_channel_count_updated event with null or missing detail');
      return;
    }
    const { channelId, timestamp, messageDetails, last_message_time, last_message_timestamp, type } = event.detail;

    // Skip if it's a global update without a specific channel
    if (type === 'global_update' || !channelId) {
      return;
    }
    
    // Use either timestamp, last_message_timestamp, or last_message_time in that order of preference
    const finalTimestamp = timestamp || last_message_timestamp || last_message_time || new Date().toISOString();
    
    refreshChannelPreview(channelId, finalTimestamp, messageDetails);
  };
  
  const handleMessageCreated = (event) => {
    const data = event.detail;

    if (data.channel_id) {
      // Create appropriate message details object from the data
      const messageDetails = {
        content: data.content || data.text || "New message",
        message_id: data.name || data.message_id || `temp-${Date.now()}`,
        owner: data.sent_by || data.owner || "Unknown"
      };
      
      refreshChannelPreview(
        data.channel_id,
        data.creation || data.timestamp || new Date().toISOString(),
        messageDetails
      );
    }
  };
  
  const handleNewMessageReceived = (event) => {
    const messageData = event.detail.message;

    if (messageData && messageData.channel) {
      // Create appropriate message details object
      const messageDetails = {
        content: messageData.text || messageData.content || "New message",
        message_id: messageData.name || `temp-${Date.now()}`,
        owner: messageData.owner || messageData.sent_by || "Unknown"
      };
      
      refreshChannelPreview(
        messageData.channel,
        messageData.creation || messageData.timestamp || new Date().toISOString(),
        messageDetails
      );
    }
  };
  
  const cleanupListeners = () => {
    window.removeEventListener('unread_channel_count_updated', handleUnreadCountUpdated);
    window.removeEventListener('message_created', handleMessageCreated);
    window.removeEventListener('new-message-received', handleNewMessageReceived);
    isSetup.value = false;
  };
  
  onMounted(() => {
    setupListeners();
  });
  
  onUnmounted(() => {
    cleanupListeners();
  });
  
  return {
    refreshChannelPreview,
    setupListeners,
    cleanupListeners
  };
} 