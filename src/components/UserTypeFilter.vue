<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useUIPolicy } from '../composables/useUIPolicy';

const { t } = useI18n();
const { can } = useUIPolicy();

  
const props = defineProps({
  selectedType: {
    type: String,
    required: true
  }
});

const emit = defineEmits(['update:selectedType']);

const userTypes = [
  { id: 'beneficiary', label: t('userTypes.beneficiaries') },
  { id: 'volunteer', label: t('userTypes.volunteers'), requiredAction: 'action.viewVolunteerTab' },
  { id: 'community', label: t('userTypes.agents') || 'Agents' }
];

const selectType = (type) => {
  emit('update:selectedType', type);
};
</script>

<template>
  <div class="tab-container bg-card-background">
    <div class="tab-buttons flex w-full">
      <button
        v-for="type in userTypes.filter(t => !t.requiredAction || can(t.requiredAction))"
        :key="type.id"
        @click="selectType(type.id)"
        class="tab-button flex-1 py-3 px-4 text-center font-medium transition-colors"
        :class="selectedType === type.id ? 'active-tab' : 'inactive-tab'"
      >
        {{ type.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Tab styles */
.tab-container {
  background-color: var(--card-background);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  width: 100%;
}

.tab-button {
  transition: all 0.3s ease;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.95rem;
}

.active-tab {
  color: var(--accent-color);
  border-bottom: 3px solid var(--accent-color);
  background-color: var(--card-background);
  font-weight: 600;
}

.inactive-tab {
  color: var(--text-secondary);
  border-bottom: 3px solid transparent;
  background-color: var(--card-background);
}
</style>