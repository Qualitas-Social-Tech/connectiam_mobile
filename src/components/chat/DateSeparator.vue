<template>
  <div class="date-separator flex items-center justify-center my-4">
    <div class="h-px bg-gray-200 dark:bg-gray-700 flex-1"></div>
    <div class="mx-4 text-xs text-gray-500">{{ formattedDate }}</div>
    <div class="h-px bg-gray-200 dark:bg-gray-700 flex-1"></div>
  </div>
</template>

<script setup>
defineProps({
  formattedDate: {
    type: String,
    required: true
  }
});
</script>

<style scoped>
/* Ensure text is visible in dark mode */
:global(.dark) .date-separator .text-gray-500 {
  color: #9CA3AF !important;
}

/* Add specific class for dark mode */
:global(.dark) .date-separator {
  color: #9CA3AF !important;
}
</style> 