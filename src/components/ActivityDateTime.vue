<script setup>
import { format } from 'date-fns';

defineProps({
  label: {
    type: String,
    required: true
  },
  date: {
    type: String,
    required: true
  }
});

const formatDate = (date) => {
  if (!date) return { date: 'Not specified', time: '' };
  const dateObj = new Date(date);
  return {
    date: format(dateObj, 'dd/MM/yyyy'),
    time: format(dateObj, 'HH:mm')
  };
};
</script>

<template>
  <div class="mb-4">
    <h3 class="text-xs text-secondary mb-1">{{ label }}</h3>
    <div class="flex gap-2">
      <div class="flex-1 bg-card-background rounded-lg px-3 py-2">
        <p class="text-sm text-primary">{{ formatDate(date).date }}</p>
      </div>
      <div class="w-24 bg-card-background rounded-lg px-3 py-2">
        <p class="text-sm text-primary">{{ formatDate(date).time }}</p>
      </div>
    </div>
  </div>
</template>