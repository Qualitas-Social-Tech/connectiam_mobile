<script setup>
import { ref, computed, onMounted, onActivated, watch, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { activityService } from '../services/activityService';
import { authService } from '../services/authService';
import { municipalityService } from '../services/municipalityService';
import { XMarkIcon, DocumentIcon, UserCircleIcon, ChevronDownIcon, ChevronUpIcon, ChevronLeftIcon, ChevronRightIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/solid';
import { ChevronLeftIcon as ChevronLeftOutline } from '@heroicons/vue/24/outline';
import ActivityCard from '../components/ActivityCard.vue';
import { isAfter } from 'date-fns';
import { useI18n } from 'vue-i18n';
import DatePicker from '../components/DatePicker.vue';
import TimePicker from '../components/TimePicker.vue';
import { useToast } from 'vue-toastification';
import axiosInstance from '../services/api/axiosInstance';
import { apiMethod } from '../services/api/endpoints';
import UserAvatar from '../components/common/UserAvatar.vue';
import AuthenticatedImage from '../components/common/AuthenticatedImage.vue';
import { useUIPolicy } from '../composables/useUIPolicy';

const { t, locale } = useI18n();
const toast = useToast();
const { can } = useUIPolicy();

const router = useRouter();
const route = useRoute();
const activities = ref([]);
const loadingActivities = ref(false);
const errorActivities = ref(null);

// Loading states for different sections  
const isLoadingActivities = ref(true);

// Create wizard state
const showCreateWizard = ref(false);
const blueprints = ref([]);
const loadingBlueprints = ref(false);
const errorBlueprints = ref(null);
const selectedBlueprint = ref(null);

// Wizard steps management
const currentStep = ref(1);
const totalSteps = 5; // Blueprint selection + 4 steps (now including title/description)

// Wizard form data
const startDate = ref('');
const startTime = ref('');
const durationMinutes = ref(60);
const selectedAgentId = ref('');
const isLimitedPlaces = ref(false);
const capacity = ref(null);
const communityAgents = ref([]);
const loading = ref(false);
const submitting = ref(false);
const beneficiaries = ref([]);
const selectedBeneficiaries = ref([]);
const showDescription = ref(false);
const activityTitle = ref('');
const activityDescription = ref('');
const selectedHobby = ref('');
const activityHobbies = ref([]);
const formData = ref(null);

// Municipality data for Walk activities
const municipalities = ref([]);
const municipalitySearchQuery = ref('');
const showMunicipalityDropdown = ref(false);

// Walk-specific fields
const startingPoint = ref('');
const destinationPoint = ref('');
const selectedMunicipality = ref('');

// Cinema-specific fields
const movieOrPlay = ref('');
const isPaidActivity = ref(false);
const activityCost = ref('');

// Validation
const validation = ref({
  locationError: '',
  dateError: '',
  timeError: '',
  capacityError: '',
  titleError: '',
  descriptionError: '',
  hobbiesError: '',
  startingPointError: '',
  destinationPointError: '',
  movieOrPlayError: '',
  costError: '',
  municipalityError: ''
});

// Search functionality
const searchQuery = ref('');

// Computed property to check if selected blueprint is a Walk
const isWalkActivity = computed(() => {
  return selectedBlueprint.value?.blueprint_type?.blueprint_type_name === 'Walk';
});

// Computed property to check if selected blueprint is a Cinema
const isCinemaActivity = computed(() => {
  return selectedBlueprint.value?.blueprint_type?.blueprint_type_name === 'Cinema';
});


// Formatted duration label (e.g., "1 hours 30 minutes")
const durationLabel = computed(() => {
  const total = Number(durationMinutes.value || 0);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const hourLabel = hours === 1 ? t('time.hour') : t('time.hours');
  const minuteLabel = minutes === 1 ? t('time.minute') : t('time.minutes');
  if (hours > 0 && minutes > 0) return `${hours} ${hourLabel} ${minutes} ${minuteLabel}`;
  if (hours > 0) return `${hours} ${hourLabel}`;
  return `${minutes} ${minuteLabel}`;
});



// Computed property for filtered municipalities
const filteredMunicipalities = computed(() => {
  if (!municipalities.value) return [];
  
  if (!municipalitySearchQuery.value) {
    return municipalities.value;
  }
  
  const query = municipalitySearchQuery.value.toLowerCase().trim();
  
  return municipalities.value.filter((municipality) => {
    return municipality.municipi_nom?.toLowerCase().includes(query);
  });
});

// Watch for hobby changes to clear validation errors
watch(
  () => activityHobbies.value,
  (newValue) => {
    if (newValue.length > 0) {
      validation.value.hobbiesError = '';
    }
  },
  { deep: true }
);

// Computed property for filtered activities
const filteredActivities = computed(() => {
  if (!activities.value) return [];
  
  if (!searchQuery.value) {
    return activities.value;
  }
  
  const query = searchQuery.value.toLowerCase().trim();
  
  return activities.value.filter((activity) => {
    // Search in multiple fields
    return (
      // Title (search in both title and activity_title properties)
      (activity.title?.toLowerCase().includes(query)) ||
      (activity.activity_title?.toLowerCase().includes(query)) ||
      // Description
      (activity.description?.toLowerCase().includes(query)) ||
      // Municipality
      (activity.municipality?.toLowerCase().includes(query)) ||
      // Target audience - handle different formats
      (typeof activity.target_audience === 'string' && activity.target_audience.toLowerCase().includes(query)) ||
      (activity.target_audience?.target_audience_display_name?.toLowerCase().includes(query)) ||
      // Volunteer name
      (activity.volunteer?.volunteer_name?.toLowerCase().includes(query)) ||
      // Volunteer display name
      (activity.volunteer?.display_name?.toLowerCase().includes(query)) ||
      // Hobbies (if it's an array, join and search)
      (Array.isArray(activity.hobbies) && 
        activity.hobbies.some(hobby => typeof hobby === 'string' && hobby.toLowerCase().includes(query)))
    );
  });
});

const fetchActivities = async () => {
  try {
    loadingActivities.value = true;
    isLoadingActivities.value = true;
    errorActivities.value = null;

    const response = await activityService.getActivities();

    if (response.error) {
      errorActivities.value = response.error;
      return;
    }

    activities.value = response.data || [];
  } catch (err) {
    errorActivities.value = 'Failed to load activities. Please try again later.';
    console.error('Error fetching activities:', err);
  } finally {
    loadingActivities.value = false;
    isLoadingActivities.value = false;
  }
};

// Activity wizard functions
const openCreateWizard = async () => {
  resetWizard();
  showCreateWizard.value = true;
  await Promise.all([fetchBlueprints(), fetchFormData()]);
};

const closeCreateWizard = () => {
  showCreateWizard.value = false;
  resetWizard();
};

const resetWizard = () => {
  currentStep.value = 1;
  selectedBlueprint.value = null;
  startDate.value = '';
  startTime.value = '';
  durationMinutes.value = 60;
  selectedAgentId.value = '';
  isLimitedPlaces.value = false;
  capacity.value = null;
  selectedBeneficiaries.value = [];
  activityTitle.value = '';
  activityDescription.value = '';
  selectedHobby.value = '';
  activityHobbies.value = [];
  startingPoint.value = '';
  destinationPoint.value = '';
  selectedMunicipality.value = '';
  municipalitySearchQuery.value = '';
  showMunicipalityDropdown.value = false;
  movieOrPlay.value = '';
  isPaidActivity.value = false;
  activityCost.value = '';
  validation.value = {
    locationError: '',
    dateError: '',
    timeError: '',
    capacityError: '',
    titleError: '',
    descriptionError: '',
    hobbiesError: '',
    startingPointError: '',
    destinationPointError: '',
    movieOrPlayError: '',
    costError: '',
    municipalityError: ''
  };
};

const fetchBlueprints = async () => {
  try {
    loadingBlueprints.value = true;
    errorBlueprints.value = null;

    const response = await activityService.getActivityBlueprints();

    if (response.error) {
      errorBlueprints.value = response.error;
      return;
    }

    blueprints.value = response.data || [];
  } catch (err) {
    errorBlueprints.value = 'Failed to load activity blueprints. Please try again later.';
    console.error('Error fetching activity blueprints:', err);
  } finally {
    loadingBlueprints.value = false;
  }
};

const selectBlueprint = (blueprint) => {
  selectedBlueprint.value = blueprint;
  nextStep();
  
  // Load required data for next steps
  getCommunityAgents();
  getBeneficiaries();
  
  // Load municipalities for Walk activities
  if (blueprint?.blueprint_type?.blueprint_type_name === 'Walk') {
    getMunicipalities();
  }
};

const toggleDescription = () => {
  showDescription.value = !showDescription.value;
};

// Helpers for wizard steps
const nextStep = () => {
  // Reset validation errors
  validation.value = {
    locationError: '',
    dateError: '',
    timeError: '',
    capacityError: '',
    titleError: '',
    descriptionError: '',
    hobbiesError: '',
    startingPointError: '',
    destinationPointError: '',
    movieOrPlayError: '',
    costError: '',
    municipalityError: ''
  };
  
  // Validate current step
  if (currentStep.value === 2) { // Title and description
    if (!activityTitle.value || activityTitle.value.trim() === '') {
      validation.value.titleError = t('errors.titleRequired');
      return;
    }
    if (activityHobbies.value.length === 0) {
      validation.value.hobbiesError = t('errors.hobbyRequired');
      return;
    }
    // Additional validation for Cinema activities
    if (isCinemaActivity.value) {
      if (!movieOrPlay.value || movieOrPlay.value.trim() === '') {
        validation.value.movieOrPlayError = t('errors.movieOrPlayRequired');
        return;
      }
      // Validate cost if it's a paid activity
      if (isPaidActivity.value) {
        if (!activityCost.value || activityCost.value.trim() === '') {
          validation.value.costError = t('errors.costRequired');
          return;
        }
        // Validate cost format (must be a valid decimal number with comma)
        const costRegex = /^\d+(,\d{1,2})?$/;
        if (!costRegex.test(activityCost.value.trim())) {
          validation.value.costError = t('errors.invalidCostFormat');
          return;
        }
      }
    }
  } else if (currentStep.value === 3) { // Location selection
    if (isWalkActivity.value) {
      // For Walk activities, validate starting and destination points and municipality
      if (!startingPoint.value || startingPoint.value.trim() === '') {
        validation.value.startingPointError = t('errors.startingPointRequired');
        return;
      }
      if (!destinationPoint.value || destinationPoint.value.trim() === '') {
        validation.value.destinationPointError = t('errors.destinationPointRequired');
        return;
      }
      if (!selectedMunicipality.value) {
        validation.value.municipalityError = t('errors.municipalityRequired');
        return;
      }
    } else {
      // For non-Walk activities, validate community agent
      if (!selectedAgentId.value) {
        validation.value.locationError = t('errors.locationRequired');
        return;
      }
    }
  } else if (currentStep.value === 4) { // Date & time selection
    if (!startDate.value) {
      validation.value.dateError = t('errors.startDateRequired');
      return;
    }
    
    // Check if the selected date is in the past
    const selectedDate = new Date(startDate.value);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to compare only dates
    
    if (selectedDate < today) {
      validation.value.dateError = t('errors.pastDateNotAllowed');
      return;
    }
    
    if (!startTime.value) {
      validation.value.timeError = t('errors.startTimeRequired');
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

// Hobby management functions
const addHobby = () => {
  if (
    selectedHobby.value &&
    !activityHobbies.value.includes(selectedHobby.value)
  ) {
    activityHobbies.value.push(selectedHobby.value);
    selectedHobby.value = '';
  }
};

const removeHobby = (hobby) => {
  activityHobbies.value = activityHobbies.value.filter((h) => h !== hobby);
};

// Fetch form data for hobbies
const fetchFormData = async () => {
  try {
    const response = await axiosInstance.get(
      apiMethod('qualitative_interview.get_qualitative_interview_form_data')
    );

    if (response.data?.message) {
      formData.value = response.data.message;
    }
  } catch (err) {
    console.error('Error fetching form data:', err);
    toast.error('Failed to load hobbies data');
  }
};

// Additional helper functions from UseBlueprintModal
const minDate = computed(() => {
  const today = new Date();
  return today.toISOString().split('T')[0];
});

// Map app locales to appropriate BCP-47 tags to influence native pickers
const inputLang = computed(() => {
  const l = (locale?.value || 'es').toLowerCase();
  if (l.startsWith('es')) return 'es-ES';
  if (l.startsWith('ca')) return 'ca-ES';
  if (l === 'en' || l.startsWith('en')) return 'en-GB'; // prefer 24h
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
    toast.error(t('errors.communityAgentsLoadFailed') || 'Error loading community agents');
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
    toast.error(t('errors.beneficiariesLoadFailed') || 'Error loading beneficiaries');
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

// Municipality functions for Walk activities
const getMunicipalities = async () => {
  try {
    loading.value = true;
    const response = await municipalityService.getMunicipalities();
    
    if (!response.error) {
      municipalities.value = response.data;
    } else {
      console.error('Error fetching municipalities:', response.error);
      toast.error('Failed to load municipalities');
    }
  } catch (error) {
    console.error('Error fetching municipalities:', error);
    toast.error('Failed to load municipalities');
  } finally {
    loading.value = false;
  }
};

const selectMunicipality = (municipality) => {
  selectedMunicipality.value = municipality.name;
  municipalitySearchQuery.value = municipality.municipi_nom;
  showMunicipalityDropdown.value = false;
  validation.value.municipalityError = '';
};

const clearMunicipalitySelection = () => {
  selectedMunicipality.value = '';
  municipalitySearchQuery.value = '';
  showMunicipalityDropdown.value = false;
};

const onMunicipalityInputFocus = () => {
  showMunicipalityDropdown.value = true;
};

const onMunicipalityInputBlur = () => {
  // Delay hiding to allow selection
  setTimeout(() => {
    showMunicipalityDropdown.value = false;
  }, 200);
};

const createActivityFromBlueprint = async () => {
  // Check if capacity is valid when limited places is checked
  if (isLimitedPlaces.value && (!capacity.value || capacity.value <= 0)) {
    validation.value.capacityError = t('errors.capacityRequired');
    return;
  }
  
  // Prepare the combined datetime
  const formattedDateTime = `${startDate.value} ${startTime.value}:00`;
  
  try {
    submitting.value = true;
    
    // Prepare request payload
    const payload = {
      blueprint_id: selectedBlueprint.value.name,
      start_datetime: formattedDateTime,
      is_limited_places: isLimitedPlaces.value,
      num_places: isLimitedPlaces.value ? capacity.value : null,
      title: activityTitle.value,
      description: activityDescription.value,
      hobbies: activityHobbies.value
    };

    // Only include beneficiaries if recommending is allowed
    if (can('action.recommendActivity')) {
      payload.beneficiaries = selectedBeneficiaries.value;
    } else {
      payload.beneficiaries = [];
    }
    
    // Add community agent only for non-Walk activities
    if (!isWalkActivity.value && selectedAgentId.value) {
      payload.community_agent = selectedAgentId.value;
    } else if (isWalkActivity.value) {
      // For Walk activities, we don't have a community agent, so send null
      payload.community_agent = null;
    }
    
    // Add Walk-specific fields if it's a Walk activity
    if (isWalkActivity.value) {
      payload.starting_point = startingPoint.value;
      payload.destination_point = destinationPoint.value;
      payload.municipality = selectedMunicipality.value;
      
      // Ensure municipality is selected for Walk activities
      if (!selectedMunicipality.value) {
        console.error('Municipality is required for Walk activities but not selected');
        validation.value.municipalityError = t('errors.municipalityRequired');
        return;
      }
    }
    
    // Add duration in minutes
    payload.duration_minutes = Number(durationMinutes.value);

    // Add Cinema-specific fields if it's a Cinema activity
    if (isCinemaActivity.value) {
      payload.movie_or_play = movieOrPlay.value;
      // Add cost if it's a paid activity
      if (isPaidActivity.value && activityCost.value) {
        // Convert comma to dot for backend processing
        const costValue = activityCost.value.trim().replace(',', '.');
        payload.cost = parseFloat(costValue);
      }
    }
    
    const response = await axiosInstance.post(
      apiMethod('activity_blueprints.create_activity_from_blueprint'), 
      payload
    );
  
    if (response.data && response.data.message) {
      toast.success(t('messages.activityCreatedSuccess'));
      
      // Dispatch event to trigger chat button glow
      window.dispatchEvent(new CustomEvent('activity_created'));
      
      closeCreateWizard();
      fetchActivities();
    }
  } catch (error) {
    console.error('Error creating activity from blueprint:', error);
    toast.error(error.response?.data?.message || t('errors.activityCreationFailed'));
  } finally {
    submitting.value = false;
  }
};

// Ensure the document body allows scrolling and reset scroll position
onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingActivities.value = false;
  }, 10000); // 10 second timeout

  try {
    // Fetch activities
    await fetchActivities();
    
    // Reset scroll position
    resetScrollPosition();
    
    // Make sure scrolling is enabled
    enableScrolling();
  } catch (error) {
    console.error('Error loading activities:', error);
  } finally {
    // Clear the timeout and ensure loading state is false
    clearTimeout(timeoutId);
    isLoadingActivities.value = false;
  }
});

// Also handle activation (when component is cached and reused)
onActivated(() => {
  // Reset scroll position when component is reactivated
  resetScrollPosition();
  
  // Make sure scrolling is enabled
  enableScrolling();
});

// Helper function to reset scroll position
const resetScrollPosition = () => {
  nextTick(() => {
    const scrollContainer = document.querySelector('.activities-list');
    if (scrollContainer) {
      scrollContainer.scrollTop = 0;
    }
  });
};

// Helper function to ensure scrolling is enabled
const enableScrolling = () => {
  document.body.style.overflow = '';
  document.body.style.height = '';
  document.documentElement.style.overflow = '';
  document.documentElement.style.height = '';
};

// Watch for route changes to reset scroll position
watch(() => route.path, (newPath, oldPath) => {
  if (newPath === '/activities') {
    resetWizard();
    
    // Set loading state when navigating to activities
    isLoadingActivities.value = true;
    fetchActivities();
    
    // Reset scroll position
    resetScrollPosition();
    
    // Make sure scrolling is enabled
    enableScrolling();
  }
});
</script>

<template>
  <div class="activities-page">
    <!-- Main Content -->
    <div class="activities-container">
      <!-- Search Field -->
      <div class="search-container">
        <div class="relative">
          <input
            type="text"
            v-model="searchQuery"
            :placeholder="t('filters.searchboxActivities') || 'Search activities...'"
            class="w-full bg-card-background text-primary rounded-lg px-4 py-3 pl-10 focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <MagnifyingGlassIcon class="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-secondary" />
        </div>
      </div>

      <!-- Activities List -->
      <div class="activities-list">
        <!-- Skeleton Loading for Activities -->
        <template v-if="isLoadingActivities">
          <ActivityCard 
            v-for="index in 6" 
            :key="`activity-skeleton-${index}`"
            :is-loading="true"
          />
        </template>

        <!-- Error State -->
        <div v-else-if="errorActivities" class="text-red-500">
          {{ errorActivities }}
        </div>

        <!-- Empty State -->
        <div
          v-else-if="filteredActivities.length === 0"
          class="text-center text-secondary"
        >
          <p>{{ t('info.noActivitiesAvailable') }}</p>
        </div>

        <!-- Actual Activities -->
        <div v-else>
          <ActivityCard
            v-for="activity in filteredActivities"
            :key="activity.id"
            :activity="activity"
            @refresh="fetchActivities"
          />
        </div>
      </div>
    </div>

    <!-- Create Activity Wizard Dialog - Integrated with Blueprint Selection -->
    <div
      v-if="showCreateWizard"
      class="fixed inset-0 bg-black/70 flex items-center justify-center z-50"
    >
      <div class="bg-card-background rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" :style="{ paddingBottom: 'calc(16px + var(--navbar-safe-height))' }">
        <div class="flex justify-between mb-2 border-b border-gray-200/20 pb-4">
          <div class="flex items-start gap-3">
            <div class="bg-blue-600 p-2 rounded-full shadow-md text-white">
              <DocumentIcon class="w-5 h-5" />
            </div>
            <div class="flex flex-col">
              <h3 class="text-xl font-bold text-primary leading-tight">
                {{ t('screens.createActivity') }}
              </h3>
              <!-- Blueprint title as compact subtitle under title -->
              <div v-if="selectedBlueprint && currentStep > 1" class="text-secondary -mt-0.5">
                <span class="text-sm">{{ selectedBlueprint.title }}</span>
              </div>
            </div>
          </div>
          <button @click="closeCreateWizard" class="self-start bg-gray-200/10 hover:bg-gray-200/20 rounded-full p-2 text-secondary transition-colors">
            <XMarkIcon class="w-6 h-6" />
          </button>
        </div>

        <!-- Steps indicator -->
        <div class="relative flex items-center justify-between w-full mb-4 px-2">
          <!-- Step connecting lines -->
          <div class="absolute h-0.5 bg-gray-200 dark:bg-gray-700 left-0 right-0 top-1/2 transform -translate-y-1/2 z-0"></div>
          <div 
            class="absolute h-0.5 bg-green-500 left-0 top-1/2 transform -translate-y-1/2 z-0 transition-all duration-700 ease-in-out"
            :style="`width: ${(currentStep - 1) / (totalSteps - 1) * 100}%`"
          ></div>
          
          <!-- Step circles -->
          <div 
            v-for="step in totalSteps" 
            :key="step" 
            class="z-10 flex flex-col items-center"
          >
            <div 
              class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-500 shadow-md"
              :class="[
                step === currentStep 
                  ? 'bg-accent text-white animate-pulse-subtle ring-4 ring-accent/30 scale-110' 
                  : (step < currentStep ? 'bg-green-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300')
              ]"
            >
              <span v-if="step < currentStep">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                </svg>
              </span>
              <span v-else>{{ step }}</span>
            </div>
            <div class="text-xs font-medium mt-2 text-primary">
              <span v-if="step === 1">{{ t('fields.blueprint') }}</span>
              <span v-else-if="step === 2">{{ t('info.what') }}</span>
              <span v-else-if="step === 3">{{ t('info.where') }}</span>
              <span v-else-if="step === 4">{{ t('info.when') }}</span>
              <span v-else-if="step === 5">{{ t('info.who') }}</span>
            </div>
          </div>
        </div>

        <!-- Step 1: Blueprint Selection -->
        <div v-if="currentStep === 1" class="transition-all duration-300">
          <div class="rounded-lg px-3 py-3 mb-4 text-center">
            <p class="text-secondary text-sm">
              {{ t('info.blueprintExplanation') || 'Pick a blueprint, set a date and place, invite people, and you\'re all set to create your activity!' }}
            </p>
          </div>
          
          <div v-if="loadingBlueprints" class="text-center text-secondary py-8">
            <div class="spinner"></div>
            <p>{{ t('info.loadingBlueprints') }}</p>
          </div>

          <div v-else-if="errorBlueprints" class="text-center text-red-500 py-8">
            {{ errorBlueprints }}
          </div>

          <div v-else-if="blueprints.length === 0" class="text-center text-secondary py-8">
            <p>{{ t('info.noBlueprintsAvailable') }}</p>
          </div>

          <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <!-- Blueprint cards -->
            <div
              v-for="blueprint in blueprints"
              :key="blueprint.name"
              class="bg-card-background rounded-lg overflow-hidden shadow-sm border border-gray-200/20 hover:border-accent/30 hover:shadow-md transition-all cursor-pointer relative flex flex-col h-64"
              @click="selectBlueprint(blueprint)"
            >
              <!-- Background image with overlay for readability -->
              <div class="absolute inset-0 z-0">
                <AuthenticatedImage 
                  v-if="blueprint.frappe_image_url" 
                  :image-url="blueprint.frappe_image_url" 
                  :alt="blueprint.title" 
                  class="w-full h-full object-cover opacity-20"
                  container-class="w-full h-full"
                />
                <div class="absolute inset-0 bg-gradient-to-b from-card-background/90 to-card-background/90"></div>
              </div>
              
              <!-- Content (positioned on top of the image) -->
              <div class="p-4 relative z-10 flex flex-col flex-grow">
                <!-- Blueprint type pill -->
                <div class="mb-2">
                  <span
                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                  >
                    {{ blueprint.blueprint_type?.blueprint_type_description }}
                  </span>
                </div>
                
                <h3 class="text-lg font-semibold text-primary mb-2">{{ blueprint.title }}</h3>
                
                <p class="text-sm text-secondary line-clamp-3 mb-2 flex-grow">
                  {{ blueprint.description }}
                </p>
                
                <!-- Visual cue for selection -->
                <div class="text-xs text-accent flex items-center mt-auto">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                  </svg>
                  {{ t('buttons.select') }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 2: Title, Description and Interests -->
        <div v-if="currentStep === 2" class="pt-2 transition-all duration-300">
          <p class="text-secondary text-sm mb-6">{{ t('fields.titleAndDescription') || 'Enter a title and description for your activity' }}, {{ t('info.andSelectInterests') || 'and select the interests that apply' }}</p>

          <div class="space-y-4">
            <div class="space-y-2">
              <label for="activity-title" class="block text-sm font-medium text-primary">
                {{ t('fields.title') || 'Title' }} <span class="text-red-500">*</span>
              </label>
              <input
                id="activity-title"
                type="text"
                v-model="activityTitle"
                :placeholder="t('placeholders.activityTitle') || 'Enter activity title'"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                :class="{ 'ring-1 ring-red-500': validation.titleError }"
                required
              />
              <p v-if="validation.titleError" class="text-xs text-red-500">
                {{ validation.titleError }}
              </p>
            </div>

            <div class="space-y-2">
              <label for="activity-description" class="block text-sm font-medium text-primary">
                {{ t('fields.description') || 'Description' }}
              </label>
              <textarea
                id="activity-description"
                v-model="activityDescription"
                :placeholder="t('placeholders.activityDescription') || 'Enter activity description (optional)'"
                rows="2"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent resize-none"
              ></textarea>
            </div>

            <!-- Cinema-specific fields -->
            <div v-if="isCinemaActivity" class="space-y-4">
              <!-- Movie or Play field -->
              <div class="space-y-2">
                <label for="movie-or-play" class="block text-sm font-medium text-primary">
                  {{ t('info.movieOrPlay') }} <span class="text-red-500">*</span>
                </label>
                <input
                  id="movie-or-play"
                  type="text"
                  v-model="movieOrPlay"
                  :placeholder="t('placeholders.movieOrPlay')"
                  class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                  :class="{ 'ring-1 ring-red-500': validation.movieOrPlayError }"
                  required
                />
                <p v-if="validation.movieOrPlayError" class="text-xs text-red-500">
                  {{ validation.movieOrPlayError }}
                </p>
              </div>

              <!-- Paid Activity Checkbox -->
              <div class="flex items-center p-3 rounded-lg bg-accent/5">
                <input
                  type="checkbox"
                  id="paidActivity"
                  v-model="isPaidActivity"
                  class="w-5 h-5 text-accent rounded focus:ring-accent"
                />
                <label for="paidActivity" class="ml-2 font-medium text-primary">
                  {{ t('info.paidActivity') }}
                </label>
              </div>

              <!-- Cost field (shown only if paid activity is checked) -->
              <div v-if="isPaidActivity" class="space-y-2">
                <label for="activity-cost" class="block text-sm font-medium text-primary">
                  {{ t('info.activityCost') }} (€) <span class="text-red-500">*</span>
                </label>
                <input
                  id="activity-cost"
                  type="text"
                  v-model="activityCost"
                  :placeholder="t('placeholders.activityCost')"
                  pattern="^\d+(,\d{1,2})?$"
                  class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                  :class="{ 'ring-1 ring-red-500': validation.costError }"
                  required
                />
                <p v-if="validation.costError" class="text-xs text-red-500">
                  {{ validation.costError }}
                </p>
                <p class="text-xs text-secondary">
                  {{ t('info.costFormatHelp') }}
                </p>
              </div>
            </div>

            <!-- Hobbies/Interests Selection -->
            <div class="space-y-2">
              <label for="activity-hobbies" class="block text-sm font-medium text-primary">
                {{ t('fields.interests') || 'Interests' }} <span class="text-red-500">*</span>
              </label>
              <select
                id="activity-hobbies"
                v-model="selectedHobby"
                @change="addHobby"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                :class="{ 'ring-1 ring-red-500': validation.hobbiesError }"
              >
                <option value="">{{ t('dialogs.selectInterest') || 'Select an interest' }}</option>
                <option
                  v-for="hobby in formData?.hobbies"
                  :key="hobby.hobby_name"
                  :value="hobby.hobby_name"
                >
                  {{ hobby.hobby_display_name }}
                </option>
              </select>
              <p v-if="validation.hobbiesError" class="text-xs text-red-500">
                {{ validation.hobbiesError }}
              </p>

              <!-- Selected Hobbies Badges -->
              <div
                v-if="activityHobbies.length > 0"
                class="flex flex-wrap gap-2 mt-3"
              >
                <span
                  v-for="hobbyName in activityHobbies"
                  @click="removeHobby(hobbyName)"
                  :key="hobbyName"
                  class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-accent/10 text-accent border border-accent/20 cursor-pointer hover:bg-accent/20 transition-colors"
                >
                  {{
                    formData?.hobbies.find((h) => h.hobby_name === hobbyName)
                      ?.hobby_display_name || hobbyName
                  }}
                  <XMarkIcon class="w-4 h-4 ml-1" />
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 3: Location Selection -->
        <div v-if="currentStep === 3" class="pt-2 transition-all duration-300">
          <p class="text-secondary text-sm mb-6">{{ t('dialogs.selectLocation') || 'Where will this activity take place?' }}</p>
          
          <div class="space-y-4">
            <!-- Community Agent Selection (only for non-Walk activities) -->
            <div v-if="!isWalkActivity" class="space-y-2">
              <label for="location-select" class="block text-sm font-medium text-primary">
                {{ t('fields.communityAgent') }} <span class="text-red-500">*</span>
              </label>
              <select
                id="location-select"
                v-model="selectedAgentId"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                :class="{ 'ring-1 ring-red-500': validation.locationError }"
                required
              >
                <option value="">{{ t('dialogs.selectLocation') }}</option>
                <option v-for="agent in communityAgents" :key="agent.id" :value="agent.id">
                  {{ agent.name }} {{ agent.municipality ? `- ${agent.municipality}` : '' }}
                </option>
              </select>
              <p v-if="validation.locationError" class="text-xs text-red-500">
                {{ validation.locationError }}
              </p>
            </div>

            <!-- Walk-specific fields -->
            <div v-if="isWalkActivity" class="space-y-4">
              <!-- Municipality Selection -->
              <div class="space-y-2">
                <label for="municipality-select" class="block text-sm font-medium text-primary">
                  {{ t('fields.municipality') }} <span class="text-red-500">*</span>
                </label>
                <div class="relative">
                  <input
                    id="municipality-select"
                    type="text"
                    v-model="municipalitySearchQuery"
                    @focus="onMunicipalityInputFocus"
                    @blur="onMunicipalityInputBlur"
                    :placeholder="t('dialogs.selectMunicipality')"
                    class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                    :class="{ 'ring-1 ring-red-500': validation.municipalityError }"
                    autocomplete="off"
                  />
                  <button
                    v-if="selectedMunicipality"
                    type="button"
                    @click="clearMunicipalitySelection"
                    class="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-primary"
                  >
                    <XMarkIcon class="w-5 h-5" />
                  </button>
                  
                  <!-- Municipality Dropdown -->
                  <div
                    v-if="showMunicipalityDropdown && filteredMunicipalities.length > 0"
                    class="absolute z-10 w-full mt-1 bg-app-background border border-divider rounded-lg shadow-lg max-h-60 overflow-y-auto"
                  >
                    <div
                      v-for="municipality in filteredMunicipalities.slice(0, 10)"
                      :key="municipality.name"
                      @click="selectMunicipality(municipality)"
                      class="px-4 py-2 hover:bg-accent/10 cursor-pointer text-primary"
                    >
                      {{ municipality.municipi_nom }}
                    </div>
                  </div>
                </div>
                <p v-if="validation.municipalityError" class="text-xs text-red-500">
                  {{ validation.municipalityError }}
                </p>
              </div>

              <!-- Starting Point -->
              <div class="space-y-2">
                <label for="starting-point" class="block text-sm font-medium text-primary">
                  {{ t('info.hikeStartingPoint') }} <span class="text-red-500">*</span>
                </label>
                <input
                  id="starting-point"
                  type="text"
                  v-model="startingPoint"
                  :placeholder="t('placeholders.hikeStartingPoint')"
                  class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                  :class="{ 'ring-1 ring-red-500': validation.startingPointError }"
                  required
                />
                <p v-if="validation.startingPointError" class="text-xs text-red-500">
                  {{ validation.startingPointError }}
                </p>
              </div>

              <!-- Destination Point -->
              <div class="space-y-2">
                <label for="destination-point" class="block text-sm font-medium text-primary">
                  {{ t('info.hikeDestinationPoint') }} <span class="text-red-500">*</span>
                </label>
                <input
                  id="destination-point"
                  type="text"
                  v-model="destinationPoint"
                  :placeholder="t('placeholders.hikeDestinationPoint')"
                  class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                  :class="{ 'ring-1 ring-red-500': validation.destinationPointError }"
                  required
                />
                <p v-if="validation.destinationPointError" class="text-xs text-red-500">
                  {{ validation.destinationPointError }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 4: Date and Time Selection -->
        <div v-if="currentStep === 4" class="pt-2 transition-all duration-300">
          <p class="text-secondary text-sm mb-6">{{ t('fields.startDateTime') || 'When will this activity take place?' }}</p>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="space-y-2">
              <label for="activity-date" class="block text-sm font-medium text-primary">
                {{ t('fields.date') }} <span class="text-red-500">*</span>
              </label>
              <DatePicker
                v-model="startDate"
                :placeholder="t('fields.date')"
                :min="minDate"
              />
              <p v-if="validation.dateError" class="text-xs text-red-500">
                {{ validation.dateError }}
              </p>
            </div>

            <div class="space-y-2">
              <label for="activity-time" class="block text-sm font-medium text-primary">
                {{ t('fields.time') }} <span class="text-red-500">*</span>
              </label>
              <TimePicker
                v-model="startTime"
                :placeholder="t('fields.time')"
              />
              <p v-if="validation.timeError" class="text-xs text-red-500">
                {{ validation.timeError }}
              </p>
            </div>

            <!-- Duration Slider -->
            <div class="space-y-2 md:col-span-2">
              <label for="activity-duration" class="block text-sm font-medium text-primary">
                {{ t('fields.duration') }}
              </label>
              <div class="flex items-center justify-between">
                <span class="text-secondary text-sm">{{ durationLabel }}</span>
              </div>
              <input
                id="activity-duration"
                type="range"
                v-model.number="durationMinutes"
                min="30"
                max="480"
                step="30"
                class="w-full"
              />
            </div>
          </div>
        </div>

        <!-- Step 5: Places and Beneficiaries -->
        <div v-if="currentStep === 5" class="pt-2 transition-all duration-300">
          <p class="text-secondary text-sm mb-6">{{ t('info.who') || 'Recommend it to' }}</p>

          <div class="mb-8 space-y-4">
            <div class="flex items-center p-3 rounded-lg bg-accent/5">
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
            
            <div v-if="isLimitedPlaces" class="space-y-2">
              <label for="capacity-input" class="block text-sm font-medium text-primary">
                {{ t('fields.capacity') }} <span class="text-red-500">*</span>
              </label>
              <input
                id="capacity-input"
                type="number"
                v-model="capacity"
                min="1"
                class="w-full bg-app-background text-primary rounded-lg px-4 py-3 focus:outline-none focus:ring-1 focus:ring-accent"
                :class="{ 'ring-1 ring-red-500': validation.capacityError }"
                required
              />
              <p v-if="validation.capacityError" class="text-xs text-red-500">
                {{ validation.capacityError }}
              </p>
            </div>
          </div>

          <!-- Beneficiaries section (hidden if recommending not allowed) -->
          <div v-if="can('action.recommendActivity')" class="space-y-3">
            <div class="flex justify-between items-center">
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
                  <UserAvatar 
                    :user-image="beneficiary.image_url" 
                    :fallback-name="beneficiary.nickname"
                    size="w-8 h-8"
                  />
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


        <!-- Wizard navigation buttons -->
        <div class="flex justify-between pt-4 border-t border-gray-200/20 mt-4">
          <!-- Back button (hidden on first step) -->
          <button
            v-if="currentStep > 1"
            type="button"
            @click="prevStep"
            class="flex items-center px-5 py-2.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-primary hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <ChevronLeftOutline class="w-5 h-5 mr-1.5" />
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
            v-if="currentStep < totalSteps && currentStep !== 1"
            @click="nextStep"
            class="flex items-center px-6 py-2.5 rounded-lg bg-accent text-white hover:bg-accent/90 transition-colors font-medium"
          >
            {{ t('buttons.next') || 'Next' }}
            <ChevronRightIcon class="w-5 h-5 ml-1.5" />
          </button>
          <button
            v-else-if="currentStep === totalSteps"
            type="button"
            @click="createActivityFromBlueprint"
            class="px-6 py-2.5 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors font-medium"
            :disabled="submitting"
          >
            <span v-if="submitting">{{ t('buttons.creating') || 'Creating' }}...</span>
            <span v-else>{{ t('buttons.create') || 'Create Activity' }}</span>
          </button>
          <div v-else></div>
        </div>
      </div>
    </div>
    
    <!-- Floating Action Button -->
    <button
      v-if="can('action.createActivity')"
      class="fixed right-4 w-14 h-14 bg-accent hover:bg-accent/90 rounded-full flex items-center justify-center shadow-lg transition-colors"
      :style="{ bottom: 'calc(var(--navbar-safe-height) + 16px)' }"
      @click="openCreateWizard"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-6 w-6 text-white"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M12 4v16m8-8H4"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.activities-page {
  height: 100vh;
  width: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: var(--app-background);
}

.activities-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.search-container {
  padding: 1rem 1rem 0.5rem 1rem;
  flex-shrink: 0;
  background-color: var(--app-background);
  z-index: 10;
}

.activities-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 1rem 5rem 1rem;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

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
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes pulse-subtle {
  0% { box-shadow: 0 0 0 0 rgba(0, 168, 132, 0.5); }
  70% { box-shadow: 0 0 0 10px rgba(0, 168, 132, 0); }
  100% { box-shadow: 0 0 0 0 rgba(0, 168, 132, 0); }
}

.animate-pulse-subtle {
  animation: pulse-subtle 2s infinite;
}


</style>
