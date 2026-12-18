<template>
  <div class="relative inline-block">
    <!-- Loading state -->
    <div v-if="imageLoading" class="flex items-center justify-center bg-gray-200 dark:bg-gray-700" :class="containerClass">
      <div class="w-4 h-4 rounded-full bg-gray-400 animate-pulse"></div>
    </div>
    <!-- Authenticated image -->
    <img 
      v-else-if="authenticatedImageUri" 
      :src="authenticatedImageUri" 
      :alt="alt"
      :class="imageClass"
    />
    <!-- Fallback slot or empty state -->
    <div v-else :class="containerClass">
      <slot name="fallback">
        <div class="flex items-center justify-center bg-gray-200 dark:bg-gray-700 w-full h-full">
          <div class="text-gray-500 text-xs">No image</div>
        </div>
      </slot>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthenticatedImage } from '../../composables/useAuthenticatedImage';

const props = defineProps({
  imageUrl: {
    type: String,
    default: null
  },
  alt: {
    type: String,
    default: ''
  },
  class: {
    type: String,
    default: ''
  },
  containerClass: {
    type: String,
    default: 'w-full h-full'
  }
});

// Use authenticated image composable
const imageUrlRef = computed(() => props.imageUrl);
const { imageUri: authenticatedImageUri, isLoading: imageLoading, error: imageError } = useAuthenticatedImage(imageUrlRef);

// Pass through the class to the image
const imageClass = computed(() => props.class);
</script> 