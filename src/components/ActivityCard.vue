<script setup>
import { computed, ref } from 'vue';
import { format } from 'date-fns';
import {
  ChatBubbleLeftIcon,
  EyeIcon,
  PencilSquareIcon,
  TrashIcon,
  CalendarDaysIcon,
  MapPinIcon,
  UsersIcon,
  HandRaisedIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  XMarkIcon,
  UserGroupIcon,
} from '@heroicons/vue/24/outline';
import { PaperAirplaneIcon } from '@heroicons/vue/24/solid';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useToast } from 'vue-toastification';
import { activityService } from '../services/activityService';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';

const { t } = useI18n();

const props = defineProps({
  activity: {
    type: Object,
    required: false, // Make this optional to support skeleton loading
    default: () => ({}),
    validator: (value) => {
      return [
        'id',
        'title',
        'municipality',
        'startDate',
        'capacity',
        'limitedPlaces',
        'participants',
        'is_owner',
        'telegram_invite_url',
        'image_url'
      ].every((key) => key in value);
    },
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['refresh']);
const router = useRouter();
const toast = useToast();
const showDeleteConfirm = ref(false);

// Use authenticated image for activity image
const activityImageUrl = computed(() => props.activity.image_url);
const { imageUri: authenticatedActivityImageUri, isLoading: activityImageLoading, error: activityImageError } = useAuthenticatedImage(activityImageUrl);

const formattedDate = computed(() => {
  if (!props.activity.startDate) return 'Date not specified';
  return format(new Date(props.activity.startDate), 'dd/MM/yyyy');
});

const capacityText = computed(() => {
  const participantCount = props.activity.participants || 0;
  const isFull =
    props.activity.limitedPlaces && participantCount >= props.activity.capacity;
  const textColor = isFull ? 'text-red-500' : 'text-secondary';

  if (!props.activity.limitedPlaces) {
    return {
      text: `${participantCount} ${
        participantCount === 1
          ? t('values.participant')
          : t('values.participants')
      }`,
      color: textColor,
    };
  }

  return {
    text: `${participantCount}/${props.activity.capacity} ${
      participantCount === 1
        ? t('values.participant')
        : t('values.participants')
    }`,
    color: textColor,
  };
});

// Helper computed property to get community agent name
const communityAgentName = computed(() => {
  const agentName = props.activity.communityAgent || 
         props.activity.community_agent?.display_name || 
         props.activity.community_agent?.community_agent_display_name || 
         props.activity.community_agent_display_name || 
         '';
  return agentName;
});

// Helper computed property to get volunteer name 
const volunteerName = computed(() => {
  return props.activity.volunteer?.volunteer_nickname || '';
});

// Helper computed property to get target audience name
const targetAudienceName = computed(() => {
  return props.activity.target_audience?.target_audience_display_name || '';
});

const viewActivity = () => {
  router.push(`/activities/${props.activity.id}`);
};

const deleteActivity = () => {
  showDeleteConfirm.value = true;
};

const cancelDelete = () => {
  showDeleteConfirm.value = false;
};

const confirmDelete = async () => {
  try {
    const response = await activityService.deleteActivity(props.activity.id);
    
    if (response.error) {
      toast.error(response.error);
      return;
    }
    
    toast.success('Activity deleted successfully');
    // Emit an event to refresh the activities list
    emit('refresh');
  } catch (err) {
    console.error('Error deleting activity:', err);
    toast.error('Failed to delete activity');
  } finally {
    showDeleteConfirm.value = false;
  }
};

const openActivityChat = (event) => {
  event.stopPropagation();
  
  if (props.activity.raven_channel) {
    router.push(`/chat/${props.activity.raven_channel}`);
  } else {
    console.warn('No raven_channel found for activity:', props.activity.id);
  }
};
</script>

<template>
  <div 
    class="activity-card bg-card-background rounded-xl shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden mb-4 border border-gray-100/20 relative cursor-pointer"
    @click="!isLoading ? viewActivity() : null"
  >
    <!-- Skeleton Loading State -->
    <template v-if="isLoading">
      <!-- Card header with image skeleton -->
      <div class="relative">
        <div class="h-28 w-full">
          <div class="skeleton-loader w-full h-full"></div>
        </div>
      </div>
      
      <!-- Card content skeleton -->
      <div class="p-3">
        <!-- Activity title skeleton -->
        <div class="skeleton-loader h-6 w-3/4 rounded mb-3"></div>
        
        <!-- Activity details in a two-column grid layout -->
        <div class="grid grid-cols-2 gap-x-2 gap-y-1 mb-2">
          <!-- Date skeleton -->
          <div class="flex items-center gap-1.5">
            <div class="skeleton-loader w-6 h-6 rounded-lg"></div>
            <div class="skeleton-loader h-4 w-16 rounded"></div>
          </div>
          
          <!-- Location skeleton -->
          <div class="flex items-center gap-1.5">
            <div class="skeleton-loader w-6 h-6 rounded-lg"></div>
            <div class="skeleton-loader h-4 w-20 rounded"></div>
          </div>
          
          <!-- Participants skeleton -->
          <div class="flex items-center gap-1.5">
            <div class="skeleton-loader w-6 h-6 rounded-lg"></div>
            <div class="skeleton-loader h-4 w-12 rounded"></div>
          </div>

          <!-- Community agent skeleton -->
          <div class="flex items-center gap-1.5">
            <div class="skeleton-loader w-6 h-6 rounded-lg"></div>
            <div class="skeleton-loader h-4 w-14 rounded"></div>
          </div>
        </div>
      </div>
    </template>

    <!-- Normal Content -->
    <template v-else>
      <!-- Card header with image and title -->
      <div class="relative">
        <div class="h-28 w-full bg-gradient-to-r from-accent/30 to-primary/30 flex items-center justify-center overflow-hidden">
          <!-- Loading state for activity image -->
          <div v-if="activityImageLoading" class="flex items-center justify-center h-full w-full">
            <div class="text-white/50 text-sm">...</div>
          </div>
          <!-- Authenticated activity image -->
          <img 
            v-else-if="authenticatedActivityImageUri" 
            :src="authenticatedActivityImageUri" 
            :alt="activity.title" 
            class="w-full h-full object-cover"
          />
          <!-- Fallback icon -->
          <div v-else class="flex items-center justify-center h-full w-full">
            <CalendarDaysIcon class="w-10 h-10 text-white/50" />
          </div>
        </div>
        
        <!-- Delete button positioned at top right -->
        <button
          v-if="activity.is_owner"
          @click.stop="deleteActivity"
          class="absolute top-2 right-2 p-2.5 rounded-full bg-white/90 shadow-md text-red-600 hover:bg-red-50 transition-colors z-10"
        >
          <TrashIcon class="w-5 h-5" />
        </button>
        
        <!-- Raven chat button positioned below delete button -->
        <button
          v-if="activity.raven_channel"
          @click.stop="openActivityChat"
          class="absolute top-14 right-2 p-2.5 bg-white/90 rounded-full shadow-md text-blue-600 hover:bg-blue-50 transition-colors z-10"
          :title="t('nav.chat') || 'Chat'"
        >
          <ChatBubbleLeftIcon class="w-5 h-5" />
        </button>
        
        <!-- Telegram link positioned next to chat button -->
        <a
          v-if="activity.telegram_invite_url"
          :href="activity.telegram_invite_url"
          target="_blank"
          rel="noopener noreferrer"
          class="absolute top-14 right-12 p-2.5 bg-white/90 rounded-full shadow-md text-accent hover:bg-accent hover:text-white transition-all duration-300"
          @click.stop
        >
          <ChatBubbleLeftIcon class="w-5 h-5" />
        </a>
      </div>
      
      <!-- Card content -->
      <div class="p-3">
        <!-- Activity title -->
        <h3 class="text-lg font-semibold text-primary mb-1.5 line-clamp-2">{{ activity.title }}</h3>
        
        <!-- Activity details in a two-column grid layout -->
        <div class="grid grid-cols-2 gap-x-2 gap-y-1 mb-2">
          <div class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <CalendarDaysIcon class="w-3.5 h-3.5 text-accent" />
            </div>
            <span class="text-secondary truncate">{{ formattedDate }}</span>
          </div>
          
          <div class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <MapPinIcon class="w-3.5 h-3.5 text-accent" />
            </div>
            <span class="text-secondary truncate">{{ activity.municipality }}</span>
          </div>
          
          <div class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <UsersIcon class="w-3.5 h-3.5" :class="capacityText.color === 'text-red-500' ? 'text-red-500' : 'text-accent'" />
            </div>
            <span :class="[capacityText.color, 'truncate']">{{ capacityText.text }}</span>
          </div>

          <div v-if="communityAgentName" class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <UserGroupIcon class="w-3.5 h-3.5 text-accent" />
            </div>
            <span class="text-secondary truncate">{{ communityAgentName }}</span>
          </div>
          
          <div v-if="volunteerName" class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <HandRaisedIcon class="w-3.5 h-3.5 text-accent" />
            </div>
            <span class="text-secondary truncate">{{ volunteerName }}</span>
          </div>
          
          <div v-if="targetAudienceName" class="flex items-center gap-1.5 text-sm">
            <div class="bg-accent/10 p-1 rounded-lg">
              <UsersIcon class="w-3.5 h-3.5 text-accent" />
            </div>
            <span class="text-secondary truncate">{{ t('fields.for') }} {{ targetAudienceName }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
  
  <!-- Delete Confirmation Dialog -->
  <div v-if="showDeleteConfirm" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
    <div class="bg-card-background rounded-lg p-4 w-11/12 max-w-md">
      <h3 class="text-lg font-semibold text-primary mb-2">{{ t('dialogs.confirmDelete') || 'Confirm Delete' }}</h3>
      <p class="text-secondary mb-4">{{ t('dialogs.confirmDeleteMessage') || 'Are you sure you want to delete this activity? This action cannot be undone.' }}</p>
      
      <div class="flex justify-end gap-2">
        <button 
          @click="cancelDelete" 
          class="px-4 py-2 text-secondary hover:bg-gray-100 rounded-lg transition-colors"
        >
          {{ t('buttons.cancel') || 'Cancel' }}
        </button>
        <button 
          @click="confirmDelete" 
          class="px-4 py-2 bg-red-500 text-white hover:bg-red-600 rounded-lg transition-colors"
        >
          {{ t('buttons.confirm') || 'Delete' }}
        </button>
      </div>
    </div>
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

/* Add custom text size for extra small text */
.text-2xs {
  font-size: 0.65rem;
  line-height: 0.875rem;
}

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