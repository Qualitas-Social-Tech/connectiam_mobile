<script setup>
defineProps({
  label: {
    type: String,
    required: true
  },
  value: {
    type: [String, Number],
    required: true
  }
});
</script>

<template>
  <div class="mb-4">
    <h3 class="text-xs text-secondary mb-1">{{ label }}</h3>
    <div class="bg-card-background rounded-lg px-3 py-2">
      <p class="text-sm" :class="$attrs.class">{{ value }}</p>
    </div>
  </div>
</template>