<script setup>
import { computed, ref } from 'vue';
import {
  EyeIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  MapPinIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  SparklesIcon,
  DocumentIcon
} from '@heroicons/vue/24/outline';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import UseBlueprintModal from './UseBlueprintModal.vue';
import { activityService } from '../services/activityService';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';

const { t } = useI18n();

const props = defineProps({
  blueprint: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(['activity-created']);

const router = useRouter();
const showAllHobbies = ref(false);
const isExpanded = ref(false);
const showUseBlueprintModal = ref(false);

// Use authenticated image for blueprint image
const blueprintImageUrl = computed(() => props.blueprint.frappe_image_url);
const { imageUri: authenticatedBlueprintImageUri, isLoading: blueprintImageLoading, error: blueprintImageError } = useAuthenticatedImage(blueprintImageUrl);

const HOBBIES_TO_SHOW = 4;

const visibleHobbies = computed(() => {
  if (!props.blueprint.hobbies) return [];
  return showAllHobbies.value 
    ? props.blueprint.hobbies 
    : props.blueprint.hobbies.slice(0, HOBBIES_TO_SHOW);
});

const hasMoreHobbies = computed(() => {
  return props.blueprint.hobbies && props.blueprint.hobbies.length > HOBBIES_TO_SHOW;
});

const isWalkType = computed(() => {
  return props.blueprint.blueprint_type?.blueprint_type_name === 'Walk';
});

const targetAudienceText = computed(() => {
  const audience = props.blueprint.target_audience;
  if (!audience) return '';
  // Support all possible field names that might be returned by the API
  return audience.target_audience_description || audience.target_audience_text || audience.target_audience_t || '';
});

const formattedDuration = computed(() => {
  const seconds = props.blueprint.approx_duration || 0;
  if (seconds === 0) return '';
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours === 0) {
    return `${minutes} ${t('activities.cardDetails.minutes')}`;
  } else if (minutes === 0) {
    return `${hours} ${hours === 1 ? t('activities.cardDetails.hour') : t('activities.cardDetails.hours')}`;
  } else {
    // Format as decimal hours if minutes is a multiple of 15
    if (minutes % 15 === 0) {
      const decimalHours = hours + (minutes / 60);
      return `${decimalHours.toFixed(1)}h`;
    } else {
      // Otherwise show hours and minutes separately
      return `${hours}h ${minutes}${t('activities.cardDetails.minutes')}`;
    }
  }
});

const toggleDetails = () => {
  isExpanded.value = !isExpanded.value;
};

const openUseBlueprintModal = () => {
  showUseBlueprintModal.value = true;
};

const closeUseBlueprintModal = () => {
  showUseBlueprintModal.value = false;
};

const truncatedDescription = computed(() => {
  const desc = props.blueprint.description || '';
  if (desc.length <= 80) return desc;
  return desc.substring(0, 80) + '...';
});

const handleActivityCreated = async (activityData) => {
  showUseBlueprintModal.value = false;
  
  // Pass the activity data to the parent component
  emit('activity-created', activityData);
  
  // Refresh the activities list after creating a new activity
  try {
    await activityService.getActivities();
  } catch (error) {
    console.error('Error refreshing activities after creation:', error);
  }
};
</script>

<template>
  <div class="activity-card bg-card-background rounded-xl shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden mb-6 border border-gray-100/20">
    <!-- Card header with image and title -->
    <div class="relative">
      <div class="h-32 w-full bg-gradient-to-r from-accent/30 to-primary/30 flex items-center justify-center overflow-hidden">
        <!-- Loading state for blueprint image -->
        <div v-if="blueprintImageLoading" class="flex items-center justify-center h-full w-full">
          <div class="text-white/50 text-sm">...</div>
        </div>
        <!-- Authenticated blueprint image -->
        <img 
          v-else-if="authenticatedBlueprintImageUri" 
          :src="authenticatedBlueprintImageUri" 
          :alt="blueprint.title" 
          class="w-full h-full object-cover"
        />
        <!-- Fallback icon -->
        <div v-else class="flex items-center justify-center h-full w-full">
          <SparklesIcon class="w-12 h-12 text-white/50" />
        </div>
      </div>
      
      <!-- Blueprint icon overlay -->
      <div class="absolute top-3 right-3 bg-blue-600 p-2 rounded-full shadow-lg text-white blueprint-icon">
        <DocumentIcon class="w-5 h-5" />
      </div>
    </div>
    
    <!-- Card content -->
    <div class="p-4">
      <div class="flex-1">
        <div class="flex items-center justify-between mb-2">
          <h3 class="text-lg font-semibold text-primary">{{ blueprint.title }}</h3>
        </div>
        
        <!-- Blueprint type pill -->
        <div class="mb-2">
          <span
            class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
          >
            {{ blueprint.blueprint_type?.blueprint_type_description }}
          </span>
        </div>
        
        <!-- Duration (always visible) -->
        <div v-if="blueprint.approx_duration" class="flex items-center gap-3 text-sm text-secondary mb-3">
          <div class="bg-accent/10 p-1.5 rounded-lg">
            <ClockIcon class="w-4 h-4 text-accent" />
          </div>
          <span>{{ formattedDuration }}</span>
        </div>
        
        <!-- Description (Collapsed view) -->
        <p v-if="!isExpanded" class="text-sm text-secondary mb-3 line-clamp-2">
          {{ truncatedDescription }}
        </p>
        
        <!-- Show places for Walk type (Collapsed view) -->
        <div v-if="!isExpanded && isWalkType" class="space-y-1 mb-3">
          <div v-if="blueprint.place" class="flex items-center gap-3 text-sm text-secondary">
            <div class="bg-accent/10 p-1.5 rounded-lg">
              <MapPinIcon class="w-4 h-4 text-accent" />
            </div>
            <span>{{ t('activities.cardDetails.startingPoint') }}: {{ blueprint.place }}</span>
          </div>
          <div v-if="blueprint.destination_place" class="flex items-center gap-3 text-sm text-secondary mt-2">
            <div class="bg-accent/10 p-1.5 rounded-lg">
              <MapPinIcon class="w-4 h-4 text-accent" />
            </div>
            <span>{{ t('activities.cardDetails.destination') }}: {{ blueprint.destination_place }}</span>
          </div>
        </div>
        
        <!-- Expanded details -->
        <div v-if="isExpanded" class="expanded-details mb-4">
          <!-- Full description -->
          <div class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.description') }}</h4>
            <p class="text-sm text-secondary">{{ blueprint.description }}</p>
          </div>
          
          <!-- Target audience -->
          <div v-if="targetAudienceText" class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.targetAudience') }}</h4>
            <p class="text-sm text-secondary">{{ targetAudienceText }}</p>
          </div>
          
          <!-- Location details for Walk type -->
          <div v-if="isWalkType" class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.locationDetails') }}</h4>
            <div class="space-y-2">
              <div v-if="blueprint.place" class="flex items-center gap-3 text-sm text-secondary">
                <div class="bg-accent/10 p-1.5 rounded-lg">
                  <MapPinIcon class="w-4 h-4 text-accent" />
                </div>
                <span>{{ t('activities.cardDetails.startingPoint') }}: {{ blueprint.place }}</span>
              </div>
              <div v-if="blueprint.address" class="flex items-start gap-2 text-sm text-secondary ml-8">
                <span>{{ blueprint.address }}</span>
              </div>
              <div v-if="blueprint.destination_place" class="flex items-center gap-3 text-sm text-secondary mt-2">
                <div class="bg-accent/10 p-1.5 rounded-lg">
                  <MapPinIcon class="w-4 h-4 text-accent" />
                </div>
                <span>{{ t('activities.cardDetails.destination') }}: {{ blueprint.destination_place }}</span>
              </div>
              <div v-if="blueprint.destination_address" class="flex items-start gap-2 text-sm text-secondary ml-8">
                <span>{{ blueprint.destination_address }}</span>
              </div>
            </div>
          </div>
          
          <!-- Materials required -->
          <div v-if="blueprint.requires_material" class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.requiredMaterials') }}</h4>
            <div class="flex items-start gap-3 text-sm text-secondary">
              <div class="bg-accent/10 p-1.5 rounded-lg mt-0.5">
                <ClipboardDocumentCheckIcon class="w-4 h-4 text-accent" />
              </div>
              <span>{{ blueprint.required_materials }}</span>
            </div>
          </div>
          
          <!-- Inscription info -->
          <div v-if="blueprint.inscription" class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.inscriptionRequired') }}</h4>
            <div v-if="blueprint.inscription_url" class="flex items-center gap-2 text-sm text-accent">
              <a :href="blueprint.inscription_url" target="_blank" class="underline">{{ t('activities.cardDetails.registrationLink') }}</a>
            </div>
          </div>
          
          <!-- Price info -->
          <div class="mb-3">
            <h4 class="text-sm font-medium text-primary mb-1">{{ t('activities.cardDetails.cost') }}</h4>
            <div class="flex items-center gap-3 text-sm text-secondary">
              <div class="bg-accent/10 p-1.5 rounded-lg">
                <CurrencyDollarIcon class="w-4 h-4 text-accent" />
              </div>
              <span>{{ blueprint.is_free ? t('activities.cardDetails.freeActivity') : t('activities.cardDetails.paidActivity') }}</span>
            </div>
          </div>
        </div>
        
        <!-- Hobbies/Interests -->
        <div v-if="blueprint.hobbies?.length" class="mt-2">
          <div class="flex flex-wrap gap-2">
            <span
              v-for="hobby in visibleHobbies"
              :key="hobby"
              class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/5 text-primary border border-primary/10"
            >
              {{ hobby }}
            </span>
          </div>
          <button
            v-if="hasMoreHobbies"
            @click.stop="showAllHobbies = !showAllHobbies"
            class="mt-2 text-xs text-accent flex items-center gap-1 hover:underline"
          >
            <span>{{ showAllHobbies ? t('buttons.showLess') : `+${blueprint.hobbies.length - HOBBIES_TO_SHOW} ${t('buttons.more')}` }}</span>
            <component :is="showAllHobbies ? ChevronUpIcon : ChevronDownIcon" class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>

    <div class="flex gap-3 px-4 pb-4">
      <button
        @click="toggleDetails"
        class="flex items-center justify-center gap-2 px-4 py-2 bg-primary/5 text-primary rounded-lg text-sm font-medium hover:bg-primary/10 transition-colors"
      >
        <component :is="isExpanded ? ChevronUpIcon : EyeIcon" class="w-4 h-4" />
        {{ isExpanded ? t('buttons.showLess') : t('buttons.view') }}
      </button>

      <button
        @click="openUseBlueprintModal"
        class="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
      >
        <SparklesIcon class="w-4 h-4" />
        {{ t('buttons.use') || 'Use blueprint' }}
      </button>
    </div>
    
    <!-- Use Blueprint Modal - Now positioned to be full screen -->
    <Teleport to="body">
      <UseBlueprintModal
        v-if="showUseBlueprintModal"
        :is-open="showUseBlueprintModal"
        :blueprint="blueprint"
        @close="closeUseBlueprintModal"
        @activity-created="handleActivityCreated"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.activity-card {
  backdrop-filter: blur(8px);
  transition: all 0.3s ease;
}

.activity-card:hover {
  transform: translateY(-2px);
}

.blueprint-icon {
  border: 2px solid white;
  animation: pulse 2s infinite ease-in-out;
}

@keyframes pulse {
  0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.6); }
  70% { transform: scale(1.05); box-shadow: 0 0 0 6px rgba(37, 99, 235, 0); }
  100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
}

.expanded-details {
  border-top: 1px solid var(--divider-color, #e5e7eb);
  padding-top: 1rem;
  margin-top: 0.5rem;
}
</style> 