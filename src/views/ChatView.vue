<template>
  <div class="chat-container">
    <div class="channel-lists">
      <!-- Wrap all channel sections in a scrollable container -->
      <div class="channels-scroll-container thin-scrollbar">
        <!-- Assistant Section -->
        <div v-if="assistantDm" class="assistant-section mb-4">
          <h3 class="section-heading px-4 py-2 text-xs font-semibold uppercase">{{ t('channels.sections.assistant') }}</h3>
          <ChannelListItem 
            :channel="assistantDm" 
            is-dm
            @click="openChat(assistantDm)"
            :stagger-index="0"
          />
        </div>
        <!-- Unread Channels Section -->
        <div v-if="isLoadingUnread || unreadChannels.length > 0" class="unread-channels mb-4">
          <h3 class="section-heading px-4 py-2 text-xs font-semibold uppercase">{{ t('channels.sections.unread') }}</h3>
          <div class="unread-channel-items">
            <!-- Skeleton placeholders for unread channels -->
            <template v-if="isLoadingUnread">
              <ChannelListItem 
                v-for="index in 3" 
                :key="`unread-skeleton-${index}`"
                :is-loading="true"
                :stagger-index="index - 1"
              />
            </template>
            <!-- Actual unread channels -->
            <template v-else>
            <ChannelListItem 
              v-for="(channel, index) in filteredUnreadChannels" 
                :key="channel.name" 
                :channel="channel"
                @click="openChat(channel)" 
                :is-dm="channel.is_direct_message === 1"
                :stagger-index="index"
              />
            </template>
          </div>
        </div>

        <!-- Channels Section -->
        <div class="channels mb-4">
          <div class="flex justify-between items-center px-2 mb-2">
            <h3 class="section-heading px-4 py-2 text-xs font-semibold uppercase">{{ t('channels.sections.channels') }}</h3>
            <button @click="showCreateChannelDialog = true" class="p-1 text-gray-600 dark:text-gray-400 hover:text-primary">
              <i class="fas fa-plus"></i>
            </button>
          </div>
          <!-- Skeleton placeholders for channels -->
          <template v-if="isLoadingChannels">
            <ChannelListItem 
              v-for="index in 5" 
              :key="`channel-skeleton-${index}`"
              :is-loading="true"
              :stagger-index="(isLoadingUnread ? 3 : unreadChannels.length) + index - 1"
            />
          </template>
          <!-- Actual channels -->
          <template v-else>
            <ChannelListItem 
              v-for="(channel, index) in filteredChannels" 
              :key="channel.name" 
              :channel="channel"
              @click="openChat(channel)"
              :stagger-index="unreadChannels.length + index"
            />
          </template>
        </div>

        <!-- Direct Messages Section -->
        <div class="direct-messages">
          <div class="flex justify-between items-center px-2 mb-2">
            <h3 class="section-heading px-4 py-2 text-xs font-semibold uppercase">{{ t('channels.sections.directMessages') }}</h3>
          </div>
          <!-- Skeleton placeholders for direct messages -->
          <template v-if="isLoadingDirectMessages">
            <ChannelListItem 
              v-for="index in 4" 
              :key="`dm-skeleton-${index}`"
              :is-loading="true"
              is-dm
              :stagger-index="(isLoadingUnread ? 3 : unreadChannels.length) + (isLoadingChannels ? 5 : filteredChannels.length) + index - 1"
            />
          </template>
          <!-- Actual direct messages -->
          <template v-else>
            <ChannelListItem 
              v-for="(dm, index) in filteredDirectMessages" 
              :key="dm.name" 
              :channel="dm"
              @click="openChat(dm)" 
              is-dm
              :stagger-index="filteredUnreadChannels.length + filteredChannels.length + index"
            />
          </template>
          
          <!-- Potential DM Users Section -->
          <div v-if="!isLoadingDirectMessages && potentialUsers.length > 0" class="mt-4">
            <h3 class="section-heading px-4 py-2 text-xs font-semibold uppercase">{{ t('channels.sections.potentialUsers') }}</h3>
            <div 
              v-for="(user, index) in potentialUsers" 
              :key="user.name" 
              @click="startDirectMessage(user.name)"
              class="flex items-center p-2 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <div class="mr-3">
                <UserAvatar 
                  :user-image="user.user_image" 
                  :fallback-name="user.full_name || user.name" 
                  :user-id="user.name"
                  :show-online-status="true"
                  size="w-10 h-10"
                  :use-background-loading="true"
                  :stagger-index="unreadChannels.length + filteredChannels.length + filteredDirectMessages.length + index"
                />
              </div>
              <div>
                <div class="font-medium">{{ user.full_name || user.name }}</div>
                <div class="text-xs text-gray-500">{{ user.email }}</div>
                <!-- User roles badges -->
                <div v-if="user.roles && user.roles.length > 0" class="flex flex-wrap gap-1 mt-1">
                  <span 
                    v-for="role in user.roles" 
                    :key="role" 
                    class="px-2 py-0.5 text-xs rounded-full role-badge"
                    :class="getRoleBadgeClass(role)"
                  >
                    {{ role }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Add bottom padding to prevent navbar overlap -->
        <div class="pb-24"></div>
      </div>
    </div>

    <!-- Create Channel Dialog -->
    <div v-if="showCreateChannelDialog" class="fixed inset-0 flex items-center justify-center z-50" style="background-color: rgba(0,0,0,0.5);">
      <div class="rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl" style="background-color: var(--card-background); color: var(--text-primary);">
        <CreateChannelForm @cancel="showCreateChannelDialog = false" @created="handleChannelCreated" @openChannel="openChat" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch, onBeforeUnmount, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import ChannelListItem from '../components/chat/ChannelListItem.vue';
import CreateChannelForm from '../components/chat/CreateChannelForm.vue';
import UserAvatar from '../components/common/UserAvatar.vue';
import { useChannels } from '../composables/useChannels';
import { useFrappeEventListener } from '../composables/useFrappeEventListener';
import axios from '../services/api/axiosInstance';
import { useI18n } from 'vue-i18n';
import { markMultipleChannelsAsRead } from '../utils/markAsRead.js';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';

const router = useRouter();
const route = useRoute();
const { t } = useI18n();
const { 
  channels, 
  directMessages, 
  unreadChannels, 
  allRavenUsers,
  getPotentialDmUsers,
  fetchChannels, 
  fetchDirectMessages, 
  fetchUnreadChannels,
  fetchAllRavenUsers,
  createDirectMessageChannel,
  fetchUnreadCounts,
  updateChannelLastMessage
} = useChannels();

const potentialUsers = computed(() => getPotentialDmUsers.value);

// Identify the special Assistent DM channel
const isAssistantDmChannel = (channel) => {
  if (!channel) return false;
  const isDm = channel.is_direct_message === 1 || channel.type === 'dm';
  if (!isDm) return false;
  const displayName = (channel.other_user_name || channel.channel_name || '').toString().trim().toLowerCase();
  return displayName === 'assistent';
};

// The dedicated Assistant DM channel object, if present
const assistantDm = computed(() => {
  const dm = directMessages.value.find(isAssistantDmChannel);
  // If it's unread and appears in unreadChannels, we still show the pinned instance above
  return dm || null;
});

// Check if we are in a chat detail view
const isInChatDetail = computed(() => {
  return route.path.match(/^\/chat\/[^\/]+$/);
});

const showCreateChannelDialog = ref(false);

// Track if a refresh is in progress to prevent concurrent refreshes
const isRefreshing = ref(false);

// Track initial loading state
const isInitialLoading = ref(true);

// Loading states for different sections
const isLoadingChannels = ref(true);
const isLoadingDirectMessages = ref(true);
const isLoadingUnread = ref(true);

// For the user list, we'll create a simple image component that handles authentication
// Since this is a dynamic list, we can't use the composable directly in the loop

// Watch for changes in the route to refresh channels when returning to ChatView
watch(
  () => route.path,
  (path) => {
    if (path === '/chat') {
      refreshChannels();
    }
  }
);

// Watch for unread channels updates and sort them by timestamp
watch(
  () => unreadChannels.value,
  (newUnreadChannels) => {
    // Create a new sorted array instead of modifying the original
    const sortedUnread = [...newUnreadChannels].sort((a, b) => {
      const aIsAssistant = isAssistantDmChannel(a);
      const bIsAssistant = isAssistantDmChannel(b);
      if (aIsAssistant && !bIsAssistant) return -1;
      if (!aIsAssistant && bIsAssistant) return 1;
      return getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time);
    });
    
    // Check if order has changed before updating
    const orderChanged = JSON.stringify(newUnreadChannels.map(c => c.name + c.last_message_time)) !== 
                         JSON.stringify(sortedUnread.map(c => c.name + c.last_message_time));
    
    if (orderChanged) {
      nextTick(() => {
        unreadChannels.value = sortedUnread;
      });
    }
  }
);

// Watch for changes in channels to sort them by timestamp
watch(
  [() => channels.value, () => directMessages.value],
  (newValues, oldValues) => {
    // Avoid direct reactive updates to prevent infinite loops
    // Instead of updating the values directly, wrap in nextTick
    // and only update if truly changed
    
    // Sort channels by most recent message
    const [newChannels, newDirectMessages] = newValues;
    const sortedChannels = [...newChannels].sort((a, b) => {
      return getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time);
    });
    
    // Sort direct messages by most recent message
    const sortedDMs = [...newDirectMessages].sort((a, b) => {
      const aIsAssistant = isAssistantDmChannel(a);
      const bIsAssistant = isAssistantDmChannel(b);
      if (aIsAssistant && !bIsAssistant) return -1;
      if (!aIsAssistant && bIsAssistant) return 1;
      return getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time);
    });
    
    // Use stringified comparison to avoid triggering another update if nothing changed
    const channelsChanged = JSON.stringify(newChannels.map(c => c.name + c.last_message_time)) !== 
                          JSON.stringify(sortedChannels.map(c => c.name + c.last_message_time));
    
    const dmsChanged = JSON.stringify(newDirectMessages.map(c => c.name + c.last_message_time)) !== 
                      JSON.stringify(sortedDMs.map(c => c.name + c.last_message_time));
    
    // Only update if the order actually changed
    if (channelsChanged) {
      nextTick(() => {
        channels.value = sortedChannels;
      });
    }
    
    if (dmsChanged) {
      nextTick(() => {
        directMessages.value = sortedDMs;
      });
    }
  }
);

// Filter and sort channels for display
const filteredChannels = computed(() => {
  return channels.value
    .filter(channel => !unreadChannels.value.some(uc => uc.name === channel.name))
    .sort((a, b) => getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time));
});

// Filter unread channels excluding Assistant (shown in its own section)
const filteredUnreadChannels = computed(() => {
  return unreadChannels.value
    .filter(ch => !isAssistantDmChannel(ch))
    .sort((a, b) => getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time));
});

// Filter and sort direct messages for display
const filteredDirectMessages = computed(() => {
  return directMessages.value
    .filter(dm => !isAssistantDmChannel(dm))
    .filter(dm => !unreadChannels.value.some(uc => uc.name === dm.name))
    .sort((a, b) => {
      const aIsAssistant = isAssistantDmChannel(a);
      const bIsAssistant = isAssistantDmChannel(b);
      if (aIsAssistant && !bIsAssistant) return -1;
      if (!aIsAssistant && bIsAssistant) return 1;
      return getTimestampForSorting(b.last_message_time) - getTimestampForSorting(a.last_message_time);
    });
});

// Refresh all channel data
const refreshChannels = async () => {
  // Prevent concurrent refreshes
  if (isRefreshing.value) {
    return;
  }

  isRefreshing.value = true;
  
  // Set loading states during refresh
  if (!isInitialLoading.value) {
    isLoadingChannels.value = true;
    isLoadingDirectMessages.value = true;
    isLoadingUnread.value = true;
  }
  
  try {
    // Just call fetchChannels once, it will handle everything
    await fetchChannels(true);
    
    // After channels are fetched, update unread counts
    await fetchUnreadCounts();
  } catch (error) {
    console.error('Error refreshing channels:', error);
  } finally {
    // Always reset the refreshing and loading flags
    isRefreshing.value = false;
    isLoadingChannels.value = false;
    isLoadingDirectMessages.value = false;
    isLoadingUnread.value = false;
    isInitialLoading.value = false;
  }
};

// Set up socket event listeners - moved to top-level setup context
// Create a debounced version of refreshChannels
let refreshTimeout = null;
const debouncedRefresh = () => {
  if (refreshTimeout) clearTimeout(refreshTimeout);
  refreshTimeout = setTimeout(() => {
    refreshChannels().catch(err => console.error('Error refreshing channels:', err));
  }, 300);
};

// Function to handle channel update events
const handleChannelUpdate = (event) => {
  const { type, channelId, timestamp, messageDetails } = event.detail;
  
  // Only handle messages for the current view if needed
  if (type === 'message_created' || type === 'unread_count_updated') {
    debouncedRefresh();
  }
};

// Listen for the consolidated channel update event
window.addEventListener('channel-updated', handleChannelUpdate);

// Listen for new channel creation
const channelUpdateListener = useFrappeEventListener('doc_update', (data) => {
  if (data.doctype === 'Raven Channel') {
    debouncedRefresh();
  }
});

// Clean up event listeners on component unmount
onBeforeUnmount(() => {
  window.removeEventListener('channel-updated', handleChannelUpdate);
});

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingChannels.value = false;
    isLoadingDirectMessages.value = false;
    isLoadingUnread.value = false;
    isInitialLoading.value = false;
  }, 10000); // 10 second timeout

  try {
    // Single fetch call to get all channel data
    await fetchChannels(true);
    
    // Then fetch other data
    await Promise.all([
      fetchUnreadChannels(),
      fetchAllRavenUsers()
    ]);

    // Mark all messages as read when navigating to the chat list view
    await markAllMessagesAsRead();
  } catch (error) {
    console.error('Error loading initial chat data:', error);
  } finally {
    // Clear the timeout and set loading states to false after initial load
    clearTimeout(timeoutId);
    isLoadingChannels.value = false;
    isLoadingDirectMessages.value = false;
    isLoadingUnread.value = false;
    isInitialLoading.value = false;
  }
});

// Handle successful channel creation
const handleChannelCreated = () => {
  showCreateChannelDialog.value = false;
  refreshChannels();
};

// Get initials for a name (for avatar)
const getInitials = (name) => {
  if (!name) return '';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

// Get class for role badge based on role name
const getRoleBadgeClass = (role) => {
  // Custom colors for specific roles
  switch (role.toLowerCase()) {
    case 'admin':
    case 'administrator':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    case 'system manager':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    case 'manager':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case 'member':
    case 'raven user':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
    default:
      // Calculate a consistent color based on the role name
      const hash = role.split('').reduce((hash, char) => char.charCodeAt(0) + hash, 0);
      const colorIndex = hash % 5; // 5 different color options
      
      const colors = [
        'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
        'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
        'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
        'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
        'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200'
      ];
      
      return colors[colorIndex];
  }
};

// Start a new direct message with a user
const startDirectMessage = async (userId) => {
  try {
    // Create the DM channel
    const channelId = await createDirectMessageChannel(userId);
    
    if (channelId) {
      // Refresh channels to ensure the new DM channel is properly loaded
      await fetchChannels(true);
      
      // Now navigate to the channel
      router.push(`/chat/${channelId}`);
    }
  } catch (error) {
    console.error('Error starting direct message:', error);
  }
};

const openChat = (channel) => {
  // Make sure the channel exists in our channels list first
  // This helps ensure all channel data is ready before navigation
  let existingChannel;
  
  if (channel.is_direct_message === 1) {
    existingChannel = directMessages.value.find(dm => dm.name === channel.name);
  } else {
    existingChannel = channels.value.find(ch => ch.name === channel.name);
  }
  
  // If channel wasn't found in our lists, we should refresh first
  if (!existingChannel && !isRefreshing.value) {
    refreshChannels().then(() => {
      // After refresh, proceed with navigation
      navigateToChannel(channel);
    });
  } else {
    // Channel exists, proceed with navigation directly
    navigateToChannel(channel);
  }
};

// Separate function to handle the actual navigation
const navigateToChannel = (channel) => {
  // Navigate to channel directly without query parameters
  router.push(`/chat/${channel.name}`);
};

const showSearch = () => {
  router.push('/chat/search');
};

const showSavedMessages = () => {
  router.push('/chat/saved');
};

const createChannel = () => {
  router.push('/chat/create-channel');
};

const createDirectMessage = () => {
  router.push('/chat/create-dm');
};

// Format a timestamp for display
const formatMessageTime = (timestamp) => {
  if (!timestamp) return '';
  
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  // Today, show time only
  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  
  // Yesterday, show "Yesterday"
  if (diffDays === 1) {
    return t('channels.time.yesterday');
  }
  
  // Within last 7 days, show day of week
  if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  
  // Older, show date
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

// Get timestamp for sorting (handles different timestamp formats)
const getTimestampForSorting = (timestamp) => {
  if (!timestamp) return 0;
  
  try {
    // Parse the timestamp to ensure it's a valid date
    return new Date(timestamp).getTime();
  } catch (e) {
    console.error('Invalid timestamp format:', timestamp);
    return 0;
  }
};

// Mark all messages as read when navigating to the chat list view
const markAllMessagesAsRead = async () => {
  try {
    // Get unread channels
    const unreadChannelsData = await fetchUnreadChannels();
    
    // If there are unread channels, mark them all as read
    if (unreadChannelsData && unreadChannelsData.length > 0) {
      const channelIds = unreadChannelsData.map(channel => channel.name);
      
      // Call the centralized utility to mark all messages as read
      await markMultipleChannelsAsRead(channelIds, 'chat-view-bulk');
      
      // Update unread counts
      await fetchUnreadCounts();
    }
  } catch (error) {
    console.error('Error marking all messages as read:', error);
  }
};
</script>

<style scoped>
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  max-height: 100vh;
  max-height: 100dvh;
  overflow: hidden;
}

.chat-header {
  border-bottom: 1px solid var(--divider-color);
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 10;
  background-color: var(--app-background);
}

.channel-lists {
  flex: 1; 
  overflow: hidden;
  position: relative;
}

.channels-scroll-container {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0.5rem;
  padding-bottom: var(--navbar-safe-height); /* Extra padding for navbar and safe area */
  -webkit-overflow-scrolling: touch; /* Smooth scrolling on iOS */
}

.search-bar {
  padding: 0 16px 12px;
  background: transparent;
}

.search-box {
  background-color: rgba(0, 0, 0, 0.05);
  border: 1px solid var(--divider-color);
}

@media (prefers-color-scheme: dark), (light-mode: dark) {
  .search-box {
    background-color: var(--app-background);
  }
}

.bg-background {
  background-color: var(--color-background);
}

.bg-dark {
  background-color: var(--color-background-dark);
}

.unread-channels {
  margin-bottom: 1rem;
}

.unread-channel-items {
  margin-bottom: 10px;
  border-radius: 6px;
  background: transparent !important; /* Ensure the background is transparent */
}

.section-heading {
  color: #4B5563; /* gray-600 for light mode */
  font-size: 12px;
  margin-top: 12px;
  margin-bottom: 4px;
  font-weight: 700;
  padding-left: 16px;
}

:root {
  --accent-color: #7C3AED;
}

/* Add new styles for dark mode avatars */
.bg-primary {
  background-color: var(--accent-color);
}

@media (prefers-color-scheme: dark) {
  /* Fix avatar background in dark mode */
  .bg-primary {
    background-color: #4B5563 !important; /* gray-600 - darker but not too dark */
  }
  
  /* Ensure text is always visible */
  .bg-primary span, 
  .text-white {
    color: white !important;
    font-weight: 600;
  }
}

/* Role badge styles similar to ChannelListItem */
.role-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
  font-weight: 500;
  white-space: nowrap;
  height: 1.25rem;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  border: 1px solid transparent;
  transition: all 0.2s ease;
}
</style>

<style>
/* Light Mode Styles */
body:not(.dark) .section-heading {
  color: #4B5563 !important; /* gray-600 for light mode */
}

body:not(.dark) .channel-list-item {
  background-color: transparent !important;
}

body:not(.dark) .channel-list-item .channel-name {
  color: #1F2937 !important; /* dark gray for light mode */
}

body:not(.dark) .channel-list-item .channel-message,
body:not(.dark) .channel-list-item .channel-time {
  color: #6B7280 !important; /* medium gray for light mode */
}

.assistant-section .section-heading {
  color: var(--accent-color);
}

/* Dark Mode Styles */
body.dark .section-heading {
  color: #E5E7EB !important; /* gray-200 for dark mode */
}

body.dark .channel-list-item {
  background-color: transparent !important;
}

body.dark .channel-list-item .channel-name { 
  color: white !important; 
}

body.dark .channel-list-item .channel-message,
body.dark .channel-list-item .channel-time {
  color: #D1D5DB !important;
}

/* Media Query Fallback for systems without class-based theme toggle */
@media (prefers-color-scheme: dark) {
  body:not(.light) .section-heading {
    color: #E5E7EB !important; /* gray-200 for dark mode */
  }
  
  body:not(.light) .channel-list-item .channel-name {
    color: white !important;
  }
  
  body:not(.light) .channel-list-item .channel-message,
  body:not(.light) .channel-list-item .channel-time {
    color: #D1D5DB !important;
  }
}

/* Role badge styles */
.role-badge:hover {
  transform: translateY(-1px);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}

/* Skeleton loading animation */
.skeleton-loader {
  animation: skeleton-pulse 1.5s ease-in-out infinite;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
}

.dark .skeleton-loader {
  background: linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%);
  background-size: 200% 100%;
}

@keyframes skeleton-pulse {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

/* Add staggered skeleton animation for better visual effect */
.channel-list-item:nth-child(2) .skeleton-loader {
  animation-delay: 0.1s;
}

.channel-list-item:nth-child(3) .skeleton-loader {
  animation-delay: 0.2s;
}

.channel-list-item:nth-child(4) .skeleton-loader {
  animation-delay: 0.3s;
}

.channel-list-item:nth-child(5) .skeleton-loader {
  animation-delay: 0.4s;
}
</style> 