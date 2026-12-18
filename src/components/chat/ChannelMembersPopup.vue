<template>
  <div 
    v-if="showPopup" 
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 theme-popup"
    @click.self="closePopup"
  >
    <div :class="['rounded-lg w-full max-w-md max-h-[80vh] overflow-hidden shadow-xl flex flex-col', isLightMode ? 'light-popup' : 'bg-white dark:bg-gray-800']">
      <div :class="['p-4 flex justify-between items-center', isLightMode ? 'light-popup-header' : 'border-b border-gray-200 dark:border-gray-700']">
        <h3 :class="['text-lg font-semibold', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">
          {{ t('channels.info.channelInfo') }}
          <span class="ml-2 px-2 py-0.5 rounded-full text-xs channel-type-badge"
                :class="getChannelTypeClass()">
            <i v-if="channel?.type === 'Private'" class="fas fa-lock mr-1"></i>
            <i v-else-if="channel?.type === 'Open'" class="fas fa-globe mr-1"></i> 
            <i v-else class="fas fa-users mr-1"></i>
            <span class="align-middle">{{ t(`channels.types.${channel?.type?.toLowerCase()}`) }}</span>
          </span>
        </h3>
        <button 
          @click="closePopup" 
          :class="['p-1 rounded-full', isLightMode ? 'light-close-btn' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700']"
        >
          <i class="fas fa-times"></i>
        </button>
      </div>

      <!-- Channel Description Section -->
      <div v-if="channel?.channel_description" :class="['p-4', isLightMode ? 'light-popup-header' : 'border-b border-gray-200 dark:border-gray-700']">
        <p :class="[isLightMode ? 'light-text-secondary' : 'text-sm text-gray-700 dark:text-gray-300']">{{ channel.channel_description }}</p>
      </div>

      <div :class="['p-4', isLightMode ? 'light-popup-header' : 'border-b border-gray-200 dark:border-gray-700']">
        <div v-if="channel?.type === 'Open'" :class="['text-center text-sm mb-2', isLightMode ? 'light-text-secondary' : 'text-gray-600 dark:text-gray-400']">
          {{ t('channels.info.openChannelExplanation') }}
        </div>
        <div v-if="channel?.type === 'Public'" :class="['text-center text-sm mb-2', isLightMode ? 'light-text-secondary' : 'text-gray-600 dark:text-gray-400']">
          {{ t('channels.info.publicChannelExplanation') }}
        </div>
      </div>

      <div class="overflow-y-auto max-h-[60vh] p-4">
        <div 
          v-for="member in channelMembers" 
          :key="member.name"
          class="flex items-center py-2"
        >
          <div class="mr-3">
            <UserAvatar 
              :user-image="member.user_image" 
              :fallback-name="member.full_name || member.name" 
              size="w-10 h-10"
            />
          </div>
          <div class="flex-1">
            <div :class="['font-medium flex items-center', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">
              {{ member.full_name || member.name }}
              <div v-if="member.is_admin" class="admin-badge px-2 py-0.5 rounded-md text-xs font-medium ml-2">
                {{ t('channels.info.channelAdmin') }}
              </div>
            </div>
            <div :class="['text-xs', isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-400']">{{ member.email }}</div>
            <!-- Display user roles as tags -->
            <div v-if="member.roles && member.roles.length" class="flex flex-wrap gap-1 mt-1">
              <span 
                v-for="role in member.roles" 
                :key="role" 
                class="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded"
              >
                {{ role }}
              </span>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Add Leave button to bottom of the member popup (for non-DMs) -->
      <div :class="['p-4 mt-auto flex flex-col space-y-2', isLightMode ? 'light-popup-footer' : 'border-t border-gray-200 dark:border-gray-700']">
        <button 
          v-if="isChannelAdmin && channel?.type !== 'Open' && !isDm" 
          @click="async () => { await fetchRavenUsers(); $emit('show-add-members'); }" 
          class="w-full py-2 bg-primary text-white rounded-md flex items-center justify-center hover:bg-primary-dark"
        >
          <i class="fas fa-user-plus mr-2"></i> {{ t('channels.info.addMembers') }}
        </button>
        
        <button 
          v-if="isInitialDataLoaded && !isDm && channel?.type !== 'Open' && (channel?.type !== 'Public' || isCurrentUserMember)" 
          @click="$emit('leave-channel')" 
          class="w-full py-2 bg-yellow-500 text-white rounded-md flex items-center justify-center hover:bg-yellow-600"
        >
          <i class="fas fa-sign-out-alt mr-2"></i> {{ t('channels.info.leaveChannel') }}
        </button>
        <!-- Keep Delete button only for admins -->
        <button 
          v-if="isChannelAdmin" 
          @click="$emit('delete-channel')" 
          class="w-full py-2 bg-red-500 text-white rounded-md flex items-center justify-center hover:bg-red-600"
        >
          <i class="fas fa-trash-alt mr-2"></i> {{ t('channels.info.deleteChannel') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import axios from '../../services/api/axiosInstance';
import { getStoredTheme, THEMES } from '../../utils/themeUtils';
import UserAvatar from '../common/UserAvatar.vue';

const { t } = useI18n();

const props = defineProps({
  channel: {
    type: [Object, null],
    default: null
  },
  showPopup: {
    type: Boolean,
    default: false
  },
  currentUserId: {
    type: String,
    default: ''
  },
  isDm: {
    type: Boolean,
    default: false
  },
  isInitialDataLoaded: {
    type: Boolean,
    default: false
  },
  isCurrentUserMember: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits([
  'close',
  'leave-channel',
  'delete-channel',
  'show-add-members'
]);

// Channel members state
const channelMembers = ref([]);

// Check if current user is a channel admin
const isChannelAdmin = computed(() => {
  // Find the current user in the channel members list
  const currentUser = channelMembers.value.find(member => member.name === props.currentUserId);
  return currentUser?.is_admin === 1 || currentUser?.is_admin === true;
});

// Check if we're in light mode
const isLightMode = computed(() => {
  // Check local storage or document body class
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Fetch channel members
const fetchChannelMembers = async () => {
  if (!props.channel?.name || props.isDm) return;
  
  try {
    const response = await axios.get('/api/method/raven.api.chat.get_channel_members', {
      params: {
        channel_id: props.channel.name
      }
    });

    if (response.data.message) {
      // Convert the response to array if it's an object
      const membersArray = Array.isArray(response.data.message) 
        ? response.data.message 
        : Object.values(response.data.message);
      
      // Filter out any null or undefined values and ensure each member has required fields
      channelMembers.value = membersArray
        .filter(member => member && member.name)
        .map(member => ({
          name: member.name,
          full_name: member.full_name || member.name,
          email: member.email || '',
          user_image: member.user_image || null,
          is_admin: member.is_admin || false,
          roles: member.roles || []
        }));
    }
  } catch (error) {
    console.error('Error fetching channel members:', error);
    channelMembers.value = [];
  }
};

// Fetch channel members when the channel changes
watch(() => props.channel, () => {
  fetchChannelMembers();
}, { immediate: true, deep: true });

// Fetch when the popup is shown
watch(() => props.showPopup, (newValue) => {
  if (newValue) {
    fetchChannelMembers();
  }
});

// Load members on mount
onMounted(() => {
  if (props.showPopup) {
    fetchChannelMembers();
  }
});

// Fetch Raven users (when needed for add members)
const fetchRavenUsers = async () => {
  try {
    const response = await axios.get('/api/method/raven.api.raven_users.get_list');
    return response.data;
  } catch (error) {
    console.error('Error fetching users:', error);
    return null;
  }
};

// Get channel type class for styling
const getChannelTypeClass = () => {
  if (props.isDm) return '';
  
  // Use the channel.type field
  const type = props.channel?.type ? props.channel.type.toLowerCase() : '';
  
  switch (type) {
    case 'open':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'private':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'public':
    default:
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
  }
};

// Get initials from a name
const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

// Convert relative image URLs to absolute
const getImageUrl = (imageUrl) => {
  if (!imageUrl) {
    return null;
  }
  
  // If the URL is absolute (starts with http), use it directly
  if (imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // Otherwise, prepend the Frappe API URL 
  return `${import.meta.env.VITE_FRAPPE_API_URL}${imageUrl}`;
};

// Handle image loading errors
const handleImageError = (event) => {
  event.target.style.display = 'none';
  // Only if the next element is a span (initials fallback)
  if (event.target.nextElementSibling && event.target.nextElementSibling.tagName === 'SPAN') {
    event.target.nextElementSibling.style.display = 'block';
  }
};

// Close the popup
const closePopup = () => {
  emit('close');
};
</script>

<style scoped>
.bg-primary {
  background-color: var(--accent-color);
}
.bg-primary span {
  color: white;
  font-weight: 600;
}

/* Dark mode fixes for avatar - using class-based approach */
:global(.dark) .bg-primary {
  background-color: #4B5563 !important; /* gray-600 - darker but not too dark */
}

:global(.dark) .bg-primary span, 
:global(.dark) .text-white {
  color: white !important;
  font-weight: 600;
}

.admin-badge {
  background-color: #EF4444;
  color: white;
}

/* Direct light mode styles without relying on utility classes */
.light-popup {
  background-color: white !important;
  border: 1px solid #E5E7EB;
}

.light-popup-header {
  border-bottom: 1px solid #E5E7EB;
}

.light-popup-footer {
  border-top: 1px solid #E5E7EB;
}

.light-text {
  color: #111827 !important;
}

.light-text-secondary {
  color: #374151 !important;
}

.light-close-btn {
  color: #6B7280;
}

.light-close-btn:hover {
  background-color: #F3F4F6;
  color: #374151;
}
</style> 