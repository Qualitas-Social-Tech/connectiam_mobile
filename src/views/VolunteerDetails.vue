<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeftIcon, ChevronDownIcon } from '@heroicons/vue/24/outline';
import { 
  UserIcon, 
  PhoneIcon, 
  AcademicCapIcon
} from '@heroicons/vue/24/solid';
import { userService } from '../services/userService';
import { useI18n } from 'vue-i18n';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';

const { t } = useI18n();

const props = defineProps({
  id: {
    type: String,
    required: true,
  },
});

const router = useRouter();
const user = ref(null);
const loading = ref(true);
const error = ref(null);

// Loading state for skeleton placeholders
const isLoadingUser = ref(true);
const expandedCards = ref({
  generalInfo: true,
  contactInfo: false
});
const activeTab = ref('general');

// Use authenticated image for volunteer avatar
const volunteerImageUrl = ref(null);
const { imageUri: authenticatedVolunteerImageUri, isLoading: volunteerImageLoading, error: volunteerImageError } = useAuthenticatedImage(volunteerImageUrl);

const goBack = () => {
  router.back();
};

const fetchUserDetails = async () => {
  try {
    loading.value = true;
    isLoadingUser.value = true;
    error.value = null;

    const response = await userService.getUserDetails(props.id);

    if (response.error) {
      error.value = response.error;
      return;
    }

    user.value = response.data;

    if (!user.value) {
      error.value = 'User not found';
    } else {
      // Set the volunteer image URL for authentication
      volunteerImageUrl.value = user.value.image_url;
    }
  } catch (err) {
    error.value = 'Failed to load user details';
    console.error('Error fetching user details:', err);
  } finally {
    loading.value = false;
    isLoadingUser.value = false;
  }
};

const setActiveTab = (tab) => {
  activeTab.value = tab;
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingUser.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchUserDetails();
  } catch (error) {
    console.error('Error loading volunteer details:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingUser.value = false;
  }
});
</script>

<template>
  <div class="page-container">
    <!-- Fixed Header -->
    <header class="fixed-header">
      <button @click="goBack" class="flex items-center text-secondary">
        <ArrowLeftIcon class="w-5 h-5" />
      </button>
      <h1 class="text-xl font-bold text-primary">
        {{ t('screens.userDetails') }}
      </h1>
      <div class="w-5"></div>
    </header>

    <!-- Skeleton Loading State -->
    <template v-if="isLoadingUser">
      <!-- Fixed Header Skeleton -->
      <header class="fixed-header">
        <div class="skeleton-loader w-5 h-5 rounded"></div>
        <div class="skeleton-loader h-6 w-32 rounded"></div>
        <div class="w-5"></div>
      </header>

      <!-- User Card Skeleton -->
      <div class="user-card">
        <div class="user-info">
          <div class="skeleton-loader w-12 h-12 rounded-full mr-3"></div>
          <div class="text-left">
            <div class="skeleton-loader h-5 w-24 rounded mb-2"></div>
            <div class="skeleton-loader h-4 w-20 rounded"></div>
          </div>
        </div>
      </div>

      <!-- Tabs Skeleton -->
      <div class="fixed-tabs">
        <div v-for="i in 2" :key="i" class="tab-button">
          <div class="skeleton-loader h-4 w-16 rounded"></div>
        </div>
      </div>

      <!-- Content Skeleton -->
      <div class="scrollable-content">
        <div class="tab-panel">
          <!-- Basic info skeleton -->
          <div class="space-y-4 mb-6">
            <div v-for="i in 3" :key="i" class="detail-item">
              <div class="skeleton-loader h-3 w-20 rounded"></div>
              <div class="skeleton-loader h-3 w-32 rounded"></div>
            </div>
          </div>

          <!-- Contact section skeleton -->
          <div>
            <div class="skeleton-loader h-5 w-40 rounded mb-4"></div>
            <div class="space-y-1">
              <div v-for="i in 3" :key="i" class="detail-item">
                <div class="skeleton-loader h-3 w-16 rounded"></div>
                <div class="skeleton-loader h-3 w-28 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-else-if="error" class="error-container">
      {{ error }}
    </div>
    
    <div v-else-if="user && user.name" class="content-container">
      <!-- User Avatar and Name Card - Fixed -->
      <div class="user-card">
        <div class="user-info">
          <div class="relative w-12 h-12 mr-3">
            <!-- Authenticated volunteer image -->
            <div v-if="authenticatedVolunteerImageUri" 
                class="absolute inset-0 rounded-full overflow-hidden border-2 border-accent">
              <img 
                :src="authenticatedVolunteerImageUri" 
                :alt="user.name" 
                class="w-full h-full object-cover"
              />
            </div>
            <!-- Fallback to initials (shown during loading, error, or no image) -->
            <div v-else
              class="absolute inset-0 bg-accent rounded-full flex items-center justify-center border-2 border-accent"
            >
              <span class="text-base text-white font-medium">{{
                user.name.substring(0, 2).toUpperCase()
              }}</span>
            </div>
          </div>
          <div class="text-left">
            <h2 class="text-base font-bold text-primary">{{ user.name }}</h2>
            <div class="mt-1">
              <span class="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded">
                {{ t('userTypes.volunteer', 'Volunteer') }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Tabs Navigation - Fixed -->
      <div class="fixed-tabs">
        <button 
          @click="setActiveTab('general')" 
          class="tab-button"
          :class="activeTab === 'general' ? 'active-tab' : 'inactive-tab'"
        >
          {{ t('tabs.information') || 'Information' }}
        </button>
        <button 
          @click="setActiveTab('other')" 
          class="tab-button"
          :class="activeTab === 'other' ? 'active-tab' : 'inactive-tab'"
        >
          {{ t('tabs.other') || 'Other' }}
        </button>
      </div>

      <!-- Scrollable Tab Content -->
      <div class="scrollable-content">
        <!-- General Tab -->
        <div v-if="activeTab === 'general'" class="tab-panel">
          <!-- Volunteer Basic Information Section -->
          <div>
            <div class="space-y-1">
              <div class="detail-item" v-if="user.age_range">
                <span class="text-primary text-xs">{{
                  t('fields.ageRange')
                }}</span>
                <span class="text-secondary text-xs">{{ user.age_range }}</span>
              </div>
              <div class="detail-item">
                <span class="text-primary text-xs">{{ t('fields.gender') }}</span>
                <span class="text-secondary text-xs">{{ user.gender }}</span>
              </div>
              <div class="detail-item">
                <span class="text-primary text-xs">{{
                  t('fields.municipalityOfAction')
                }}</span>
                <span class="text-secondary text-xs">{{
                  user.municipality
                }}</span>
              </div>
              <div v-if="user.communities && user.communities.length" class="detail-item">
                <span class="text-primary text-xs">{{ t('fields.communities') || 'Communities' }}</span>
                <span class="text-secondary text-xs w-full">
                  <div class="flex flex-wrap gap-2 justify-end">
                    <span
                      v-for="community in user.communities"
                      :key="community"
                      class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                    >
                      {{ community }}
                    </span>
                  </div>
                </span>
              </div>
            </div>
          </div>

          <!-- Contact Information Section -->
          <div>
            <h4 class="section-title">
              <PhoneIcon class="w-5 h-5 inline-block mr-2 text-accent" />
              {{ t('cards.contactInformation') }}
            </h4>
            <div>
              <div class="detail-item" v-if="user.mobile">
                <span class="text-primary text-xs">{{ t('fields.mobile') }}</span>
                <a :href="`tel:${user.mobile}`" class="text-secondary text-xs underline">{{ user.mobile }}</a>
              </div>
              <div class="detail-item" v-if="user.phone">
                <span class="text-primary text-xs">{{ t('fields.phone') }}</span>
                <a :href="`tel:${user.phone}`" class="text-secondary text-xs underline">{{ user.phone }}</a>
              </div>
              <div class="detail-item" v-if="user.email_address">
                <span class="text-primary text-xs">{{ t('fields.email') }}</span>
                <a 
                  :href="`mailto:${user.email_address}`" 
                  class="text-secondary text-xs underline"
                >
                  {{ user.email_address }}
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- Other Tab -->
        <div v-if="activeTab === 'other'" class="tab-panel">
          <!-- Knowledge and Skills Section -->
          <div>
            <h4 class="section-title">
              <AcademicCapIcon class="w-5 h-5 inline-block mr-2 text-accent" />
              {{ t('cards.knowledgeSkills') }}
            </h4>
            <div class="space-y-4">
              <div v-if="user.hobbies?.length" class="space-y-2">
                <span class="text-primary text-xs block mb-2">{{
                  t('fields.interests')
                }}</span>
                <div class="flex flex-wrap gap-2">
                  <span
                    v-for="hobby in user.hobbies"
                    :key="hobby"
                    class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                  >
                    {{ hobby }}
                  </span>
                </div>
              </div>

              <div v-if="user.expertise_areas?.length" class="space-y-2">
                <span class="text-primary text-xs block mb-2">{{
                  t('fields.expertiseAreas')
                }}</span>
                <div class="flex flex-wrap gap-2">
                  <span
                    v-for="area in user.expertise_areas"
                    :key="area"
                    class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                  >
                    {{ area }}
                  </span>
                </div>
              </div>

              <div v-if="user.skills?.length" class="space-y-2">
                <span class="text-primary text-xs block mb-2">{{
                  t('fields.skills')
                }}</span>
                <div class="flex flex-wrap gap-2">
                  <span
                    v-for="skill in user.skills"
                    :key="skill"
                    class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                  >
                    {{ skill }}
                  </span>
                </div>
              </div>

              <p v-if="!user.hobbies?.length && !user.expertise_areas?.length && !user.skills?.length" 
                 class="text-secondary text-sm text-center w-full py-2">
                {{ t('info.noSkillsRegistered') || 'No skills or interests registered' }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-container {
  height: 100vh;
  width: 100%;
  overflow: hidden;
  position: relative;
  background-color: var(--app-background);
}

.fixed-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1rem;
  background-color: var(--card-background);
  z-index: 30;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.loading-container, .error-container {
  position: absolute;
  top: 56px;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  text-align: center;
}

.content-container {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;
}

.user-card {
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  padding: 1rem;
  background-color: var(--card-background);
  z-index: 20;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  display: flex;
  justify-content: center;
}

.user-info {
  display: flex;
  align-items: center;
}

.fixed-tabs {
  position: fixed;
  top: 130px; /* Header height + user card height */
  left: 0;
  right: 0;
  height: 48px;
  display: flex;
  background-color: var(--card-background);
  border-bottom: 1px solid var(--divider-color);
  z-index: 20;
}

.tab-button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.75rem 1rem;
  font-weight: 500;
  transition: all 0.3s ease;
}

.active-tab {
  color: var(--accent-color);
  border-bottom: 3px solid var(--accent-color);
}

.inactive-tab {
  color: var(--text-secondary);
  border-bottom: 3px solid transparent;
}

.scrollable-content {
  position: absolute;
  top: 178px; /* Header + user card + tabs height */
  left: 0;
  right: 0;
  bottom: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 2rem;
}

.tab-panel {
  padding: 1rem;
  background-color: var(--card-background);
}

.detail-item {
  @apply py-3 flex justify-between items-start border-b border-gray-200/20;
}

.detail-item:last-child {
  @apply border-b-0;
}

.section-title {
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--divider-color);
}

/* Font size adjustments for mobile readability */
.text-xs { font-size: 0.875rem; }      /* 14px */
.text-sm { font-size: 1rem; }          /* 16px */
.text-base { font-size: 1.125rem; }    /* 18px */
.text-lg { font-size: 1.25rem; }       /* 20px */

/* Spinner animation */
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