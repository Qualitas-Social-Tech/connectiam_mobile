<script setup>
import { ref, computed, onMounted, watch, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  UsersIcon,
  CalendarIcon,
  Cog6ToothIcon,
  ChatBubbleLeftRightIcon,
  ClipboardDocumentIcon
} from '@heroicons/vue/24/outline';
import { useI18n } from 'vue-i18n';
import { useChannels } from '../composables/useChannels';
import axios from 'axios';
import { getUserType } from '../utils/roleUtils';
import { useUIPolicy } from '../composables/useUIPolicy';
import { authService } from '../services/authService';

const router = useRouter();
const route = useRoute();
const { t } = useI18n();

// Message counts
const unreadCount = ref(0);
const isLoading = ref(false);

// Chat button glow state
const shouldGlowChat = ref(false);

const currentRoute = computed(() => route.path);

// Get user type based on roles - with forced reactivity
const forceUpdate = ref(0);
const userType = computed(() => {
  // Include force update trigger and route path for comprehensive reactivity
  forceUpdate.value;
  route.path;
  return getUserType();
});

// Watch for auth changes and force navbar update
watch(() => authService.isLoggedIn, () => {
  // Small delay to ensure auth state is fully processed
  setTimeout(() => {
    forceUpdate.value++;
  }, 100);
}, { immediate: true });



// Make navItems computed using policy
const { can } = useUIPolicy();
const navItems = computed(() => {
  const items = [];
  if (can('section.chat')) items.push({ name: t('nav.chat'), path: '/chat', icon: ChatBubbleLeftRightIcon });
  if (can('section.community')) items.push({ name: t('nav.community'), path: '/users', icon: UsersIcon });
  if (can('section.activities')) items.push({ name: t('nav.activities'), path: '/activities', icon: CalendarIcon });
  if (can('section.calendar')) items.push({ name: t('nav.calendar'), path: '/calendar', icon: CalendarIcon });
  if (can('section.surveys')) items.push({ name: t('nav.surveys'), path: '/surveys', icon: ClipboardDocumentIcon });
  if (can('section.profile')) items.push({ name: t('nav.profile'), path: '/profile', icon: Cog6ToothIcon });
  return items;
});

const navigate = (path) => {
  router.push(path);
};

// Direct API call to get unread count - without any intermediate data transformations
const fetchUnreadCount = async () => {
  // Don't fetch if user is not authenticated
  if (!authService.isLoggedIn) {
    return;
  }
  
  if (isLoading.value) return;
  
  try {
    isLoading.value = true;

    const response = await axios.get('/api/method/raven.api.raven_message.get_unread_count_for_channels');
    
    if (response.data && response.data.message) {
      // Calculate total unread messages
      let total = 0;
      
      // Check if response.data.message is an array (new structure)
      if (Array.isArray(response.data.message)) {
        response.data.message.forEach(channel => {
          if (channel.unread_count) {
            total += parseInt(channel.unread_count) || 0;
          }
        });
      }
      // Check if response.data.message has a channels property (old structure)
      else if (response.data.message.channels && Array.isArray(response.data.message.channels)) {
        response.data.message.channels.forEach(channel => {
          if (channel.unread_count) {
            total += parseInt(channel.unread_count) || 0;
          }
        });
      }
      
      unreadCount.value = total;
    }
  } catch (error) {
    console.error('Error fetching unread count:', error);
  } finally {
    isLoading.value = false;
  }
};

// Function to trigger chat glow effect
const triggerChatGlow = () => {
  shouldGlowChat.value = true;
  // Stop glowing after 5 seconds
  setTimeout(() => {
    shouldGlowChat.value = false;
  }, 5000);
};

const setupSocketListeners = () => {
  // Listen for message create events
  window.addEventListener('message_created', () => {
    fetchUnreadCount();
  });
  
  // Listen for unread count updates
  window.addEventListener('unread_channel_count_updated', () => {
    fetchUnreadCount();
  });
  
  // Listen for Frappe-specific unread count updates
  window.addEventListener('raven:unread_channel_count_updated', () => {
    fetchUnreadCount();
  });
  
  // Listen for channel changes
  window.addEventListener('channel-updated', () => {
    fetchUnreadCount();
  });
  
  // Listen for activity created events to trigger chat glow
  window.addEventListener('activity_created', () => {
    triggerChatGlow();
  });
};

// Fetch unread counts when component mounts
onMounted(() => {
  // Only run if user is authenticated
  if (!authService.isLoggedIn) {
    return;
  }
  
  fetchUnreadCount();
  setupSocketListeners();
  
  // Set up periodic refresh (every 30 seconds) - only if authenticated
  const refreshInterval = setInterval(() => {
    if (authService.isLoggedIn) {
      fetchUnreadCount();
    }
  }, 30000);
  
  // Clean up event listeners when component is unmounted
  onUnmounted(() => {
    window.removeEventListener('message_created', fetchUnreadCount);
    window.removeEventListener('unread_channel_count_updated', fetchUnreadCount);
    window.removeEventListener('raven:unread_channel_count_updated', fetchUnreadCount);
    window.removeEventListener('channel-updated', fetchUnreadCount);
    window.removeEventListener('activity_created', triggerChatGlow);
    clearInterval(refreshInterval);
  });
});

// Watch for route changes to clear unread count when entering chat
watch(() => route.path, (newPath) => {
  // Only update if user is authenticated
  if (!authService.isLoggedIn) {
    return;
  }
  
  if (newPath.startsWith('/chat/')) {
    // When entering a specific chat, wait a moment and then refresh to clear the badge
    setTimeout(() => {
      fetchUnreadCount();
    }, 1000);
  }
});
</script>

<template>
  <nav class="bottom-nav fixed bottom-0 left-0 right-0 py-1 z-50">
    <div class="max-w-screen-xl mx-auto flex justify-between items-center px-2 w-full">
      <button
        v-for="item in navItems"
        :key="item.path"
        @click="navigate(item.path)"
        class="flex flex-col items-center pt-1 relative flex-1 min-w-0"
        :class="
          currentRoute.startsWith(item.path) ? 'text-accent-color' : 'text-secondary'
        "
      >
        <div class="relative">
          <component 
            :is="item.icon" 
            class="w-6 h-6 mb-1 transition-all duration-300" 
            :class="item.path === '/chat' && shouldGlowChat ? 'animate-pulse filter drop-shadow-lg' : ''"
          />
          <!-- Glow effect for chat icon -->
          <div 
            v-if="item.path === '/chat' && shouldGlowChat"
            class="absolute inset-0 w-6 h-6 mb-1 rounded-full bg-accent opacity-30 animate-ping"
          ></div>
          <!-- Notification badge for chat icon -->
          <div 
            v-if="item.path === '/chat' && unreadCount > 0" 
            class="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full h-5 min-w-[20px] flex items-center justify-center px-1 z-50"
          >
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </div>
        </div>
        <span class="text-xs truncate w-full text-center">{{ item.name }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav {
  height: var(--navbar-safe-height);
  background-color: var(--card-background);
  box-shadow: 0 -1px 2px rgba(0, 0, 0, 0.05);
  display: flex;
  align-items: center;
  padding-bottom: env(safe-area-inset-bottom);
  transition: transform 0.2s ease;
}

@media (max-width: 380px) {
  .bottom-nav {
    height: calc(var(--navbar-height) - 4px);
  }
  
  button .w-6 {
    width: 1.25rem;
    height: 1.25rem;
  }
  
  button span {
    font-size: 0.7rem;
  }
}

/* When the keyboard is open (iOS), slide the navbar out of view */
:global(.keyboard-open) .bottom-nav {
  transform: translateY(120%);
}
</style>
