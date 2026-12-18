<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  modelValue: { type: String, default: '' }, // expected HH:mm
  placeholder: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  step: { type: Number, default: 60 } // seconds
});

const emit = defineEmits(['update:modelValue']);
const { locale } = useI18n();

const inputValue = computed({
  get: () => props.modelValue || '',
  set: (v) => emit('update:modelValue', v || '')
});

const inputLang = computed(() => {
  const l = (locale.value || 'es').toLowerCase();
  if (l.startsWith('es')) return 'es-ES';
  if (l.startsWith('ca')) return 'es-ES';
  return 'es-ES';
});

const stepAttr = computed(() => {
  // HTML time input step is in seconds; honor provided step
  return Math.max(1, props.step);
});
</script>

<template>
  <input
    :lang="inputLang"
    type="time"
    v-model="inputValue"
    :step="stepAttr"
    :placeholder="placeholder"
    class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
    :disabled="disabled"
    inputmode="none"
  />
</template>
