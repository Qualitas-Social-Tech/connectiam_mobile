<script setup>
import { computed } from 'vue';
import { useUIPolicy } from '../composables/useUIPolicy';
import { useRouter } from 'vue-router';
import { differenceInYears } from 'date-fns';
import { ChatBubbleLeftIcon } from '@heroicons/vue/24/outline';
import { useI18n } from 'vue-i18n';
import { useChannels } from '../composables/useChannels';
import UserAvatar from './common/UserAvatar.vue';

const { t } = useI18n();
const { can } = useUIPolicy();
const router = useRouter();
const { createDirectMessageChannel, fetchChannels } = useChannels();

// Constant for gender values that should be hidden
const HIDDEN_GENDER_VALUES = ['--', 'Not specified', 'Prefer not to say', 'Other'];

const props = defineProps({
  user: {
    type: Object,
    required: false, // Make this optional to support skeleton loading
    default: () => ({}),
    validator: (value) => {
      // Skip validation for skeleton loading
      if (!value || Object.keys(value).length === 0) return true;
      return ['id', 'name', 'type'].every((key) => key in value);
    },
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

const age = computed(() => {
  if (!props.user.dob) return null;
  return differenceInYears(new Date(), new Date(props.user.dob));
});

// Create a helper function to check if gender should be hidden
const shouldHideGender = (gender) => {
  if (!gender) return true;
  return HIDDEN_GENDER_VALUES.some(value => 
    gender.toLowerCase() === value.toLowerCase()
  );
};

const userInfo = computed(() => {
  if (props.user.type === 'beneficiary') {
    const ageText = age.value ? `${age.value} ${t('values.years')}` : '';
    // Use gender_name (English version) for filtering, but gender (translated) for display
    const genderText = !shouldHideGender(props.user.gender_name) 
      ? props.user.gender
      : '';
    
    const municipalityText =
      props.user.municipality !== 'Not specified' && props.user.municipality !== '--'
        ? props.user.municipality
        : '';

    const info = [ageText, genderText, municipalityText]
      .filter(Boolean)
      .join(' · ');

    return info || 'No additional information';
  } else if (props.user.type === 'volunteer') {
    // Use gender_name (English version) for filtering, but gender (translated) for display
    const genderText = !shouldHideGender(props.user.gender_name)
      ? props.user.gender
      : '';
    
    const municipalityText =
      props.user.municipality !== 'Not specified' && props.user.municipality !== '--'
        ? props.user.municipality
        : '';

    const info = [genderText, municipalityText].filter(Boolean).join(' · ');

    return info || 'No additional information';
  }

  return 'No additional information';
});

const navigateToDetails = () => {
  if (props.user.type === 'beneficiary') {
    router.push(`/users/${props.user.id}/beneficiary`);
  } else if (props.user.type === 'volunteer') {
    router.push(`/users/${props.user.id}/volunteer`);
  } else {
    // Fallback to the generic route if type is unknown
    router.push(`/users/${props.user.id}`);
  }
};

const openChat = async (event) => {
  event.stopPropagation();
  
  try {
    // Get the user ID for creating the DM channel
    const userId = props.user.frappe_user || props.user.name;
    
    if (!userId) {
      console.error('ERROR: No user ID available for creating DM channel');
      return;
    }
    
    // Create or get the direct message channel
    const channelId = await createDirectMessageChannel(userId);
   
    if (channelId) {
      // Wait a moment and refresh channels to ensure the channel is fully available
      setTimeout(async () => {
        try {
          // Refresh channels to ensure the new channel is in the list
          await fetchChannels(true);
          await router.push(`/chat/${channelId}`);
        } catch (navError) {
          console.error('Navigation error:', navError);
        }
      }, 500);
    } else {
      console.error('ERROR: No channelId returned from createDirectMessageChannel');
      console.error('This means the channel creation failed silently');
    }
  } catch (error) {
    console.error('Error starting chat:', error);
    console.error('Error details:', error.message, error.stack);
  }
};
</script>

<template>
  <div
    class="user-card mb-3 flex items-center justify-between"
    @click="!isLoading ? navigateToDetails() : null"
  >
    <!-- Skeleton Loading State -->
    <template v-if="isLoading">
      <div class="avatar">
        <div class="skeleton-loader w-12 h-12 rounded-full"></div>
      </div>
      <div class="flex-1 min-w-0">
        <div class="skeleton-loader h-5 w-32 rounded mb-2"></div>
        <div class="skeleton-loader h-4 w-48 rounded"></div>
      </div>
      <div class="ml-4">
        <div class="skeleton-loader w-9 h-9 rounded-full"></div>
      </div>
    </template>

    <!-- Normal Content -->
    <template v-else>
      <div class="avatar">
        <UserAvatar 
          :user-image="user.image_url" 
          :fallback-name="user.name"
          :user-id="user.frappe_user || user.name"
          :show-online-status="true"
          size="w-12 h-12"
        />
      </div>
      <div class="flex-1 min-w-0">
        <h3 class="text-lg font-medium text-primary mb-1 truncate">
          {{ user.name }}
        </h3>
        <p class="text-base text-secondary truncate">{{ userInfo }}</p>
        <template v-if="user.communities && user.communities.length">
          <div
            v-if="user.type === 'beneficiary' && can('action.viewBeneficiaryCommunities')"
            class="mt-1 flex flex-wrap gap-1"
          >
            <span
              v-for="community in user.communities"
              :key="community"
              class="px-2 py-0.5 text-xs rounded-full role-badge bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200"
            >
              {{ community }}
            </span>
          </div>
          <div
            v-else-if="user.type === 'volunteer' && can('action.viewVolunteerCommunities')"
            class="mt-1 flex flex-wrap gap-1"
          >
            <span
              v-for="community in user.communities"
              :key="community"
              class="px-2 py-0.5 text-xs rounded-full role-badge bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200"
            >
              {{ community }}
            </span>
          </div>
        </template>
      </div>
      <button
        v-if="user.type === 'beneficiary' || user.type === 'volunteer'"
        @click="openChat"
        class="ml-4 p-2 text-accent hover:bg-accent/10 rounded-full transition-colors"
        :title="t('nav.chat') || 'Chat'"
      >
        <ChatBubbleLeftIcon class="w-5 h-5" />
      </button>
    </template>
  </div>
</template>

<style scoped>
.user-card {
  @apply p-3;
}

.avatar {
  @apply w-12 h-12 mr-3 flex-shrink-0;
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
