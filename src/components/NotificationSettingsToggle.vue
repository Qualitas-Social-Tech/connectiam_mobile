<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { useNotifications } from '../composables/useNotifications';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

// Get notification utilities from composable
const { 
  notificationsEnabled,
  isLoading, 
  toggleNotifications 
} = useNotifications();

// Initialize with the current value from the composable (which will be true by default)
const enabled = ref(notificationsEnabled.value);

// Watch for changes from the composable
watch(notificationsEnabled, (newValue) => {
  enabled.value = newValue;
});

// Handle toggle changes
const onToggle = async (newValue: boolean) => {
  await toggleNotifications(newValue);
  // The state will be updated via the watch on notificationsEnabled
};

// If needed, ensure UI is consistent with the actual state on mount
onMounted(() => {
  enabled.value = notificationsEnabled.value;
});
</script>

<template>
  <!-- Use the same classes as other sections in Profile.vue -->
  <div class="toggle-wrapper w-full">
    <div class="flex flex-row justify-between items-center py-2.5 px-4 bg-card-background rounded-xl">
      <div class="flex flex-row items-center gap-2">
        <span class="text-accent">🔔</span>
        <span class="text-primary text-base">{{ t('fields.pushNotifications') }}</span>
      </div>
      
      <div class="toggle-container relative" :class="{ 'opacity-50 pointer-events-none': isLoading }">
        <input
          type="checkbox"
          class="sr-only"
          :checked="enabled"
          @change="onToggle(($event.target as HTMLInputElement)?.checked)"
          :disabled="isLoading"
          id="push-notifications-toggle"
        />
        <label
          for="push-notifications-toggle"
          class="block w-12 h-6 rounded-full bg-secondary cursor-pointer relative transition-colors"
          :class="{ 'bg-accent': enabled }"
        >
          <span
            class="absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform"
            :class="{ 'transform translate-x-6': enabled }"
          ></span>
        </label>
        
        <!-- Loading indicator -->
        <div v-if="isLoading" class="absolute top-1/2 -right-6 transform -translate-y-1/2">
          <div class="w-4 h-4 border-2 border-divider border-l-accent rounded-full animate-spin"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style> 