<template>
  <div 
    v-if="show" 
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 theme-popup"
    @click.self="$emit('close')"
  >
    <div :class="['rounded-lg w-full max-w-md p-6 shadow-xl', isLightMode ? 'light-popup' : 'bg-white dark:bg-gray-800']">
      <h3 :class="['text-lg font-semibold mb-4', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">{{ title }}</h3>
      <div class="image-container">
        <!-- Loading state -->
        <div v-if="imageLoading" class="rounded max-w-full bg-gray-200 flex items-center justify-center" style="min-height: 300px;">
          <div class="text-gray-500">Loading image...</div>
        </div>
        <!-- Error state -->
        <div v-else-if="imageError" class="rounded max-w-full bg-red-100 border border-red-300 p-4 text-red-700">
          <div class="flex items-center justify-center">
            <i class="fas fa-exclamation-triangle mr-2"></i>
            <span>Failed to load private image</span>
          </div>
        </div>
        <!-- Image display -->
        <img 
          v-else
          :src="imageUrl" 
          :alt="altText" 
          class="rounded max-w-full" 
          style="max-height: 80vh;"
          @error="(e) => onImageError(e)"
        />
      </div>
      <div class="mt-4 text-center">
        <button 
          @click="$emit('close')" 
          :class="['px-4 py-2 rounded-md', isLightMode ? 'light-cancel-btn' : 'text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600']"
        >
          {{ closeButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { getStoredTheme, THEMES } from '../../utils/themeUtils';
import { useAuthenticatedImage } from '../../composables/useAuthenticatedImage';

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  imageFile: {
    type: String,
    default: ''
  },
  title: {
    type: String,
    default: 'Image Preview'
  },
  name: {
    type: String,
    default: ''
  },
  closeButtonText: {
    type: String,
    default: 'Close'
  }
});

const emit = defineEmits(['close', 'error']);

// Check if we're in light mode
const isLightMode = computed(() => {
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Use authenticated image for private files
const imageFileUrl = computed(() => props.imageFile);
const { imageUri: authenticatedImageUri, isLoading: imageLoading, error: imageError } = useAuthenticatedImage(imageFileUrl);

// Computed image URL (fallback to old method if authenticated fails)
const imageUrl = computed(() => {
  if (authenticatedImageUri.value) {
    return authenticatedImageUri.value;
  }
  
  if (!props.imageFile) return '';
  
  // If the URL is absolute (starts with http), use it directly
  if (props.imageFile.startsWith('http')) {
    return props.imageFile;
  }
  
  // Otherwise, prepend the Frappe API URL 
  return `${import.meta.env.VITE_FRAPPE_API_URL}${props.imageFile}`;
});

// Computed alt text
const altText = computed(() => props.name || 'Image preview');

// Handle image loading errors
const onImageError = (event) => {
  console.error(`Error loading image: ${props.imageFile}`, event);
  
  // Use a placeholder image or show error message
  event.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB4PSIwIiB5PSIwIiB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2U2ZjBmZCIvPjxnIGZpbGw9IiMzYjgyZjYiPjxjaXJjbGUgY3g9IjE1MCIgY3k9IjgwIiByPSI0MCIgZmlsbD0iI2JmZGJmZSIvPjxyZWN0IHg9IjcwIiB5PSIxMzAiIHdpZHRoPSIxNjAiIGhlaWdodD0iNDAiIGZpbGw9IiNiZmRiZmUiLz48L2c+PHRleHQgeD0iMTUwIiB5PSIxNTAiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzFkNGVkOCI+SW1hZ2UgbG9hZCBmYWlsZWQ8L3RleHQ+PC9zdmc+';
  
  // Emit error event
  emit('error', props.imageFile);
};
</script>

<style scoped>
.image-container {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

.image-container img {
  max-width: 100%;
  height: auto;
  object-fit: contain;
}

/* Direct light mode styles without relying on utility classes */
.light-popup {
  background-color: white !important;
  border: 1px solid #E5E7EB;
}

.light-text {
  color: #111827 !important;
}

.light-cancel-btn {
  color: #374151 !important;
  border: 1px solid #D1D5DB;
}

.light-cancel-btn:hover {
  background-color: #F3F4F6;
}
</style> 