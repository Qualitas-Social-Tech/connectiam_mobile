import router from '../router';

/**
 * Handles navigation from push notifications
 * @param {Object} data Notification data containing channel_id and sitename
 */
export function handleNotificationNavigation(data) {
  if (!data) return;
  
  // Check if we have the required channel info
  if (data.channel_id) {
    // Navigate to the channel
    try {
      // Check if router is ready to handle the navigation
      if (router.isReady()) {
        // Router is ready, navigate immediately to the chat without query params
        router.push(`/chat/${data.channel_id}`);
      } else {
        // Router not ready yet, wait for it
        router.isReady().then(() => {
          router.push(`/chat/${data.channel_id}`);
        }).catch(error => {
          console.error('Router readiness error:', error);
        });
      }
    } catch (error) {
      console.error('Error navigating to channel:', error);
    }
  } else {
    console.warn('No channel_id in notification data, cannot navigate');
  }
}

/**
 * Extract useful data from a push notification
 * @param {Object} notification The notification object
 * @returns {Object} Extracted data
 */
export function extractNotificationData(notification) {
  // Handle different notification formats
  const data = notification.data || 
              (notification.notification && notification.notification.data) || 
              {};
              
  return {
    title: notification.title || (notification.notification && notification.notification.title),
    body: notification.body || (notification.notification && notification.notification.body),
    channel_id: data.channel_id,
    sitename: data.sitename,
    is_thread: data.is_thread === 'true' || data.is_thread === true,
    // Add any other fields you want to extract
  };
} 