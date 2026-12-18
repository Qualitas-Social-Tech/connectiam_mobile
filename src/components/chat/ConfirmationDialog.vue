<template>
  <div 
    v-if="show" 
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 theme-popup"
    @click.self="$emit('cancel')"
  >
    <div :class="['rounded-lg w-full max-w-md p-6 shadow-xl', isLightMode ? 'light-popup' : 'bg-white dark:bg-gray-800']">
      <h3 :class="['text-lg font-semibold mb-4', isLightMode ? 'light-text' : 'text-gray-900 dark:text-white']">{{ title }}</h3>
      <p :class="['mb-6', isLightMode ? 'light-text-secondary' : 'text-gray-700 dark:text-gray-300']">
        {{ message }}
        <span v-if="additionalInfo">{{ additionalInfo }}</span>
      </p>
      <div class="flex justify-end space-x-3">
        <button 
          @click="$emit('cancel')" 
          :class="['px-4 py-2 rounded-md', isLightMode ? 'light-cancel-btn' : 'text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600']"
          :disabled="isLoading"
        >
          {{ cancelText }}
        </button>
        <button 
          @click="$emit('confirm')"
          class="px-4 py-2 rounded-md text-white flex items-center justify-center"
          :class="actionButtonClass"
          :disabled="isLoading"
        >
          <template v-if="isLoading">
            <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            {{ loadingText || 'Processing...' }}
          </template>
          <template v-else>
            <i :class="actionIcon" class="mr-2"></i>{{ confirmText }}
          </template>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { getStoredTheme, THEMES } from '../../utils/themeUtils';

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  additionalInfo: {
    type: String,
    default: ''
  },
  confirmText: {
    type: String,
    default: 'Confirm'
  },
  cancelText: {
    type: String,
    default: 'Cancel'
  },
  loadingText: {
    type: String,
    default: ''
  },
  isLoading: {
    type: Boolean,
    default: false
  },
  type: {
    type: String,
    default: 'danger',
    validator: (value) => ['danger', 'warning', 'info', 'success'].includes(value)
  },
  actionIcon: {
    type: String,
    default: 'fas fa-check'
  }
});

defineEmits(['confirm', 'cancel']);

// Check if we're in light mode
const isLightMode = computed(() => {
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Computed property to get the button class based on type
const actionButtonClass = computed(() => {
  switch (props.type) {
    case 'danger':
      return 'bg-red-500 hover:bg-red-600';
    case 'warning':
      return 'bg-yellow-500 hover:bg-yellow-600';
    case 'info':
      return 'bg-blue-500 hover:bg-blue-600';
    case 'success':
      return 'bg-green-500 hover:bg-green-600';
    default:
      return 'bg-primary hover:bg-primary-dark';
  }
});
</script>

<style scoped>
/* Direct light mode styles without relying on utility classes */
.light-popup {
  background-color: white !important;
  border: 1px solid #E5E7EB;
}

.light-text {
  color: #111827 !important;
}

.light-text-secondary {
  color: #374151 !important;
}

.light-cancel-btn {
  color: #374151 !important;
  border: 1px solid #D1D5DB;
}

.light-cancel-btn:hover {
  background-color: #F3F4F6;
}
</style>