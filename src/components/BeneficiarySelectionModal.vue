<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { XMarkIcon } from '@heroicons/vue/24/outline';
import { beneficiaryService } from '../services/beneficiaryService';
import { useI18n } from 'vue-i18n';
import UserAvatar from './common/UserAvatar.vue';

const { t } = useI18n();

const props = defineProps({
  show: {
    type: Boolean,
    required: true
  },
  // Optional list of beneficiary IDs to exclude (e.g., already assigned)
  excludeBeneficiaryIds: {
    type: Array,
    default: () => []
  },
  // Title for the modal
  title: {
    type: String,
    default: ''
  },
  // Button text for the confirm button
  confirmButtonText: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['close', 'confirm']);

const loading = ref(true);
const beneficiaries = ref([]);
const selectedBeneficiaries = ref([]);

const availableBeneficiaries = computed(() => {
  return beneficiaries.value.filter(
    (beneficiary) => !props.excludeBeneficiaryIds.includes(beneficiary.id)
  );
});

const fetchBeneficiaries = async () => {
  try {
    loading.value = true;
    const response = await beneficiaryService.getBeneficiaries();
    if (!response.error) {
      beneficiaries.value = response.data;
    }
  } catch (err) {
    console.error('Error fetching beneficiaries:', err);
  } finally {
    loading.value = false;
  }
};

const close = () => {
  emit('close');
};

const confirm = () => {
  emit('confirm', selectedBeneficiaries.value);
  close();
};

const toggleBeneficiary = (beneficiaryId) => {
  const index = selectedBeneficiaries.value.indexOf(beneficiaryId);
  if (index === -1) {
    // Add to selected
    selectedBeneficiaries.value.push(beneficiaryId);
  } else {
    // Remove from selected
    selectedBeneficiaries.value.splice(index, 1);
  }
};

const selectAllBeneficiaries = () => {
  if (availableBeneficiaries.value.length === 0) return;
  
  // Check if all are already selected
  if (selectedBeneficiaries.value.length === availableBeneficiaries.value.length) {
    // Deselect all
    selectedBeneficiaries.value = [];
  } else {
    // Select all
    selectedBeneficiaries.value = availableBeneficiaries.value.map(b => b.id);
  }
};

const isBeneficiarySelected = (beneficiaryId) => {
  return selectedBeneficiaries.value.includes(beneficiaryId);
};

onMounted(() => {
  if (props.show) {
    fetchBeneficiaries();
  }
});

// Watch for show prop changes to reset and fetch data when modal opens
watch(() => props.show, (newVal) => {
  if (newVal) {
    selectedBeneficiaries.value = [];
    fetchBeneficiaries();
  }
});
</script>

<template>
  <div
    v-if="show"
    class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    @click.self="close"
  >
    <div class="bg-card-background rounded-lg p-4 w-11/12 max-w-md max-h-[85vh] overflow-y-auto">
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-lg font-bold text-primary">
          {{ title || t('dialogs.selectBeneficiary') }}
        </h3>
        <button @click="close" class="text-secondary">
          <XMarkIcon class="w-6 h-6" />
        </button>
      </div>

      <div class="space-y-4">
        <div class="mt-2">
          <div class="flex justify-between items-center mb-3">
            <h4 class="text-sm font-medium text-primary">{{ t('fields.assignedBeneficiaries') }}</h4>
            <button 
              @click="selectAllBeneficiaries" 
              class="text-xs text-accent hover:underline"
              v-if="availableBeneficiaries.length > 0"
            >
              {{ selectedBeneficiaries.length === availableBeneficiaries.length ? t('buttons.deselectAll') : t('buttons.selectAll') }}
            </button>
          </div>
          
          <div class="rounded-lg border border-divider bg-app-background p-2">
            <div v-if="loading" class="p-4 text-center text-secondary">
              <div class="spinner"></div>
              <p>{{ t('info.loadingBeneficiaries') }}</p>
            </div>
            
            <div v-else-if="availableBeneficiaries.length === 0" class="py-4 text-center text-secondary">
              <p>{{ t('info.noBeneficiariesAvailable') }}</p>
            </div>
            
            <div v-else class="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto">
              <div
                v-for="beneficiary in availableBeneficiaries"
                :key="beneficiary.id"
                @click="toggleBeneficiary(beneficiary.id)"
                class="flex items-center justify-between p-2 rounded-lg hover:bg-app-background/80 cursor-pointer transition-colors"
                :class="{ 'bg-accent/10 border border-accent/20': isBeneficiarySelected(beneficiary.id) }"
              >
                <div class="flex items-center">
                  <div class="mr-2">
                    <UserAvatar 
                      :user-image="beneficiary.image_url" 
                      :fallback-name="beneficiary.nickname || beneficiary.name" 
                    />
                  </div>
                  <div>
                    <div class="text-sm font-medium text-primary">{{ beneficiary.nickname || beneficiary.name }}</div>
                    <div class="text-xs text-secondary">{{ beneficiary.municipality }}</div>
                  </div>
                </div>
                <div @click.stop="toggleBeneficiary(beneficiary.id)">
                  <div 
                    class="h-4 w-4 rounded border flex items-center justify-center"
                    :class="isBeneficiarySelected(beneficiary.id) 
                      ? 'bg-accent border-accent' 
                      : 'border-gray-300'"
                  >
                    <svg v-if="isBeneficiarySelected(beneficiary.id)" class="w-3 h-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                      <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          @click="confirm"
          :disabled="selectedBeneficiaries.length === 0"
          :class="[
            'w-full py-2 rounded-lg text-white',
            selectedBeneficiaries.length > 0 
              ? 'bg-accent hover:bg-accent/90 cursor-pointer' 
              : 'bg-gray-400 cursor-not-allowed'
          ]"
        >
          {{ confirmButtonText || t('buttons.assign') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--divider-color);
  border-top: 3px solid var(--accent-color);
  border-radius: 50%;
  margin: 20px auto;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
</style> 