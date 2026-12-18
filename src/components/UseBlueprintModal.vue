<script setup>
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import DatePicker from './DatePicker.vue';
import TimePicker from './TimePicker.vue';
import { XMarkIcon, UserCircleIcon, DocumentIcon, ChevronDownIcon, ChevronUpIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline';
import { useToast } from 'vue-toastification';
import { useI18n } from 'vue-i18n';
import axiosInstance from '../services/api/axiosInstance';
import { apiMethod } from '../services/api/endpoints';
import { authService } from '../services/authService';

const { t, locale } = useI18n();
const toast = useToast();

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true
  },
  blueprint: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close', 'activity-created']);

const startDate = ref('');
const startTime = ref('');
const selectedAgentId = ref('');
const isLimitedPlaces = ref(false);
const capacity = ref(null);
const communityAgents = ref([]);
const loading = ref(false);
const submitting = ref(false);
const beneficiaries = ref([]);
const selectedBeneficiaries = ref([]);
const showDescription = ref(false);
const currentStep = ref(1);
const totalSteps = 3;

const validation = ref({
  agentError: '',
  dateError: '',
  timeError: '',
  capacityError: ''
});

const close = () => {
  // Reset all state
  currentStep.value = 1;
  validation.value = {
    agentError: '',
    dateError: '',
    timeError: '',
    capacityError: ''
  };
  emit('close');
};

const minDate = computed(() => {
  const today = new Date();
  return today.toISOString().split('T')[0];
});

// Map app locales to appropriate BCP-47 tags to influence native pickers
const inputLang = computed(() => {
  const l = (locale?.value || 'es').toLowerCase();
  if (l.startsWith('es')) return 'es-ES';
  if (l.startsWith('ca')) return 'ca-ES';
  if (l === 'en' || l.startsWith('en')) return 'en-GB'; // 24h format by default
  return 'en-GB';
});

const getCommunityAgents = async () => {
  try {
    loading.value = true;
    const response = await axiosInstance.get(apiMethod('community_agent_api.get_community_agents'));
    
    if (response.data && response.data.message) {
      communityAgents.value = response.data.message.map(agent => ({
        id: agent.name,
        name: agent.display_name,
        municipality: agent.municipality?.municipality_display_name || ''
      }));
    }
  } catch (error) {
    console.error('Error fetching community agents:', error);
    toast.error('Error loading community agents');
  } finally {
    loading.value = false;
  }
};

const getBeneficiaries = async () => {
  try {
    loading.value = true;
    const response = await axiosInstance.get(apiMethod('beneficiary_api.get_beneficiaries'));
    
    if (response.data && response.data.message) {
      beneficiaries.value = response.data.message.map(beneficiary => ({
        id: beneficiary.name,
        nickname: beneficiary.nickname,
        municipality: beneficiary.municipality?.municipality_display_name || '',
        image_url: beneficiary.image_url || null
      }));
    }
  } catch (error) {
    console.error('Error fetching beneficiaries:', error);
    toast.error('Error loading beneficiaries');
  } finally {
    loading.value = false;
  }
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
  if (beneficiaries.value.length === 0) return;
  
  // Check if all are already selected
  if (selectedBeneficiaries.value.length === beneficiaries.value.length) {
    // Deselect all
    selectedBeneficiaries.value = [];
  } else {
    // Select all
    selectedBeneficiaries.value = beneficiaries.value.map(b => b.id);
  }
};

const isBeneficiarySelected = (beneficiaryId) => {
  return selectedBeneficiaries.value.includes(beneficiaryId);
};

const toggleDescription = () => {
  showDescription.value = !showDescription.value;
};

const nextStep = () => {
  // Reset validation errors
  validation.value = {
    agentError: '',
    dateError: '',
    timeError: '',
    capacityError: ''
  };
  
  // Validate current step
  if (currentStep.value === 1) {
    if (!selectedAgentId.value) {
      validation.value.agentError = t('errors.communityAgentRequired') || 'Community agent is required';
      return;
    }
  } else if (currentStep.value === 2) {
    if (!startDate.value) {
      validation.value.dateError = t('errors.startDateRequired') || 'Start date is required';
      return;
    }
    
    if (!startTime.value) {
      validation.value.timeError = t('errors.startTimeRequired') || 'Start time is required';
      return;
    }
  }
  
  if (currentStep.value < totalSteps) {
    currentStep.value++;
  }
};

const prevStep = () => {
  if (currentStep.value > 1) {
    currentStep.value--;
  }
};

const createActivityFromBlueprint = async () => {
  // Check if capacity is valid when limited places is checked
  if (isLimitedPlaces.value && (!capacity.value || capacity.value <= 0)) {
    validation.value.capacityError = t('errors.capacityRequired') || 'Capacity is required for limited places';
    return;
  }
  
  // Prepare the combined datetime
  const formattedDateTime = `${startDate.value} ${startTime.value}:00`;
  
  try {
    submitting.value = true;
    
    // Prepare request payload
    const payload = {
      blueprint_id: props.blueprint.name,
      start_datetime: formattedDateTime,
      community_agent: selectedAgentId.value,
      is_limited_places: isLimitedPlaces.value,
      num_places: isLimitedPlaces.value ? capacity.value : null,
      beneficiaries: selectedBeneficiaries.value
    };

    const response = await axiosInstance.post(
      apiMethod('activity_blueprints.create_activity_from_blueprint'), 
      payload
    );

    if (response.data && response.data.message) {
      toast.success(t('messages.activityCreatedSuccess') || 'Activity created successfully');
      emit('activity-created', response.data.message);
      close();
    }
  } catch (error) {
    console.error('Error creating activity from blueprint:', error);
    console.error('Error response:', error.response?.data);
    toast.error(error.response?.data?.message || 'Failed to create activity');
  } finally {
    submitting.value = false;
  }
};

onMounted(() => {
  getCommunityAgents();
  getBeneficiaries();
});
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
    <div class="bg-card-background rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
      <div class="flex justify-between items-center mb-6 border-b border-gray-200/20 pb-4">
        <div class="flex items-center gap-3">
          <div class="bg-blue-600 p-2 rounded-full shadow-md text-white">
            <DocumentIcon class="w-5 h-5" />
          </div>
          <h3 class="text-xl font-bold text-primary">
            {{ t('dialogs.createActivityFromBlueprint') || 'Create Activity from Blueprint' }}
          </h3>
        </div>
        <button @click="close" class="bg-gray-200/10 hover:bg-gray-200/20 rounded-full p-2 text-secondary transition-colors">
          <XMarkIcon class="w-6 h-6" />
        </button>
      </div>

      <div class="space-y-6">
        <!-- Blueprint info section - collapsible -->
        <div class="bg-primary/5 rounded-lg overflow-hidden">
          <button 
            @click="toggleDescription"
            class="w-full p-3 flex justify-between items-center"
          >
            <h4 class="font-medium text-primary">{{ blueprint.title }}</h4>
            <component 
              :is="showDescription ? ChevronUpIcon : ChevronDownIcon" 
              class="w-5 h-5 text-primary transition-transform"
            />
          </button>
          <div v-show="showDescription" class="p-4 pt-0 text-sm text-secondary">
            <p>{{ blueprint.description }}</p>
          </div>
        </div>

        <!-- Steps indicator -->
        <div class="relative flex items-center justify-between w-full mb-8 px-2">
          <!-- Step connecting lines -->
          <div class="absolute h-1 bg-gray-200 dark:bg-gray-700 left-0 right-0 top-1/2 transform -translate-y-1/2 z-0"></div>
          <div 
            class="absolute h-1 bg-green-500 left-0 top-1/2 transform -translate-y-1/2 z-0"
            :style="`width: ${(currentStep - 1) / (totalSteps - 1) * 100}%`"
          ></div>
          
          <!-- Step circles -->
          <div 
            v-for="step in totalSteps" 
            :key="step" 
            class="z-10 flex flex-col items-center"
          >
            <div 
              class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors shadow-md"
              :class="step === currentStep 
                ? 'bg-accent text-white' 
                : (step < currentStep ? 'bg-green-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300')"
            >
              <span v-if="step < currentStep">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                </svg>
              </span>
              <span v-else>{{ step }}</span>
            </div>
            <div class="text-xs font-medium mt-2 text-primary">
              <span v-if="step === 1">{{ t('fields.communityAgent') || 'Agent' }}</span>
              <span v-else-if="step === 2">{{ t('fields.date') }} & {{ t('fields.time') }}</span>
              <span v-else-if="step === 3">{{ t('fields.assignBeneficiaries') || 'Assign' }}</span>
            </div>
          </div>
        </div>

        <!-- Step 1: Community Agent Selection -->
        <div v-if="currentStep === 1" class="bg-gray-50/5 border border-gray-200/20 rounded-lg p-6 transition-all duration-300">
          <h3 class="text-lg font-medium text-primary mb-4 flex items-center">
            <span class="bg-accent/10 rounded-full w-8 h-8 inline-flex items-center justify-center text-accent mr-2">1</span>
            {{ t('fields.communityAgent') || 'Community Agent' }}
          </h3>
          <p class="text-secondary text-sm mb-4">{{ t('dialogs.selectCommunityAgent') || 'Select the community agent responsible for this activity' }}</p>
          
          <div>
            <select
              v-model="selectedAgentId"
              class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
              :class="{ 'ring-1 ring-red-500': validation.agentError }"
              required
            >
              <option value="">{{ t('dialogs.selectCommunityAgent') }}</option>
              <option v-for="agent in communityAgents" :key="agent.id" :value="agent.id">
                {{ agent.name }} {{ agent.municipality ? `- ${agent.municipality}` : '' }}
              </option>
            </select>
            <p v-if="validation.agentError" class="mt-1 text-xs text-red-500">
              {{ validation.agentError }}
            </p>
          </div>
        </div>

        <!-- Step 2: Date and Time Selection -->
        <div v-if="currentStep === 2" class="bg-gray-50/5 border border-gray-200/20 rounded-lg p-6 transition-all duration-300">
          <h3 class="text-lg font-medium text-primary mb-4 flex items-center">
            <span class="bg-accent/10 rounded-full w-8 h-8 inline-flex items-center justify-center text-accent mr-2">2</span>
            {{ t('fields.startDateTime') || 'Date and Time' }}
          </h3>
          <p class="text-secondary text-sm mb-4">{{ t('fields.startDateTime') || 'When will this activity take place?' }}</p>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-primary mb-2">
                {{ t('fields.date') }} <span class="text-red-500">*</span>
              </label>
              <DatePicker
                v-model="startDate"
                :placeholder="t('fields.date')"
                :min="minDate"
              />
              <p v-if="validation.dateError" class="mt-1 text-xs text-red-500">
                {{ validation.dateError }}
              </p>
            </div>

            <div>
              <label class="block text-sm font-medium text-primary mb-2">
                {{ t('fields.time') }} <span class="text-red-500">*</span>
              </label>
              <TimePicker
                v-model="startTime"
                :placeholder="t('fields.time')"
              />
              <p v-if="validation.timeError" class="mt-1 text-xs text-red-500">
                {{ validation.timeError }}
              </p>
            </div>
          </div>
        </div>

        <!-- Step 3: Places and Beneficiaries -->
        <div v-if="currentStep === 3" class="bg-gray-50/5 border border-gray-200/20 rounded-lg p-6 transition-all duration-300">
          <h3 class="text-lg font-medium text-primary mb-4 flex items-center">
            <span class="bg-accent/10 rounded-full w-8 h-8 inline-flex items-center justify-center text-accent mr-2">3</span>
            {{ t('fields.capacity') || 'Capacity' }} & {{ t('fields.assignBeneficiaries') || 'Recommend it to' }}
          </h3>
          <p class="text-secondary text-sm mb-4">{{ t('fields.assignBeneficiaries') || 'Recommend it to' }}</p>

          <div class="mb-6">
            <div class="flex items-center mb-3 bg-accent/5 p-3 rounded-lg">
              <input
                type="checkbox"
                id="limitedPlaces"
                v-model="isLimitedPlaces"
                class="w-5 h-5 text-accent rounded focus:ring-accent"
              />
              <label for="limitedPlaces" class="ml-2 font-medium text-primary">
                {{ t('fields.limitedPlaces') }}
              </label>
            </div>
            
            <div v-if="isLimitedPlaces" class="mt-2">
              <label class="block text-sm font-medium text-primary mb-2">
                {{ t('fields.capacity') }} <span class="text-red-500">*</span>
              </label>
              <input
                type="number"
                v-model="capacity"
                min="1"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                :class="{ 'ring-1 ring-red-500': validation.capacityError }"
                required
              />
              <p v-if="validation.capacityError" class="mt-1 text-xs text-red-500">
                {{ validation.capacityError }}
              </p>
            </div>
          </div>

          <!-- Beneficiaries section -->
          <div>
            <div class="flex justify-between items-center mb-3">
              <h4 class="font-medium text-primary">{{ t('fields.assignBeneficiaries') || 'Recommend it to' }}</h4>
              <button 
                type="button" 
                @click="selectAllBeneficiaries"
                class="text-xs px-2 py-1 bg-accent/10 rounded text-accent hover:bg-accent/20 transition-colors"
              >
                {{ selectedBeneficiaries.length === beneficiaries.length ? (t('buttons.deselectAll') || 'Deselect All') : (t('buttons.selectAll') || 'Select All') }}
              </button>
            </div>
            
            <div class="max-h-48 overflow-y-auto rounded-lg border border-gray-200/20 p-2 bg-app-background/50">
              <div v-if="beneficiaries.length === 0" class="text-center py-4 text-secondary text-sm">
                {{ t('info.noBeneficiariesAvailable') || 'No beneficiaries available' }}
              </div>
              
              <div
                v-for="beneficiary in beneficiaries"
                :key="beneficiary.id"
                @click="toggleBeneficiary(beneficiary.id)"
                class="flex items-center p-2 rounded-lg cursor-pointer transition-colors mb-1"
                :class="isBeneficiarySelected(beneficiary.id) ? 'bg-accent/10' : 'hover:bg-gray-100/10'"
              >
                <div class="flex-shrink-0 mr-3">
                  <img
                    v-if="beneficiary.image_url"
                    :src="beneficiary.image_url"
                    :alt="beneficiary.nickname"
                    class="w-8 h-8 rounded-full object-cover"
                  />
                  <UserCircleIcon v-else class="w-8 h-8 text-secondary" />
                </div>
                <div class="flex-1">
                  <div class="text-sm text-primary">{{ beneficiary.nickname }}</div>
                  <div class="text-xs text-secondary">{{ beneficiary.municipality }}</div>
                </div>
                <div class="flex-shrink-0 ml-2">
                  <div
                    class="w-5 h-5 rounded-sm border"
                    :class="isBeneficiarySelected(beneficiary.id) ? 'bg-accent border-accent' : 'border-gray-300'"
                  >
                    <svg v-if="isBeneficiarySelected(beneficiary.id)" class="w-5 h-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                      <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex justify-between pt-6 border-t border-gray-200/20 mt-6">
          <!-- Back button (hidden on first step) -->
          <button
            v-if="currentStep > 1"
            type="button"
            @click="prevStep"
            class="flex items-center px-5 py-2.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-primary hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <ChevronLeftIcon class="w-5 h-5 mr-1.5" />
            {{ t('buttons.back') || 'Back' }}
          </button>
          <div v-else></div>

          <!-- Step counter -->
          <div class="hidden md:flex items-center text-secondary text-sm">
            {{ t('step') || 'Step' }} {{ currentStep }}/{{ totalSteps }}
          </div>

          <!-- Next/Submit button -->
          <button
            type="button"
            v-if="currentStep < totalSteps"
            @click="nextStep"
            class="flex items-center px-6 py-2.5 rounded-lg bg-accent text-white hover:bg-accent/90 transition-colors font-medium"
          >
            {{ t('buttons.next') || 'Next' }}
            <ChevronRightIcon class="w-5 h-5 ml-1.5" />
          </button>
          <button
            v-else
            type="button"
            @click="createActivityFromBlueprint"
            class="px-6 py-2.5 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors font-medium"
            :disabled="submitting"
          >
            <span v-if="submitting">{{ t('buttons.creating') || 'Creating' }}...</span>
            <span v-else>{{ t('buttons.create') || 'Create Activity' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--divider-color);
  border-top: 2px solid var(--accent-color);
  border-radius: 50%;
  margin: 0 auto;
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