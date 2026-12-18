<template>
  <div class="channel-info-view h-full flex flex-col">
    <!-- Header -->
    <div class="header flex items-center p-4 border-b">
      <button @click="goBack" class="mr-3">
        <i class="fas fa-arrow-left"></i>
      </button>
      <h1 class="text-lg font-bold">{{ t('channels.info.channelInfo') }}</h1>
    </div>

    <div class="content flex-1 overflow-y-auto">
      <div v-if="isLoading" class="flex justify-center items-center p-8">
        <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
      
      <div v-else-if="error" class="p-4 text-red-500 text-center">
        {{ error }}
      </div>
      
      <div v-else class="p-4">
        <!-- Channel Details -->
        <div class="channel-details mb-6">
          <div class="flex items-center mb-4">
            <div v-if="isDm" class="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-white mr-3 text-lg">
              {{ getInitials(channel?.other_user_name || channel?.channel_name) }}
            </div>
            <div v-else class="w-12 h-12 rounded-md bg-gray-200 dark:bg-gray-700 flex items-center justify-center mr-3 text-lg">
              <i class="fas fa-hashtag text-gray-500 dark:text-gray-400"></i>
            </div>
            <div>
              <h2 class="text-lg font-bold">
                {{ isDm ? (channel?.other_user_name || channel?.channel_name) : channel?.channel_name }}
              </h2>
              <div v-if="!isDm && channel?.description" class="text-sm text-gray-500">
                {{ channel?.description }}
              </div>
              <div v-if="isDm && channel?.other_user_email" class="text-sm text-gray-500">
                {{ channel?.other_user_email }}
              </div>
            </div>
          </div>
          
          <div v-if="!isDm" class="actions flex flex-wrap gap-2">
            <button 
              v-if="channel?.is_direct_message === 0" 
              @click="leaveChannel" 
              class="px-3 py-1 text-sm border border-red-500 text-red-500 rounded-md hover:bg-red-50"
              :disabled="isLeaving"
            >
              {{ isLeaving ? t('channels.info.leaving') : t('channels.info.leaveChannel') }}
            </button>
          </div>
        </div>
        
        <!-- Channel Settings (Only for regular channels, not DMs) -->
        <div v-if="!isDm" class="channel-settings mb-6">
          <h3 class="text-md font-bold mb-3">{{ t('channels.info.settings') }}</h3>
          
          <div class="bg-gray-50 dark:bg-gray-800 rounded-md overflow-hidden divide-y">
            <div class="p-3 flex items-center justify-between">
              <div>
                <div class="font-medium">{{ t('channels.info.muteNotifications') }}</div>
                <div class="text-xs text-gray-500">{{ t('channels.info.muteDescription') }}</div>
              </div>
              <label class="switch">
                <input 
                  type="checkbox" 
                  v-model="isMuted"
                  @change="toggleMute"
                />
                <span class="slider round"></span>
              </label>
            </div>
            
            <div class="p-3">
              <router-link 
                :to="`/chat/${channelId}/pinned-messages`" 
                class="flex items-center justify-between w-full"
              >
                <div>
                  <div class="font-medium">{{ t('channels.info.pinnedMessages') }}</div>
                  <div class="text-xs text-gray-500">{{ t('channels.info.pinnedDescription') }}</div>
                </div>
                <i class="fas fa-chevron-right text-gray-400"></i>
              </router-link>
            </div>
          </div>
        </div>
        
        <!-- Members (Only for regular channels, not DMs) -->
        <div v-if="!isDm" class="members-list">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-md font-bold">{{ t('channels.info.members') }}</h3>
            <div class="text-sm text-gray-500">
              {{ memberCount === 1 
                ? t('channels.memberCount', { count: memberCount }) 
                : t('channels.memberCountPlural', { count: memberCount })
              }}
            </div>
          </div>
          
          <div v-if="isLoadingMembers" class="text-center p-4">
            <div class="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-primary mx-auto"></div>
          </div>
          
          <div v-else class="bg-gray-50 dark:bg-gray-800 rounded-md overflow-hidden">
            <div 
              v-for="member in channelMembers" 
              :key="member.name"
              class="p-3 flex items-center justify-between"
            >
              <div class="flex items-center">
                <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white mr-3">
                  {{ getInitials(member.full_name) }}
                </div>
                <div>
                  <div class="font-medium">{{ member.full_name }}</div>
                  <div class="text-xs text-gray-500">{{ member.email }}</div>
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
              <div v-if="member.is_admin" class="badge text-xs bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded">
                {{ t('channels.info.channelAdmin') }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from '../services/api/axiosInstance';
import { useI18n } from 'vue-i18n';
import { markChannelAsRead } from '../utils/markAsRead.js';

const route = useRoute();
const router = useRouter();
const channelId = computed(() => route.params.id);

const channel = ref(null);
const channelMembers = ref([]);
const isLoading = ref(false);
const isLoadingMembers = ref(false);
const isLeaving = ref(false);
const isMuted = ref(false);
const error = ref(null);

const { t } = useI18n();

// Check if this is a direct message channel
const isDm = computed(() => channel.value?.type === 'dm' || channel.value?.is_direct_message === 1);

// Count members
const memberCount = computed(() => channelMembers.value.length);

onMounted(async () => {
  await fetchChannelInfo();
  
  if (!isDm.value) {
    fetchChannelMembers();
  }
});

const fetchChannelInfo = async () => {
  isLoading.value = true;
  error.value = null;
  
  try {
    // Use the working endpoint to get all channels and find the specific one
    const response = await axios.get('/api/method/raven.api.raven_channel.get_all_channels');
    
    if (response.data && response.data.message) {
      // Find the current channel in either channels or dm_channels list
      const allChannels = response.data.message;
      const currentChannel = [...(allChannels.channels || []), ...(allChannels.dm_channels || [])]
        .find(ch => ch.name === channelId.value);
      
      if (currentChannel) {
        channel.value = currentChannel;
        isMuted.value = channel.value.is_muted === 1;
      } else {
        error.value = 'Channel not found';
      }
    }
  } catch (err) {
    console.error('Error fetching channel info:', err);
    error.value = err.message || 'Failed to fetch channel info';
  } finally {
    isLoading.value = false;
  }
};

const fetchChannelMembers = async () => {
  isLoadingMembers.value = true;
  
  try {
    const response = await axios.get('/api/method/raven.api.chat.get_channel_members', {
      params: { channel_id: channelId.value }
    });
    
    if (response.data && response.data.message) {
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
  } catch (err) {
    console.error('Error fetching channel members:', err);
  } finally {
    isLoadingMembers.value = false;
  }
};

const leaveChannel = async () => {
  if (isDm.value) return;
  
  isLeaving.value = true;
  
  try {
    // Mark all messages as read before leaving using debounced utility
    await markChannelAsRead(channelId.value, 'leave-channel-info');

    // Leave the channel
    await axios.post('/api/method/raven.api.raven_channel.leave_channel', {
      channel_id: channelId.value
    });
    
    // Navigate back to the chat list
    router.push('/chat');
  } catch (err) {
    console.error('Error leaving channel:', err);
    error.value = err.message || 'Failed to leave channel';
  } finally {
    isLeaving.value = false;
  }
};

const toggleMute = async () => {
  // Mute functionality is not available in the current API
  // Revert the checkbox since the functionality is not available
  isMuted.value = !isMuted.value;
};

const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

const goBack = () => {
  router.push(`/chat/${channelId.value}`);
};
</script>

<style scoped>
.channel-info-view {
  background-color: var(--color-background);
}

/* Toggle Switch */
.switch {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .4s;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .4s;
}

input:checked + .slider {
  background-color: var(--primary-color);
}

input:focus + .slider {
  box-shadow: 0 0 1px var(--primary-color);
}

input:checked + .slider:before {
  transform: translateX(24px);
}

.slider.round {
  border-radius: 24px;
}

.slider.round:before {
  border-radius: 50%;
}
</style> 