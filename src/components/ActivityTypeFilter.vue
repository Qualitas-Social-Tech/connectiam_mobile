<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const props = defineProps({
  selectedType: {
    type: String,
    required: true
  }
});

const emit = defineEmits(['update:selectedType']);

const activityTypes = [
  { id: 'blueprints', label: t('activityTypes.blueprints') },
  { id: 'activities', label: t('activityTypes.activities') }
];

const selectType = (type) => {
  emit('update:selectedType', type);
};
</script>

<template>
  <div class="flex gap-2 mb-1 overflow-x-auto p-2">
    <button
      v-for="type in activityTypes"
      :key="type.id"
      @click="selectType(type.id)"
      class="px-4 py-2 rounded-full text-sm transition-colors whitespace-nowrap"
      :class="selectedType === type.id ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'"
    >
      {{ type.label }}
    </button>
  </div>
</template> 