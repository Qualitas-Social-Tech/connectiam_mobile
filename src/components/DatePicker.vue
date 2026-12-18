<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  min: { type: String, default: null },
  disabled: { type: Boolean, default: false }
});

const emit = defineEmits(['update:modelValue']);
const { locale } = useI18n();

// Native input expects yyyy-MM-dd; we already store that in modelValue
const inputValue = computed({
  get: () => props.modelValue || '',
  set: (v) => emit('update:modelValue', v || '')
});

// Force Spanish-style display by relying on native date input and es locale
// Note: Browsers render date pickers natively; formatting is controlled by the UA.
const inputLang = computed(() => {
  const l = (locale.value || 'es').toLowerCase();
  if (l.startsWith('es')) return 'es-ES';
  if (l.startsWith('ca')) return 'es-ES';
  return 'es-ES';
});
</script>

<template>
  <input
    :lang="inputLang"
    type="date"
    v-model="inputValue"
    :min="min || undefined"
    :placeholder="placeholder"
    class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
    :disabled="disabled"
    inputmode="none"
  />
</template>
