<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { surveyService } from '../services/surveyService';
import { useToast } from 'vue-toastification';
import { useI18n } from 'vue-i18n';
import { format } from 'date-fns';
import BeneficiarySelectionModal from './BeneficiarySelectionModal.vue';

const { t } = useI18n();

const props = defineProps({
  survey: {
    type: Object,
    required: false, // Make optional to support skeleton loading
    default: () => ({}),
  },
  type: {
    type: String,
    required: true,
    validator: (value) => ['candidate', 'assigned'].includes(value)
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['refresh']);
const router = useRouter();
const toast = useToast();
const showBeneficiaryModal = ref(false);
const isAssigning = ref(false);

const title = computed(() => {
  // Return empty string for skeleton loading
  if (props.isLoading || !props.survey || Object.keys(props.survey).length === 0) {
    return '';
  }
  
  if (props.type === 'assigned') {
    return props.survey.survey || 'Untitled Survey';
  }
  return props.survey.title || 'Untitled Survey';
});

const getQuestionCount = computed(() => {
  // Return 0 for skeleton loading
  if (props.isLoading || !props.survey || Object.keys(props.survey).length === 0) {
    return 0;
  }
  
  if (props.type === 'assigned') {
    // Count non-null question_text fields
    return Array.from({ length: 10 }, (_, i) => i + 1).filter(
      (i) => props.survey[`question${i}_text`] !== null
    ).length;
  }
  // Count non-null question fields for candidate surveys
  return Array.from({ length: 10 }, (_, i) => i + 1).filter(
    (i) => props.survey[`question${i}`] !== null
  ).length;
});

const getAnsweredCount = computed(() => {
  // Return 0 for skeleton loading
  if (props.isLoading || !props.survey || Object.keys(props.survey).length === 0) {
    return 0;
  }
  return props.survey.answered_questions || 0;
});

const navigateToDetails = () => {
  // Don't navigate if loading or no survey data
  if (props.isLoading || !props.survey || Object.keys(props.survey).length === 0) {
    return;
  }
  router.push(`/surveys/details/${props.survey.name}`);
};

const handleAssignSurvey = async (event) => {
  event.stopPropagation();
  // Don't show modal if loading or no survey data
  if (props.isLoading || !props.survey || Object.keys(props.survey).length === 0) {
    return;
  }
  showBeneficiaryModal.value = true;
};

const closeBeneficiaryModal = () => {
  showBeneficiaryModal.value = false;
};

const assignSurveyToBeneficiaries = async (selectedBeneficiaries) => {
  if (selectedBeneficiaries.length === 0) return;
  
  try {
    isAssigning.value = true;
    
    // Create an array of promises for each beneficiary assignment
    const assignmentPromises = selectedBeneficiaries.map(beneficiaryId => 
      surveyService.assignSurvey(beneficiaryId, props.survey.name)
    );

    // Wait for all assignments to complete
    const results = await Promise.all(assignmentPromises);
    
    // Check if any assignments failed
    const failures = results.filter(result => result.error);
    
    if (failures.length > 0) {
      toast.error(`Failed to assign survey to ${failures.length} beneficiaries`);
    }
    
    if (failures.length < selectedBeneficiaries.length) {
      // At least some assignments succeeded
      toast.success(`Survey assigned to ${selectedBeneficiaries.length - failures.length} beneficiaries`);
    emit('refresh');
    }
  } catch (err) {
    console.error('Error assigning survey:', err);
    toast.error('Failed to assign survey');
  } finally {
    isAssigning.value = false;
  }
};
</script>

<template>
  <div>
    <div
      class="bg-card-background rounded-lg cursor-pointer"
      @click="!isLoading ? navigateToDetails() : null"
    >
      <div class="p-4 flex items-center justify-between gap-4">
        <!-- Skeleton Loading State -->
        <template v-if="isLoading">
          <div class="flex-1">
            <div class="skeleton-loader h-4 w-40 rounded mb-2"></div>
            <div v-if="type === 'assigned'" class="skeleton-loader h-3 w-32 rounded mb-1"></div>
            <div v-if="type === 'assigned'" class="skeleton-loader h-3 w-48 rounded mb-2"></div>
            <div class="flex items-center gap-2">
              <div class="skeleton-loader h-3 w-24 rounded"></div>
              <div v-if="type === 'assigned'" class="skeleton-loader h-5 w-16 rounded-full"></div>
            </div>
          </div>
          <div v-if="type === 'candidate'" class="flex-shrink-0">
            <div class="skeleton-loader h-7 w-16 rounded-lg"></div>
          </div>
        </template>

        <!-- Normal Content -->
        <template v-else>
          <div class="flex-1">
            <h3 class="text-primary text-sm font-medium mb-1 flex-1">
              {{ title }}
            </h3>
            <div v-if="type === 'assigned' && survey.activity" class="text-sm text-secondary">
              {{ survey.activity }}
            </div>
            <div v-if="type === 'assigned' && survey.date_assigned" class="text-sm text-secondary"> {{ t('fields.assignDate') }}:
              {{ format(new Date(survey.date_assigned), 'dd/MM/yyyy HH:mm') }}
            </div>
            <div class="flex items-center gap-2">
              <span class="text-secondary text-sm">
                {{
                  type === 'candidate'
                    ? `${getQuestionCount} ${t('values.questions')}`
                    : `${getAnsweredCount} / ${getQuestionCount} ${t(
                        'values.answered'
                      )}`
                }}
              </span>
              <span
                v-if="type === 'assigned' && survey.activity"
                class="px-2 py-0.5 rounded-full text-sm font-medium bg-accent/10 text-accent border border-accent/20"
              >
                {{ t('values.activity') }}
              </span>
            </div>
          </div>
          <div v-if="type === 'candidate'" class="flex-shrink-0">
            <button
              @click="handleAssignSurvey"
              class="px-3 py-1 text-sm bg-accent text-white rounded-lg hover:bg-accent/90 transition-colors"
              :disabled="isAssigning"
            >
              <span v-if="isAssigning">{{ t('buttons.creating') }}</span>
              <span v-else>{{ t('buttons.assign') }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- Beneficiary Selection Modal -->
    <BeneficiarySelectionModal
      v-if="!isLoading"
      :show="showBeneficiaryModal"
      :title="t('dialogs.wantAssignSurvey')"
      :confirm-button-text="t('buttons.assign')"
      @close="closeBeneficiaryModal"
      @confirm="assignSurveyToBeneficiaries"
    />
  </div>
</template>

<style scoped>
/* Skeleton loading animation */
.skeleton-loader {
  animation: skeleton-pulse 1.5s ease-in-out infinite;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
}

.dark .skeleton-loader {
  background: linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%);
  background-size: 200% 100%;
}

@keyframes skeleton-pulse {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}
</style>