<template>
  <div class="chat-search-view h-full flex flex-col">
    <!-- Header -->
    <div class="header flex items-center p-4 border-b border-divider">
      <button @click="goBack" class="mr-3 text-primary">
        <i class="fas fa-arrow-left"></i>
      </button>
      <div class="search-input flex-1">
        <div class="relative">
          <input 
            v-model="searchQuery" 
            type="text" 
            class="w-full pl-10 pr-4 py-2 rounded-md bg-input-bg text-primary border border-divider focus:ring-2 focus:ring-primary"
            placeholder="Search in messages..."
            autocomplete="on"
            autocorrect="on"
            autocapitalize="sentences"
            spellcheck="true"
            inputmode="search"
            @input="handleSearch"
            ref="searchInput"
          />
          <i class="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary"></i>
          <button 
            v-if="searchQuery" 
            @click="clearSearch" 
            class="absolute right-3 top-1/2 transform -translate-y-1/2 text-secondary"
          >
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
    </div>

    <!-- Search Results -->
    <div class="search-results flex-1 overflow-y-auto">
      <div v-if="isLoading" class="flex justify-center items-center h-full">
        <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
      
      <div v-else-if="error" class="p-4 text-red-500 text-center">
        {{ error }}
      </div>
      
      <div v-else-if="searchResults.length === 0 && searchQuery.trim().length > 0" class="p-4 text-center text-secondary">
        No messages found for "{{ searchQuery }}"
      </div>
      
      <div v-else-if="searchQuery.trim().length === 0" class="p-4 text-center text-secondary">
        Enter a search term to find messages
      </div>
      
      <div v-else class="p-2">
        <div v-for="result in searchResults" :key="result.message.name" class="message-result p-3 mb-2 rounded-md result-card">
          <div class="flex items-center mb-2">
            <div class="channel-info flex items-center flex-1">
              <div v-if="result.channel_type === 'DM'" class="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-white mr-2">
                {{ getInitials(result.channel_name) }}
              </div>
              <div v-else class="w-6 h-6 rounded-md icon-bg flex items-center justify-center mr-2">
                <i class="fas fa-hashtag text-secondary text-xs"></i>
              </div>
              <span class="font-medium text-sm">{{ result.channel_name }}</span>
            </div>
            <span class="text-xs text-secondary">{{ formatDate(result.message.creation) }}</span>
          </div>
          
          <div class="message-sender flex items-center mb-1">
            <div class="w-5 h-5 rounded-full icon-bg flex items-center justify-center text-primary mr-2 text-xs">
              {{ getInitials(result.message.owner_name || result.message.owner) }}
            </div>
            <span class="text-xs font-medium">{{ result.message.owner_name || result.message.owner }}</span>
          </div>
          
          <div class="message-text text-sm" v-html="highlightSearchTerm(result.message.text)"></div>
          
          <div class="mt-2 text-right">
            <button @click="openMessage(result)" class="text-xs text-primary hover:underline">
              View in conversation
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import axios from '../services/api/axiosInstance';
import DOMPurify from 'dompurify';

const router = useRouter();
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

const handleSearch = () => {
  // Clear previous timeout to prevent multiple requests
  if (searchTimeout.value) {
    clearTimeout(searchTimeout.value);
  }
  
  // Set new timeout for debouncing
  searchTimeout.value = setTimeout(() => {
    if (searchQuery.value.trim().length > 2) {
      performSearch();
    } else {
      searchResults.value = [];
    }
  }, 500);
};

const performSearch = async () => {
  if (!searchQuery.value.trim()) return;
  
  isLoading.value = true;
  error.value = null;
  
  try {
    const response = await axios.get('/api/method/raven.api.search.get_search_result', {
      params: {
        search_text: searchQuery.value.trim(),
        filter_type: "Message"
      }
    });
    
    if (response.data && response.data.message) {
      searchResults.value = response.data.message;
    } else {
      searchResults.value = [];
    }
  } catch (err) {
    console.error('Error searching messages:', err);
    error.value = err.message || 'Failed to search messages';
  } finally {
    isLoading.value = false;
  }
};

const clearSearch = () => {
  searchQuery.value = '';
  searchResults.value = [];
  searchInput.value?.focus();
};

const openMessage = (result) => {
  router.push(`/chat/${result.channel_id}?message=${result.message.name}`);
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

const formatDate = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  
  if (diffInDays === 0) {
    // Today - show time
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } else if (diffInDays === 1) {
    // Yesterday
    return 'Yesterday';
  } else if (diffInDays < 7) {
    // Within the last week - show day name
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    // More than a week ago - show date
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
};

const highlightSearchTerm = (text) => {
  if (!text || !searchQuery.value.trim()) return text;
  
  const escapedQuery = searchQuery.value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, 'gi');
  const highlighted = text.replace(regex, '<span class="bg-yellow-200 dark:bg-yellow-800">$1</span>');
  
  return DOMPurify.sanitize(highlighted);
};

const goBack = () => {
  router.push('/chat');
};
</script>

<style scoped>
.chat-search-view {
  background-color: var(--app-background);
  color: var(--text-primary);
}

.border-divider {
  border-color: var(--divider-color);
}

.bg-input-bg {
  background-color: rgba(0, 0, 0, 0.05);
}

.text-primary {
  color: var(--text-primary);
}

.text-secondary {
  color: var(--text-secondary);
}

.result-card {
  background-color: var(--card-background);
}

.icon-bg {
  background-color: rgba(0, 0, 0, 0.05);
}

@media (prefers-color-scheme: dark), (light-mode: dark) {
  .bg-input-bg {
    background-color: var(--app-background);
  }
  
  .icon-bg {
    background-color: var(--app-background);
  }
}
</style> 