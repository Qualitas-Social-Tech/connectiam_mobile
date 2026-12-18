<template>
  <div class="relative" :class="`${size}`">
    <div :class="`${size} rounded-full bg-primary flex items-center justify-center text-white overflow-hidden`">
      <!-- Authenticated user avatar -->
      <img v-if="authenticatedImageUri" :src="authenticatedImageUri" class="w-full h-full object-cover" />
      <!-- Fallback to initials (shown both during loading and when no image) -->
      <span v-else class="text-sm font-medium">{{ getInitials(fallbackName) }}</span>
    </div>
    
    <!-- Online status indicator -->
    <div 
      v-if="showOnlineStatus && userId"
      class="absolute bottom-0 right-0 rounded-full border-2 border-white dark:border-gray-800 online-status-indicator"
      :class="[
        isUserOnline(userId) ? 'bg-green-500' : 'bg-gray-400',
        getStatusIndicatorSize()
      ]"
    >
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthenticatedImage } from '../../composables/useAuthenticatedImage';
import { useBackgroundImageLoader } from '../../composables/useBackgroundImageLoader';
import { useAvatarCache } from '../../composables/useAvatarCache';
import { useUserActiveStates } from '../../composables/useUserActiveStates';

const props = defineProps({
  userImage: {
    type: String,
    default: null
  },
  fallbackName: {
    type: String,
    default: 'User'
  },
  size: {
    type: String,
    default: 'w-8 h-8' // Tailwind classes for size
  },
  useBackgroundLoading: {
    type: Boolean,
    default: false
  },
  useCaching: {
    type: Boolean,
    default: true // Enable caching by default for better performance
  },
  staggerIndex: {
    type: Number,
    default: 0
  },
  // New props for online status
  userId: {
    type: String,
    default: null
  },
  showOnlineStatus: {
    type: Boolean,
    default: false
  }
});

// Use user active states composable
const { isUserOnline } = useUserActiveStates();

// Use either authenticated image or background loader based on props
const userImageUrl = computed(() => props.userImage);

// Choose loader based on props - caching is optional and disabled by default for safety
const imageLoader = props.useCaching 
  ? useAvatarCache(userImageUrl)
  : props.useBackgroundLoading 
    ? useBackgroundImageLoader(userImageUrl, {
        delay: 500, // Delay for potential users section
        stagger: 100,
        staggerIndex: props.staggerIndex,
        priority: 'low'
      })
    : useAuthenticatedImage(userImageUrl);

const { imageUri: authenticatedImageUri, isLoading: imageLoading, error: imageError } = imageLoader;

// Get initials from name
const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

// Get the appropriate size for the status indicator based on avatar size
const getStatusIndicatorSize = () => {
  const sizeClass = props.size;
  
  // Parse the size to determine indicator size
  if (sizeClass.includes('w-12') || sizeClass.includes('h-12')) {
    return 'w-4 h-4'; // Large avatar - increased for better visibility
  } else if (sizeClass.includes('w-10') || sizeClass.includes('h-10')) {
    return 'w-3.5 h-3.5'; // Medium-large avatar - increased for better visibility
  } else if (sizeClass.includes('w-8') || sizeClass.includes('h-8')) {
    return 'w-2.5 h-2.5'; // Medium avatar
  } else {
    return 'w-2 h-2'; // Small avatar
  }
};
</script>

<style scoped>
.bg-primary {
  background-color: var(--accent-color, #7C3AED);
}

.online-status-indicator {
  transition: background-color 0.2s ease;
}

/* Dark mode adjustments */
@media (prefers-color-scheme: dark) {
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
</style> 