<template>
  <div class="create-dm-view h-full flex flex-col">
    <!-- Header -->
    <div class="header flex items-center justify-between p-4 border-b">
      <button @click="goBack" class="text-secondary">
        <i class="fas fa-times"></i>
      </button>
      <h1 class="text-lg font-bold">New Message</h1>
      <div class="w-6"></div>
    </div>

    <!-- Search -->
    <div class="search-container p-4 border-b">
      <div class="relative">
        <i class="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500"></i>
        <input 
          v-model="searchQuery" 
          type="text" 
          class="w-full pl-10 pr-4 py-2 rounded-md border focus:ring-2 focus:ring-primary focus:border-transparent"
          placeholder="Search by name or email"
          autocomplete="on"
          autocorrect="on"
          autocapitalize="words"
          spellcheck="true"
          inputmode="search"
          ref="searchInput"
        />
        <button 
          v-if="searchQuery" 
          @click="clearSearch" 
          class="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
        >
          <i class="fas fa-times"></i>
        </button>
      </div>
    </div>

    <!-- Search Results -->
    <div class="search-results flex-1 overflow-y-auto">
      <div v-if="isLoading" class="flex justify-center items-center p-8">
        <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
      
      <div v-else-if="error" class="p-4 text-red-500 text-center">
        {{ error }}
      </div>
      
      <div v-else-if="searchResults.length === 0 && searchQuery.trim().length > 0" class="p-4 text-center text-gray-500">
        No users found
      </div>
      
      <div v-else-if="searchQuery.trim().length === 0" class="p-4 text-center text-gray-500">
        Enter a name or email to search for users
      </div>
      
      <div v-else>
        <div 
          v-for="user in searchResults" 
          :key="user.name"
          class="user-item flex items-center p-4 border-b cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
          @click="startConversation(user)"
        >
          <div class="mr-3">
            <UserAvatar 
              :user-image="user.user_image" 
              :fallback-name="user.full_name"
              size="w-10 h-10"
            />
          </div>
          <div>
            <div class="font-medium">{{ user.full_name }}</div>
            <div class="text-xs text-gray-500">{{ user.email }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useChannels } from '../composables/useChannels';
import axios from '../services/api/axiosInstance';
import UserAvatar from '../components/common/UserAvatar.vue';

const router = useRouter();
const { createDirectMessage } = useChannels();

const searchQuery = ref('');
const searchResults = ref([]);
const isLoading = ref(false);
const error = ref(null);
const searchInput = ref(null);
const searchTimeout = ref(null);

onMounted(() => {
  // Focus the search input when the component mounts
  searchInput.value?.focus();
});

// Watch for changes in search query
watch(searchQuery, (newValue) => {
  // Clear previous timeout
  if (searchTimeout.value) {
    clearTimeout(searchTimeout.value);
  }
  
  // Debounce search
  if (newValue.trim().length > 0) {
    searchTimeout.value = setTimeout(() => {
      searchUsers(newValue);
    }, 300);
  } else {
    searchResults.value = [];
  }
});

const searchUsers = async (query) => {
  if (!query.trim()) return;
  
  isLoading.value = true;
  error.value = null;
  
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
    error.value = err.message || 'Failed to search users';
  } finally {
    isLoading.value = false;
  }
};

const clearSearch = () => {
  searchQuery.value = '';
  searchResults.value = [];
  searchInput.value?.focus();
};



const startConversation = async (user) => {
  isLoading.value = true;
  error.value = null;
  
  try {
    const result = await createDirectMessage(user.name);
    
    if (result) {
      // Navigate to the new DM conversation
      router.push(`/chat/${result.name}`);
    }
  } catch (err) {
    console.error('Error creating direct message:', err);
    error.value = err.message || 'Failed to create direct message';
  } finally {
    isLoading.value = false;
  }
};

const goBack = () => {
  router.push('/chat');
};
</script>

<style scoped>
.create-dm-view {
  background-color: var(--color-background);
}
</style> 