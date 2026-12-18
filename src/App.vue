<script setup>
import NavBar from './components/NavBar.vue';
import { ref, onMounted, computed, provide, onUnmounted } from 'vue';
import { applyTheme, getStoredTheme } from './utils/themeUtils';
import { useRouter, useRoute } from 'vue-router';
import { i18n } from './i18n';
import { useFrappeSocket } from './composables/useFrappeSocket';
import { useFrappeDocTypeListener } from './composables/useFrappeDocTypeListener';
import { useFrappeEventListener } from './composables/useFrappeEventListener';
import { useChannels } from './composables/useChannels';
import { useChannelUpdates } from './composables/useChannelUpdates';
import { useNotifications } from './composables/useNotifications';
import { useUserActiveStates } from './composables/useUserActiveStates';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { authService } from './services/authService';
import axiosInstance from './services/api/axiosInstance';
import { setStoredLanguage } from './utils/languageUtils';
import { phoneLoginService } from './services/phoneLoginService';

const loading = ref(false);
const router = useRouter();
const route = useRoute();

// Initialize push notifications system
const { 
  notificationsEnabled, 
  registerPushNotifications, 
  notificationToken
} = useNotifications();

// Initialize socket connection
const { isConnected, connect } = useFrappeSocket({
  autoConnect: false, // Don't auto-connect immediately
  onConnectionError: (error) => {
    console.error('[Socket] Connection error in App.vue:', error);
  }
});

// Force socket connection if user is logged in
if (authService.isLoggedIn) {
  connect(); // This will check login state internally
}

// Only initialize channels and other authenticated features if user is logged in
let channelsComposable = null;
let fetchUnreadChannels = null;
let fetchChannels = null;
let fetchUnreadCounts = null;
let updateChannelLastMessage = null;
let channels = ref([]);
let directMessages = ref([]);
let unreadChannels = ref([]);

if (authService.isLoggedIn) {
  // Initialize user active states for online status indicators
  useUserActiveStates();
  
  // Get channels methods for global updates only if authenticated
  channelsComposable = useChannels();
  const channelsData = channelsComposable;
  
  fetchUnreadChannels = channelsData.fetchUnreadChannels;
  fetchChannels = channelsData.fetchChannels;
  fetchUnreadCounts = channelsData.fetchUnreadCounts;
  updateChannelLastMessage = channelsData.updateChannelLastMessage;
  channels = channelsData.channels; // Make channels reactive data available
  directMessages = channelsData.directMessages; // Make directMessages reactive data available
  unreadChannels = channelsData.unreadChannels; // Make unreadChannels reactive data available
}

// Use the channel updates composable only if user is authenticated
let refreshChannelPreview = null;
if (authService.isLoggedIn && updateChannelLastMessage) {
  const { refreshChannelPreview: updateFn } = useChannelUpdates(updateChannelLastMessage);
  refreshChannelPreview = updateFn;
}

// Make the refreshChannels function available globally for socket event handlers
window.app = {
  refreshChannels: () => {
    if (!authService.isLoggedIn || !fetchChannels || !fetchUnreadCounts) {
      return Promise.resolve();
    }
    return fetchChannels(true)
      .then(() => fetchUnreadCounts())
      .catch(err => console.error('Error refreshing channel data:', err));
  },
  fetchUnreadCounts: () => {
    if (!authService.isLoggedIn || !fetchUnreadCounts) {
      return Promise.resolve();
    }
    return fetchUnreadCounts()
      .catch(err => console.error('Error fetching unread counts globally:', err));
  },
  refreshChannelPreview: (channelId, timestamp, messageDetails) => {
    if (!authService.isLoggedIn || !refreshChannelPreview) {
      return;
    }
    
    // Create structured message details if it's a simple string
    if (typeof messageDetails === 'string') {
      messageDetails = { content: messageDetails };
    }
    
    // If message details is null but we have other info, create a basic one
    if (!messageDetails && channelId && timestamp) {
      messageDetails = { content: "New message" };
    }
    
    // Convert to a JSON string if it's an object, to match the format from the server
    const formattedDetails = typeof messageDetails === 'object' 
      ? JSON.stringify(messageDetails) 
      : messageDetails;
    
    // Directly update the channel
    if (updateChannelLastMessage) {
      updateChannelLastMessage(channelId, timestamp, formattedDetails);
    }
  },
  // Consolidated handler for channel updates to reduce duplicate processing
  handleChannelUpdate: (channelId, timestamp, messageDetails) => {
    if (!authService.isLoggedIn || !updateChannelLastMessage || !fetchUnreadCounts) {
      return;
    }
    
    // Avoid duplicate refreshes with debouncing
    clearTimeout(window.unreadCountRefreshTimeout);
    
    // Convert to a JSON string if it's an object
    const formattedDetails = typeof messageDetails === 'object' 
      ? JSON.stringify(messageDetails) 
      : messageDetails;
    
    // 1. Update the channel's last message
    updateChannelLastMessage(channelId, timestamp, formattedDetails);
    
    // 2. Get the current route to check if we're already viewing this channel
    const currentRoute = router.currentRoute.value;
    const viewingThisChannel = currentRoute.params.id === channelId;
    
    // 3. If not viewing this channel, refresh unread counts 
    if (!viewingThisChannel) {
      window.unreadCountRefreshTimeout = setTimeout(() => {
        fetchUnreadCounts().catch(err => 
          console.error('Error updating unread counts after event:', err)
        );
      }, 200);
    }
  }
};

// Provide the fetchUnreadCounts method to be used by child components
provide('refreshUnreadCounts', fetchUnreadCounts || (() => {
  return Promise.resolve();
}));

// Listen for all Raven-related document updates - only if authenticated
const ravenDoctypes = [
  'Raven Channel',
  'Raven Chat',
  'Raven Chat Message',
  'Raven Chat Profile',
  'Raven Chat Settings',
  'Raven Chat Member'
];

// Subscribe to each Raven doctype only if user is authenticated
if (authService.isLoggedIn) {
  ravenDoctypes.forEach(doctype => {
    useFrappeDocTypeListener(doctype, (data) => {
      refreshChannelData();
    });
  });

  // Listen for all unread count updates
  useFrappeEventListener('raven:unread_channel_count_updated', (data) => {
    // We now handle this through the consolidated event listener
    // This listener is kept for backward compatibility only
    // The actual handling is done in window.app.handleChannelUpdate
  });

  // Listen for generic list_update events
  useFrappeEventListener('list_update', (data) => {
    if (data.doctype && data.doctype.startsWith('Raven')) {
      refreshChannelData();
    }
  });

  // Listen for document update events
  useFrappeEventListener('doc_update', (data) => {
    if (data.doctype && data.doctype.startsWith('Raven')) {
      refreshChannelData();
    }
  });
}

// Function to refresh all channel data - only if authenticated
const refreshChannelData = () => {
  // Only refresh if user is authenticated and we're not in a loading state
  if (!authService.isLoggedIn || !fetchChannels || !fetchUnreadCounts || loading.value) {
    return;
  }
  
  // Debounce multiple calls
  clearTimeout(window.channelRefreshTimeout);
  window.channelRefreshTimeout = setTimeout(() => {
    fetchChannels(true)
      .then(() => fetchUnreadCounts())
      .catch(err => console.error('Error refreshing channel data:', err));
  }, 300);
};

// Clean up the event listener when component is unmounted
onUnmounted(() => {
  window.removeEventListener('channel-updated', null);
});

// Configure app URL open handler (for handling push notification deep links)
const setupAppUrlHandler = () => {
  // Only run this on native platforms
  if (Capacitor.isNativePlatform()) {
    CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
      try {
        const urlObj = new URL(url);
        const scheme = urlObj.protocol.replace(':', '');
        const path = urlObj.pathname;
        const searchParams = new URLSearchParams(urlObj.search);
        
        
        // Handle new custom scheme: connectiam://login?token=xyz123
        if (scheme === 'connectiam') {
          const token = searchParams.get('token');

          if (token) {
            // Navigate to the SMS login loading page with the token as a query parameter
            router.isReady().then(() => {
              router.push({
                path: '/sms-login-loading',
                query: { token }
              });
            });
          } else {
            console.warn('No token found in connectiam URL');
            // Navigate to phone login with error
            router.isReady().then(() => {
              router.push({
                path: '/phone-login',
                query: {
                  error: 'no_token',
                  message: 'No login token found in URL'
                }
              });
            });
          }
          return;
        }
        // Check if this is a chat URL
        if (path.startsWith('/chat/')) {
          const channelId = path.replace('/chat/', '');
          // Wait for router to be ready
          router.isReady().then(() => {
            // Navigate to the chat
            router.push(`/chat/${channelId}`);
          });
        }
        // Check if this is a phone_login URL with token
        else if (path === '/phone_login' || path.startsWith('/phone_login')) {
          const token = searchParams.get('token');
          
          if (token) {
            // Navigate to the SMS login loading page with the token
            router.isReady().then(() => {
              router.push({
                path: '/sms-login-loading',
                query: { token }
              });
            });
          } else {
            // No token, navigate to phone login page
            router.isReady().then(() => {
              router.push('/phone-login');
            });
          }
        }
        // Check if this is a phone login URL (keeping for backward compatibility)
        else if (path === '/phonelogin' || path.startsWith('/phonelogin/')) {
          const token = searchParams.get('token');
          
          if (token) {
            // Navigate to the SMS login loading page with the token
            router.isReady().then(() => {
              router.push({
                path: '/sms-login-loading',
                query: { token }
              });
            });
          } else {
            // No token, navigate to phone login page
            router.isReady().then(() => {
              router.push('/phone-login');
            });
          }
        }
      } catch (error) {
        console.error('Error parsing app open URL:', error);
      }
    });
  }
};

// Function to fetch user language preference and set it
const fetchAndSetUserLanguage = async () => {
  // Only fetch if user is logged in
  if (!authService.isLoggedIn) return;
  
  try {
    // First get the current user's ID (email)
    const userResponse = await axiosInstance.get('/api/method/frappe.auth.get_logged_user');
    const userId = userResponse.data?.message;
    
    if (!userId) return;
    
    // Get user data including language from Frappe using the correct user ID
    const response = await axiosInstance.get(`/api/resource/User/${userId}`);
    if (response.data && response.data.data && response.data.data.language) {
      const userLanguage = response.data.data.language;
      
      // Set the language in i18n
      i18n.global.locale.value = userLanguage;
      
      // Store it in local storage
      setStoredLanguage(userLanguage);
      
      // Force axios instance to update its headers
      axiosInstance.defaults.headers['Accept-Language'] = userLanguage;
    }
  } catch (error) {
    console.error('Error fetching user language:', error);
  }
};

onMounted(() => {
  // Configure app URL open handler
  setupAppUrlHandler();
  

  
  // Apply user's theme preference
  const theme = getStoredTheme();
  if (theme) {
    applyTheme(theme);
  }
  
  // Only fetch user data and channels if user is authenticated
  if (authService.isLoggedIn) {
    // Fetch and set user language if logged in
    fetchAndSetUserLanguage();
    
    // Initial channel data fetch
    refreshChannelData();
  } else {
  }
  
  // Set up the consolidated event listener only if authenticated
  if (authService.isLoggedIn) {
    window.addEventListener('channel-updated', (event) => {
      const { type, channelId, timestamp, messageDetails } = event.detail;
      
      // Use the correct handler function
      if (window.app && window.app.refreshChannelPreview) {
        // Only update with message details if we have them
        if (messageDetails) {
          window.app.refreshChannelPreview(channelId, timestamp, messageDetails);
        } else {
          // Just update timestamp if no message details
          window.app.refreshChannelPreview(channelId, timestamp);
        }
      }
    });
  }
  
  // Just log the current setting value - don't enable notifications here
  // Notifications will be initialized after login in the Login component
});
</script>

<template>
  <div class="min-h-screen bg-app-background" style="min-height: 100dvh;">
    <div v-if="loading" class="flex items-center justify-center min-h-screen">
      <div class="text-center">
        <div class="spinner mb-4"></div>
        <p class="text-primary">Loading...</p>
      </div>
    </div>
    
    <template v-else>
      <router-view></router-view>
      <NavBar v-if="$route.meta.requiresAuth !== false" />
    </template>
  </div>
</template>

<style scoped>
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--divider-color);
  border-top: 3px solid var(--accent-color);
  border-radius: 50%;
  margin: 0 auto;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>

<style>
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --navbar-height: 60px;
  --navbar-safe-height: calc(var(--navbar-height) + env(safe-area-inset-bottom));
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
    'Helvetica Neue', Arial, sans-serif;
}
</style>
