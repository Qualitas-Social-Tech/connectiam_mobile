<template>
  <div 
    class="channel-list-item flex items-center p-2 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700"
    :class="{
      'bg-gray-50 dark:bg-gray-800': channel?.unread_count > 0,
      'assistant-item': isAssistantDm
    }"
    @click="!isLoading ? $emit('click') : null"
  >
    <!-- Skeleton Loading State -->
    <template v-if="isLoading">
      <div class="channel-icon flex-shrink-0 mr-3">
        <div class="skeleton-loader w-10 h-10 rounded-full"></div>
      </div>
      <div class="channel-info flex-1 min-w-0">
        <div class="flex items-center justify-between mb-1">
          <div class="skeleton-loader h-4 w-32 rounded"></div>
          <div class="skeleton-loader h-3 w-12 rounded"></div>
        </div>
        <div class="skeleton-loader h-3 w-48 rounded"></div>
      </div>
    </template>

    <!-- Normal Content -->
    <template v-else>
      <div class="channel-icon flex-shrink-0 mr-3">
        <div v-if="isDm" class="relative">
          <UserAvatar 
            :user-image="userImageUrl"
            :fallback-name="channel.other_user_name || channel.channel_name"
            :user-id="channel.peer_user_id || channel.other_user_id"
            :show-online-status="true"
            size="w-10 h-10"
            :use-background-loading="true"
            :stagger-index="staggerIndex"
          />
        </div>
        <div v-else class="w-10 h-10 rounded-md bg-card-background border border-divider flex items-center justify-center">
          <!-- Channel icon based on type -->
          <i v-if="channel.type === 'Private'" class="fas fa-lock text-secondary"></i>
          <i v-else-if="channel.type === 'Open'" class="fas fa-globe text-secondary"></i>
          <i v-else class="fas fa-hashtag text-secondary"></i>
        </div>
      </div>
      <div class="channel-info flex-1 min-w-0">
        <div class="flex items-center justify-between">
          <div class="flex items-center max-w-[70%]">
            <div class="channel-name font-medium truncate max-w-full">
              {{ isDm ? (channel.other_user_name || channel.channel_name) : channel.channel_name }}
            </div>
          </div>
          <div 
            class="channel-time text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap flex-shrink-0" 
            v-if="getTimestamp()"
          >
            {{ formatTimestamp(getTimestamp()) }}
          </div>
        </div>
        <div class="channel-message text-sm truncate text-gray-500 dark:text-gray-400">
          <span v-if="channel.last_message_sender && channel.last_message_sender !== currentUser" class="font-medium sender-name">
            {{ channel.last_message_sender_name || channel.last_message_sender }}: 
          </span>
          {{ getLastMessage() }}
        </div>
        
        <!-- User roles badges for DM channels -->
        <div v-if="isDm && channel.peer_user_roles && channel.peer_user_roles.length > 0" class="flex flex-wrap gap-1 mt-1">
          <span 
            v-for="role in channel.peer_user_roles" 
            :key="role" 
            class="px-2 py-0.5 text-xs rounded-full role-badge"
            :class="getRoleBadgeClass(role)"
          >
            {{ role }}
          </span>
        </div>
      </div>
      <div v-if="channel.unread_count > 0" :class="['unread-badge ml-2 flex items-center justify-center min-w-[20px] h-5 px-1.5 py-0.5 text-white text-xs font-semibold rounded-full', isAssistantDm ? 'assistant-badge' : 'bg-primary']">
        {{ channel.unread_count > 99 ? '99+' : channel.unread_count }}
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useBackgroundImageLoader } from '../../composables/useBackgroundImageLoader';
import UserAvatar from '../common/UserAvatar.vue';

const props = defineProps({
  channel: {
    type: Object,
    required: false, // Make this optional to support skeleton loading
    default: () => ({})
  },
  isDm: {
    type: Boolean,
    default: false
  },
  isSelected: {
    type: Boolean,
    default: false
  },
  isChannel: {
    type: Boolean,
    default: false
  },
  userIsOnline: {
    type: Boolean,
    default: false
  },
  staggerIndex: {
    type: Number,
    default: 0
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

const { t } = useI18n();
defineEmits(['click']);
// Identify the special Assistent DM channel
const isAssistantDm = computed(() => {
  if (!props.channel) return false;
  const isDm = props.channel.is_direct_message === 1 || props.channel.type === 'dm';
  if (!isDm) return false;
  const displayName = (props.channel.other_user_name || props.channel.channel_name || '').toString().trim().toLowerCase();
  return displayName === 'assistent';
});


const currentUser = computed(() => 'current_user');

// Use background image loader for user avatar in DM channels
const userImageUrl = computed(() => props.channel.user_image);
const { imageUri: authenticatedUserImageUri, isLoading: userImageLoading, error: userImageError } = useBackgroundImageLoader(userImageUrl, {
  delay: 300, // Wait 300ms for channels to render first
  stagger: 75, // Stagger each avatar by 75ms
  staggerIndex: props.staggerIndex,
  priority: 'low' // Low priority for background loading
});

const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};



// Format timestamp for display
const formatTimestamp = (timestamp) => {
  if (!timestamp) return '';
  
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    // Today, show time only in 24h format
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
  } catch (error) {
    console.error('Error formatting timestamp:', error, timestamp);
    return '';
  }
};

// Get the best available timestamp
const getTimestamp = () => {
  // Try all possible timestamp fields in order of preference
  return props.channel.last_message_time || 
         props.channel.last_message_timestamp || 
         props.channel.modified || 
         props.channel.creation || 
         new Date().toISOString();
};

// Get last message text, checking all possible fields
const getLastMessage = () => {
  // Check for last_message_details first (it may be a JSON string)
  if (props.channel.last_message_details) {
    try {
      // Check if it's a string that needs parsing or already an object
      const details = typeof props.channel.last_message_details === 'string' 
        ? JSON.parse(props.channel.last_message_details)
        : props.channel.last_message_details;
      
      // Return content from the parsed details if available
      if (details && details.content) {
        return details.content;
      }
    } catch (e) {
      console.error('Could not read the last message preview:', e);
    }
  }
  
  // Fall back to checking other fields
  const message = props.channel.last_message || 
                 props.channel.content || 
                 props.channel.message || 
                 props.channel.text;
  
  // Always return a string, even if all fields are undefined
  if (message === undefined || message === null || message === '') {
    return t('channels.noMessagesYet');
  }
  
  return message;
};

// Get role badge class for DM channels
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
</script>

<style>
/* Global styles that apply in both light and dark modes */
body:not(.dark) .channel-list-item {
  background-color: transparent !important;
}

body:not(.dark) .channel-list-item .channel-name {
  color: #1F2937 !important; /* dark gray for light mode */
}

body:not(.dark) .channel-list-item .channel-message, 
body:not(.dark) .channel-list-item .channel-time,
body:not(.dark) .channel-list-item .sender-name {
  color: #6B7280 !important; /* medium gray for light mode */
}

/* Dark mode styles */
body.dark .channel-list-item {
  background-color: transparent !important;
}

body.dark .channel-list-item .channel-name {
  color: white !important;
}

body.dark .channel-list-item .channel-message,
body.dark .channel-list-item .channel-time,
body.dark .channel-list-item .sender-name {
  color: #D1D5DB !important; /* light gray for dark mode */
}

/* Media query fallback for systems without class-based theme */
@media (prefers-color-scheme: dark) {
  body:not(.light) .channel-list-item .channel-name {
    color: white !important;
  }
  
  body:not(.light) .channel-list-item .channel-message, 
  body:not(.light) .channel-list-item .channel-time,
  body:not(.light) .channel-list-item .sender-name {
    color: #D1D5DB !important;
  }
}

/* Role badge styles */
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

.role-badge:hover {
  transform: translateY(-1px);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}
</style>

<style scoped>
.channel-list-item {
  transition: background-color 0.2s;
}

.unread-badge {
  background-color: var(--accent-color, #7C3AED);
  color: white;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 500;
  padding: 0.125rem 0.5rem;
  min-width: 1.5rem;
  text-align: center;
}

.group-icon .svg-fill {
  fill: #6B7280;
}

.group-icon .svg-stroke {
  stroke: #6B7280;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bg-primary {
  background-color: var(--accent-color);
}

/* Make assistant DM more visually distinct */
.assistant-item .channel-name {
  color: var(--accent-color) !important;
}

.assistant-badge {
  background: linear-gradient(135deg, #7f1d1d 0%, #b91c1c 40%, #dc2626 70%, #ef4444 100%);
  box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 4px 10px rgba(239, 68, 68, 0.35);
  animation: assistant-badge-pulse 1.8s ease-in-out infinite;
}

@keyframes assistant-badge-pulse {
  0% {
    transform: scale(1);
    box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 4px 10px rgba(239, 68, 68, 0.35);
  }
  50% {
    transform: scale(1.06);
    box-shadow: 0 0 0 2px rgba(255,255,255,0.95), 0 6px 16px rgba(239, 68, 68, 0.55);
  }
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 4px 10px rgba(239, 68, 68, 0.35);
  }
}

@media (prefers-color-scheme: dark) {
  .assistant-badge {
    box-shadow: 0 0 0 2px rgba(17,24,39,0.9), 0 4px 12px rgba(239, 68, 68, 0.45);
  }
  @keyframes assistant-badge-pulse {
    0% {
      transform: scale(1);
      box-shadow: 0 0 0 2px rgba(17,24,39,0.85), 0 4px 12px rgba(239, 68, 68, 0.45);
    }
    50% {
      transform: scale(1.06);
      box-shadow: 0 0 0 2px rgba(17,24,39,0.9), 0 8px 18px rgba(239, 68, 68, 0.65);
    }
    100% {
      transform: scale(1);
      box-shadow: 0 0 0 2px rgba(17,24,39,0.85), 0 4px 12px rgba(239, 68, 68, 0.45);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .assistant-badge {
    animation: none;
  }
}

/* Dark mode adjustments */
@media (prefers-color-scheme: dark) {
  .group-icon .svg-fill {
    fill: #D1D5DB;
  }
  
  .group-icon .svg-stroke {
    stroke: #D1D5DB;
  }
  
  /* Fix avatar initials in dark mode */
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

/* Add a class for non-DM initials avatar */
.default-avatar-initials {
  font-weight: 600;
  font-size: 1rem;
  letter-spacing: 0.02em;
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
</style> 