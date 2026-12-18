<template>
  <div 
    v-if="showPopup" 
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 theme-popup"
    @click.self="closePopup"
  >
    <div :class="['rounded-lg w-full max-w-md max-h-[80vh] overflow-hidden shadow-xl', isLightMode ? 'light-popup' : 'bg-white dark:bg-gray-800']">
      <div :class="['p-4 flex justify-between items-center', isLightMode ? 'light-popup-header' : 'border-b border-gray-200 dark:border-gray-700']">
        <h3 :class="['text-lg font-semibold', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">{{ t('channels.info.addMembersTitle') }}</h3>
        <button 
          @click="closePopup" 
          :class="['p-1 rounded-full', isLightMode ? 'light-close-btn' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700']"
        >
          <i class="fas fa-times"></i>
        </button>
      </div>

      <div :class="['p-4', isLightMode ? 'light-popup-header' : 'border-b border-gray-200 dark:border-gray-700']">
        <input 
          v-model="memberSearchQuery" 
          type="text" 
          :placeholder="t('channels.info.searchUsers')" 
          :class="['w-full p-2 rounded-md', isLightMode ? 'light-input' : 'border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white']"
          @input="searchMembers"
        />
      </div>

      <div class="overflow-y-auto max-h-[40vh] p-4">
        <!-- Loading indicator -->
        <div v-if="isLoadingUsers" class="flex justify-center py-4">
          <div class="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
        </div>
        
        <!-- Empty state -->
        <div v-else-if="filteredUsers.length === 0" :class="['text-center py-4', isLightMode ? 'light-text-secondary' : 'text-gray-500']">
          No users found
        </div>
        
        <!-- User list -->
        <div v-else>
          <div 
            v-for="user in filteredUsers" 
            :key="user.name"
            class="flex items-center justify-between py-2 px-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md"
          >
            <div class="flex items-center">
              <div class="mr-3">
                <UserAvatar 
                  :user-image="user.user_image" 
                  :fallback-name="user.full_name || user.name" 
                  size="w-10 h-10"
                />
              </div>
              <div>
                <div :class="['font-medium', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">{{ user.full_name || user.name }}</div>
                <div :class="['text-xs', isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-400']">{{ user.email }}</div>
              </div>
            </div>
            <div>
              <button 
                @click="toggleUserSelection(user)" 
                class="p-1 rounded-md"
                :class="selectedUsers.includes(user.name) ? 'bg-primary text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'"
              >
                <i :class="selectedUsers.includes(user.name) ? 'fas fa-check' : 'fas fa-plus'"></i>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div :class="['p-4 flex justify-between', isLightMode ? 'light-popup-footer' : 'border-t border-gray-200 dark:border-gray-700']">
        <div :class="['text-sm', isLightMode ? 'light-text-secondary' : 'text-gray-700 dark:text-gray-300']">
          {{ selectedUsers.length }} selected
        </div>
        <div class="flex">
          <button 
            @click="closePopup" 
            :class="['px-4 py-2 rounded-md mr-2', isLightMode ? 'light-cancel-btn' : 'text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600']"
          >
            Cancel
          </button>
          <button 
            @click="addMembers" 
            class="px-4 py-2 rounded-md bg-primary text-white"
            :disabled="selectedUsers.length === 0 || isAddingMembers"
          >
            <i v-if="isAddingMembers" class="fas fa-spinner fa-spin mr-2"></i>
            Add to Channel
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import axios from '../../services/api/axiosInstance';
import { getStoredTheme, THEMES } from '../../utils/themeUtils';
import UserAvatar from '../common/UserAvatar.vue';

const { t } = useI18n();

const props = defineProps({
  showPopup: {
    type: Boolean,
    default: false
  },
  channelId: {
    type: String,
    required: true
  },
  channelMembers: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['close', 'members-added']);

// Local state
const memberSearchQuery = ref('');
const filteredUsers = ref([]);
const selectedUsers = ref([]);
const isLoadingUsers = ref(false);
const isAddingMembers = ref(false);
const allRavenUsers = ref([]);

// Check if we're in light mode
const isLightMode = computed(() => {
  // Check local storage
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Reset state when popup opens or closes
watch(() => props.showPopup, (newValue) => {
  if (newValue) {
    fetchRavenUsers();
  } else {
    selectedUsers.value = [];
    memberSearchQuery.value = '';
  }
});

// Fetch Raven users (when needed for add members)
const fetchRavenUsers = async () => {
  isLoadingUsers.value = true;
  
  try {
    const response = await axios.get('/api/method/raven.api.raven_users.get_list');
    
    if (response.data && response.data.message) {
      allRavenUsers.value = response.data.message;
      searchMembers();
    }
  } catch (error) {
    console.error('Error fetching users:', error);
  } finally {
    isLoadingUsers.value = false;
  }
};

// Search members based on the query
const searchMembers = () => {
  if (!memberSearchQuery.value.trim()) {
    filteredUsers.value = allRavenUsers.value.filter(user => 
      // Filter out users who are already members
      !props.channelMembers.some(member => member.name === user.name)
    );
    return;
  }
  
  const query = memberSearchQuery.value.toLowerCase();
  filteredUsers.value = allRavenUsers.value.filter(user => {
    // Filter out users who are already members
    if (props.channelMembers.some(member => member.name === user.name)) {
      return false;
    }
    
    // Search by name or email
    return (
      (user.full_name && user.full_name.toLowerCase().includes(query)) ||
      (user.name && user.name.toLowerCase().includes(query)) ||
      (user.email && user.email.toLowerCase().includes(query))
    );
  });
};

// Toggle user selection
const toggleUserSelection = (user) => {
  if (selectedUsers.value.includes(user.name)) {
    selectedUsers.value = selectedUsers.value.filter(u => u !== user.name);
  } else {
    selectedUsers.value.push(user.name);
  }
};

// Add members to channel
const addMembers = async () => {
  if (selectedUsers.value.length === 0) return;
  
  isAddingMembers.value = true;
  
  try {
    const response = await axios.post('/api/method/raven.api.raven_channel_member.add_channel_members', {
      channel_id: props.channelId,
      members: selectedUsers.value
    });
    
    if (response.data.message) {
      // Emit success event to parent
      emit('members-added');
      
      // Close popup
      closePopup();
    }
  } catch (error) {
    console.error('Error adding members:', error);
  } finally {
    isAddingMembers.value = false;
  }
};

// Convert relative image URLs to absolute
const getImageUrl = (imageUrl) => {
  if (!imageUrl) return null;
  
  // If the URL is absolute (starts with http), use it directly
  if (imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // Otherwise, prepend the Frappe API URL 
  return `${import.meta.env.VITE_FRAPPE_API_URL}${imageUrl}`;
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

// Initialize
onMounted(() => {
  if (props.showPopup) {
    fetchRavenUsers();
  }
});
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

.light-cancel-btn {
  color: #374151;
  border: 1px solid #D1D5DB;
}

.light-cancel-btn:hover {
  background-color: #F3F4F6;
}

.light-input {
  background-color: white;
  color: #111827;
  border: 1px solid #E5E7EB;
}

.light-input::placeholder {
  color: #9CA3AF;
}
</style> 