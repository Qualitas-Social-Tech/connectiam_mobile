<template>
  <div class="create-channel-view h-full flex flex-col">
    <!-- Header -->
    <div class="header flex items-center justify-between p-4 border-b">
      <button @click="goBack" class="text-secondary">
        <i class="fas fa-times"></i>
      </button>
      <h1 class="text-lg font-bold">Create Channel</h1>
      <button 
        @click="createChannel" 
        class="text-primary font-medium"
        :disabled="isLoading || !isFormValid"
        :class="{ 'opacity-50 cursor-not-allowed': isLoading || !isFormValid }"
      >
        {{ isLoading ? 'Creating...' : 'Create' }}
      </button>
    </div>

    <!-- Form -->
    <div class="form-container flex-1 overflow-y-auto p-4">
      <div v-if="error" class="mb-4 p-3 bg-red-100 text-red-700 rounded-md">
        {{ error }}
      </div>

      <div class="mb-4">
        <label class="block text-sm font-medium mb-1">Channel Name</label>
        <input 
          v-model="channelName" 
          type="text" 
          class="w-full p-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
          placeholder="e.g. general, marketing, support"
        />
        <p class="text-xs text-gray-500 mt-1">
          Names must be lowercase, without spaces or special characters.
        </p>
      </div>

      <div class="mb-4">
        <label class="block text-sm font-medium mb-1">Description</label>
        <textarea
          v-model="description"
          class="w-full p-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
          placeholder="What's this channel about?"
          rows="3"
        ></textarea>
      </div>

      <div class="mb-4">
        <div class="flex items-center">
          <input 
            id="private-channel" 
            v-model="isPrivate" 
            type="checkbox" 
            class="h-4 w-4 text-primary rounded focus:ring-primary"
          />
          <label for="private-channel" class="ml-2 block text-sm">
            Make channel private
          </label>
        </div>
        <p class="text-xs text-gray-500 mt-1 ml-6">
          When a channel is private, only invited members can view or join.
        </p>
      </div>

      <div class="mb-4" v-if="isPrivate">
        <label class="block text-sm font-medium mb-1">Add members</label>
        <div class="relative">
          <input 
            v-model="memberSearchQuery" 
            type="text" 
            class="w-full p-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
            placeholder="Search by name or email"
          />
          <i class="fas fa-search absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"></i>
        </div>
      </div>

      <div v-if="isPrivate && memberSearchQuery.trim()" class="mb-4">
        <div class="text-sm font-medium mb-2">Search Results</div>
        <div v-if="isSearchingMembers" class="text-center p-2">
          <div class="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-primary mx-auto"></div>
        </div>
        <div v-else-if="searchResults.length === 0" class="text-sm text-gray-500 text-center p-2">
          No users found
        </div>
        <div v-else class="border rounded-md overflow-hidden">
          <div 
            v-for="user in searchResults" 
            :key="user.name"
            class="flex items-center justify-between p-2 hover:bg-gray-50 cursor-pointer"
            @click="addMember(user)"
          >
            <div class="flex items-center">
              <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white mr-2">
                {{ getInitials(user.full_name) }}
              </div>
              <div>
                <div class="font-medium">{{ user.full_name }}</div>
                <div class="text-xs text-gray-500">{{ user.email }}</div>
              </div>
            </div>
            <button class="text-primary text-sm">
              Add
            </button>
          </div>
        </div>
      </div>

      <div v-if="selectedMembers.length > 0" class="mb-4">
        <div class="text-sm font-medium mb-2">Selected Members ({{ selectedMembers.length }})</div>
        <div class="flex flex-wrap gap-2">
          <div 
            v-for="member in selectedMembers" 
            :key="member.name"
            class="flex items-center bg-gray-100 dark:bg-gray-700 rounded-full px-3 py-1"
          >
            <span class="text-sm">{{ member.full_name }}</span>
            <button 
              @click="removeMember(member)" 
              class="ml-2 text-gray-500 hover:text-gray-700"
            >
              <i class="fas fa-times"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useChannels } from '../composables/useChannels';
import axios from '../services/api/axiosInstance';

const router = useRouter();
const { createChannel: createChannelAction } = useChannels();

const channelName = ref('');
const description = ref('');
const isPrivate = ref(false);
const memberSearchQuery = ref('');
const searchResults = ref([]);
const selectedMembers = ref([]);
const isSearchingMembers = ref(false);
const isLoading = ref(false);
const error = ref(null);

const isFormValid = computed(() => {
  const nameValid = /^[a-z0-9_-]+$/.test(channelName.value.trim());
  return channelName.value.trim().length > 0 && nameValid;
});

// Watch for changes in search query to search for members
watch(memberSearchQuery, (newValue) => {
  if (newValue.trim().length > 1) {
    searchUsers(newValue);
  } else {
    searchResults.value = [];
  }
});

const searchUsers = async (query) => {
  if (!query.trim()) return;
  
  isSearchingMembers.value = true;
  
  try {
    const response = await axios.get('/api/method/raven.api.user.search_users', {
      params: { query: query.trim() }
    });
    
    if (response.data && response.data.message) {
      searchResults.value = response.data.message;
    } else {
      searchResults.value = [];
    }
  } catch (err) {
    console.error('Error searching users:', err);
    searchResults.value = [];
  } finally {
    isSearchingMembers.value = false;
  }
};

const addMember = (user) => {
  // Check if user is already selected
  if (!selectedMembers.value.some(member => member.name === user.name)) {
    selectedMembers.value.push(user);
  }
  
  // Clear search query and results
  memberSearchQuery.value = '';
  searchResults.value = [];
};

const removeMember = (user) => {
  selectedMembers.value = selectedMembers.value.filter(member => member.name !== user.name);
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

const createChannel = async () => {
  if (!isFormValid.value) return;
  
  isLoading.value = true;
  error.value = null;
  
  try {
    const members = selectedMembers.value.map(member => member.name);
    
    const result = await createChannelAction({
      name: channelName.value.trim(),
      description: description.value.trim(),
      isPrivate: isPrivate.value,
      members
    });
    
    if (result) {
      // Navigate to the newly created channel
      router.push(`/chat/${result.name}`);
    }
  } catch (err) {
    console.error('Error creating channel:', err);
    error.value = err.message || 'Failed to create channel';
  } finally {
    isLoading.value = false;
  }
};

const goBack = () => {
  router.push('/chat');
};
</script>

<style scoped>
.create-channel-view {
  background-color: var(--color-background);
}
</style> 