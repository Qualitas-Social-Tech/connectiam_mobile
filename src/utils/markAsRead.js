import axios from 'axios';

// Store pending mark as read operations with timestamps
const pendingMarkAsRead = new Map();
const DEBOUNCE_DELAY = 1000; // 1 second debounce

/**
 * Mark messages as read for a channel with debouncing to prevent duplicate calls
 * @param {string} channelId - The channel ID to mark as read
 * @param {string} source - Source of the call (for debugging)
 * @returns {Promise<boolean>} - Whether the API call was actually made
 */
export const markChannelAsRead = async (channelId, source = 'unknown') => {
  if (!channelId) {
    console.warn(`[MarkAsRead] No channel ID provided from source: ${source}`);
    return false;
  }

  const now = Date.now();
  const existing = pendingMarkAsRead.get(channelId);

  // If there's a recent call for this channel, skip it
  if (existing && (now - existing.timestamp) < DEBOUNCE_DELAY) {
    return false;
  }

  // Store this call
  pendingMarkAsRead.set(channelId, {
    timestamp: now,
    source: source
  });

  // Clean up old entries (older than debounce delay)
  for (const [id, data] of pendingMarkAsRead.entries()) {
    if (now - data.timestamp > DEBOUNCE_DELAY) {
      pendingMarkAsRead.delete(id);
    }
  }

  try {
    await axios.post('/api/method/raven.api.raven_channel.mark_all_messages_as_read', {
      channel_ids: [channelId]
    });
    return true;
  } catch (error) {
    console.error(`[MarkAsRead] Error marking channel ${channelId} as read:`, error);
    // Remove from pending on error so it can be retried
    pendingMarkAsRead.delete(channelId);
    throw error;
  }
};

/**
 * Mark multiple channels as read (used for bulk operations like ChatView)
 * @param {string[]} channelIds - Array of channel IDs
 * @param {string} source - Source of the call
 * @returns {Promise<boolean>} - Whether the API call was made
 */
export const markMultipleChannelsAsRead = async (channelIds, source = 'unknown') => {
  if (!channelIds || channelIds.length === 0) {
    console.warn(`[MarkAsRead] No channel IDs provided from source: ${source}`);
    return false;
  }

  try {
    await axios.post('/api/method/raven.api.raven_channel.mark_all_messages_as_read', {
      channel_ids: channelIds
    });
    
    // Update the pending map to prevent duplicate calls for these channels
    const now = Date.now();
    channelIds.forEach(id => {
      pendingMarkAsRead.set(id, {
        timestamp: now,
        source: source
      });
    });
    
    return true;
  } catch (error) {
    console.error(`[MarkAsRead] Error marking multiple channels as read:`, error);
    throw error;
  }
}; 