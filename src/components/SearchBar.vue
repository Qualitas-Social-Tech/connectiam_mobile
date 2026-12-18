<script setup>
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline';

defineProps({
  modelValue: {
    type: String,
    required: true
  },
  placeholder: {
    type: String,
    required: false,
    default: 'Search...'
  }
});

const emit = defineEmits(['update:modelValue']);
</script>

<template>
  <div class="search-bar">
    <div class="relative">
      <MagnifyingGlassIcon class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary" />
      <input
        type="text"
        :value="modelValue"
        @input="emit('update:modelValue', $event.target.value)"
        :placeholder="placeholder"
        class="search-input pl-10"
      />
    </div>
  </div>
</template>