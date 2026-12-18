<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeftIcon } from '@heroicons/vue/24/outline';
import {
  CalendarDaysIcon,
  DocumentTextIcon,
  ClipboardDocumentCheckIcon,
  HeartIcon,
  UserIcon,
  ExclamationTriangleIcon,
  PhoneIcon,
  ClipboardDocumentListIcon
} from '@heroicons/vue/24/solid';
import { userService } from '../services/userService';
import AssignedActivity from '../components/AssignedActivity.vue';
import { activityService } from '../services/activityService';
import { useToast } from 'vue-toastification';
import { useI18n } from 'vue-i18n';
import axiosInstance from '../services/api/axiosInstance';
import { apiMethod } from '../services/api/endpoints';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';
import { useUIPolicy } from '../composables/useUIPolicy';

const { t } = useI18n();
const { can } = useUIPolicy();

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

// Loading states for skeleton placeholders
const isLoadingUser = ref(true);
const isLoadingActivities = ref(true);
const isLoadingSurveys = ref(true);
const expandedCards = ref({
  generalInfo: true,
  assignedActivities: true,
  accessibilityDifficulties: false,
  interests: false,
  contactInfo: false
});
const assignedActivities = ref([]);
const assignedSurveys = ref([]);
const loadingSurveys = ref(false);
const toast = useToast();
const activityRefs = ref(new Map());
const activeTab = ref(can('action.viewBeneficiaryActivitiesTab') ? 'activities' : 'general');

// Computed property to sort assigned activities by status
const sortedAssignedActivities = computed(() => {
  if (!assignedActivities.value) return [];
  
  const statusPriority = {
    'Accepted': 1,
    'Attended': 2,
    'Recommended': 3,
    'Rejected': 4,
    'Absent': 5,
    'Unregistered': 6
  };
  
  return [...assignedActivities.value].sort((a, b) => {
    const statusA = a.status?.name || 'Unregistered';
    const statusB = b.status?.name || 'Unregistered';
    const priorityA = statusPriority[statusA] || 999;
    const priorityB = statusPriority[statusB] || 999;
    
    return priorityA - priorityB;
  });
});

// Use authenticated image for beneficiary avatar
const beneficiaryImageUrl = ref(null);
const { imageUri: authenticatedBeneficiaryImageUri, isLoading: beneficiaryImageLoading, error: beneficiaryImageError } = useAuthenticatedImage(beneficiaryImageUrl);

const handleCloseOtherMenus = (currentId) => {
  activityRefs.value.forEach((ref, id) => {
    if (id !== currentId) {
      ref.closeMenu();
    }
  });
};

const setActivityRef = (el, id) => {
  if (el) {
    activityRefs.value.set(id, el);
  } else {
    activityRefs.value.delete(id);
  }
};

const fetchAssignedActivities = async () => {
  try {
    isLoadingActivities.value = true;
    const response = await activityService.getBeneficiaryAssignedActivities(
      props.id
    );
    if (!response.error) {
      assignedActivities.value = response.data || [];
    }
  } catch (err) {
    console.error('Error fetching assigned activities:', err);
  } finally {
    isLoadingActivities.value = false;
  }
};

const fetchAssignedSurveys = async () => {
  try {
    loadingSurveys.value = true;
    isLoadingSurveys.value = true;
    const response = await axiosInstance.get(
      `${apiMethod('survey_api.get_assigned_surveys_for_beneficiary')}?beneficiary_id=${props.id}`
    );
    
    if (response.data && response.data.message) {
      assignedSurveys.value = response.data.message || [];
    }
  } catch (err) {
    console.error('Error fetching assigned surveys:', err);
  } finally {
    loadingSurveys.value = false;
    isLoadingSurveys.value = false;
  }
};

const goBack = () => {
  router.back();
};

const navigateToCalendar = () => {
  router.push(`/calendar/${props.id}`);
};

const navigateToSurvey = (surveyId) => {
  // Use the survey_name field which contains the actual survey name/ID
  router.push(`/surveys/details/${encodeURIComponent(surveyId)}`);
};

const updateParticipantStatus = async ({
  beneficiary,
  beneficiaryActivityId,
  status,
}) => {
  try {
    const response = await activityService.updateParticipantStatus(
      beneficiaryActivityId,
      status
    );

    if (response.error) {
      toast.error('This activity is already full');
      return;
    }

    toast.success('Status updated successfully');
    await fetchAssignedActivities();
  } catch (err) {
    const errorMessage = err.response?.data?.exception || '';
    if (
      errorMessage.includes(
        'frappe.exceptions.ValidationError: This activity has reached its maximum capacity'
      )
    ) {
      toast.error('This activity is already full');
    } else {
      console.error('Error updating participant status:', err);
      toast.error('Failed to update status');
    }
  }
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
      // Set the beneficiary image URL for authentication
      beneficiaryImageUrl.value = user.value.image_url;
    }
  } catch (err) {
    error.value = 'Failed to load user details';
    console.error('Error fetching user details:', err);
  } finally {
    loading.value = false;
    isLoadingUser.value = false;
  }
};

const formatAccessDifficulty = (difficulty) => {
  if (typeof difficulty === 'object' && difficulty.access_challenge) {
    return difficulty.access_challenge;
  }
  return difficulty;
};

const setActiveTab = (tab) => {
  if (tab === 'activities' && !can('action.viewBeneficiaryActivitiesTab')) {
    activeTab.value = 'general';
    return;
  }
  if (tab === 'surveys' && !can('action.viewBeneficiarySurveysTab')) {
    activeTab.value = 'general';
    return;
  }
  activeTab.value = tab;
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingUser.value = false;
    isLoadingActivities.value = false;
    isLoadingSurveys.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchUserDetails();
    if (props.id) {
      await Promise.all([
        fetchAssignedActivities(),
        fetchAssignedSurveys()
      ]);
    }
  } catch (error) {
    console.error('Error loading beneficiary details:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingUser.value = false;
    isLoadingActivities.value = false;
    isLoadingSurveys.value = false;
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
        <div v-for="i in 3" :key="i" class="tab-button">
          <div class="skeleton-loader h-4 w-16 rounded"></div>
        </div>
      </div>

      <!-- Content Skeleton -->
      <div class="scrollable-content">
        <div class="tab-panel">
          <div class="space-y-4">
            <div v-for="i in 8" :key="i" class="detail-item">
              <div class="skeleton-loader h-3 w-20 rounded"></div>
              <div class="skeleton-loader h-3 w-32 rounded"></div>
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
            <!-- Authenticated beneficiary image -->
            <div v-if="authenticatedBeneficiaryImageUri" 
                class="absolute inset-0 rounded-full overflow-hidden border-2 border-accent">
              <img 
                :src="authenticatedBeneficiaryImageUri" 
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
                {{ t('userTypes.beneficiary', 'Beneficiary') }}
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
          v-if="can('action.viewBeneficiaryActivitiesTab')"
          @click="setActiveTab('activities')" 
          class="tab-button"
          :class="activeTab === 'activities' ? 'active-tab' : 'inactive-tab'"
        >
          {{ t('tabs.activities') || 'Activities' }}
        </button>
        <button 
          v-if="can('action.viewBeneficiarySurveysTab')"
          @click="setActiveTab('surveys')" 
          class="tab-button"
          :class="activeTab === 'surveys' ? 'active-tab' : 'inactive-tab'"
        >
          {{ t('tabs.surveys') || 'Surveys' }}
        </button>
      </div>

      <!-- Scrollable Tab Content -->
      <div class="scrollable-content">
        <!-- Activities Tab -->
        <div v-if="activeTab === 'activities' && can('action.viewBeneficiaryActivitiesTab')" class="tab-panel">
          <!-- Assigned Activities Section -->
          <div>
            <!-- Activities skeleton loading -->
            <template v-if="isLoadingActivities">
              <div class="space-y-3">
                <div v-for="i in 4" :key="i" class="p-3 border rounded-lg border-gray-200/20 activity-skeleton" 
                     :style="{ 'animation-delay': `${i * 0.1}s` }">
                  <div class="flex items-center gap-3">
                    <div class="skeleton-loader w-10 h-10 rounded-full"></div>
                    <div class="flex-1">
                      <div class="skeleton-loader h-4 w-32 rounded mb-1"></div>
                      <div class="skeleton-loader h-3 w-24 rounded"></div>
                    </div>
                    <div class="skeleton-loader w-16 h-6 rounded"></div>
                  </div>
                </div>
              </div>
            </template>

            <div v-else-if="assignedActivities.length === 0" class="text-center text-secondary text-sm py-4">
              {{ t('info.noBeneficiaryActivities') }}
            </div>
            <div v-else>
              <AssignedActivity
                v-for="activity in sortedAssignedActivities"
                :key="activity.beneficiary_activity_id"
                :ref="el => setActivityRef(el, activity.beneficiary_activity_id)"
                :activity="{
                  id: activity.beneficiary_activity_id || '',
                  name: activity.activity_title || '',
                  nickname: activity.activity_title || '',
                  status: activity.status?.name || 'Pending',
                  statusDisplayName: activity.status?.display_name || 'Pending',
                  beneficiaryActivityId: activity.beneficiary_activity_id || '',
                  telegram_invite_url: activity.telegram_invite_url || null,
                  image_url: activity.image_url || null,
                }"
                @close-other-menus="handleCloseOtherMenus"
                @update-status="updateParticipantStatus"
              />
            </div>
          </div>
        </div>

        <!-- General Tab -->
        <div v-if="activeTab === 'general'" class="tab-panel">
          <!-- User Details Section (General) -->
          <div v-if="can('action.viewBeneficiarySectionGeneral')">
            <div class="space-y-1">
              <!-- Basic Information -->
              <div class="space-y-1 mb-4">
                <div class="detail-item" v-if="user.age">
                  <span class="text-primary text-xs">{{ t('fields.age') }}</span>
                  <span class="text-secondary text-xs"
                    >{{ user.age }} {{ t('values.years') }}</span
                  >
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.gender')
                  }}</span>
                  <span class="text-secondary text-xs">{{ user.gender }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.maritalStatus')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.marital_status
                  }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.municipality')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.municipality
                  }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.livesAlone')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.lives_alone || 'Not specified'
                  }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.smartDevice')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.has_a_smart_device || 'Not specified'
                  }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.derivation')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.derivation || 'Not specified'
                  }}</span>
                </div>
                <div class="detail-item">
                  <span class="text-primary text-xs">{{
                    t('fields.educationLevel')
                  }}</span>
                  <span class="text-secondary text-xs">{{
                    user.level_of_education || 'Not specified'
                  }}</span>
                </div>
                <div v-if="can('action.viewBeneficiaryCommunities')" class="detail-item">
                  <span class="text-primary text-xs">{{ t('fields.communities') || 'Communities' }}</span>
                  <span class="text-secondary text-xs w-full">
                    <template v-if="user.communities && user.communities.length">
                      <div class="flex flex-wrap gap-2 justify-end">
                        <span
                          v-for="community in user.communities"
                          :key="community"
                          class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                        >
                          {{ community }}
                        </span>
                      </div>
                    </template>
                    <template v-else>
                      {{ t('info.none') || 'None' }}
                    </template>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Interests Section -->
          <div v-if="can('action.viewBeneficiarySectionInterests')" class="section-block">
            <h4 class="section-title">
              <HeartIcon class="w-5 h-5 inline-block mr-2 text-accent" />
              {{ t('cards.interests') }}
            </h4>
            <div class="space-y-2">
              <div v-if="user.hobbies?.length" class="py-2">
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
              <p v-else class="text-secondary text-sm text-center w-full py-2">
                {{ t('info.noInterests') }}
              </p>
            </div>
          </div>

          <!-- Access Difficulties Section -->
          <div v-if="can('action.viewBeneficiarySectionAccessibility')" class="section-block">
            <h4 class="section-title">
              <ExclamationTriangleIcon class="w-5 h-5 inline-block mr-2 text-accent" />
              {{ t('cards.accessibilityDifficulties') }}
            </h4>
            <div class="flex flex-wrap gap-2">
              <template v-if="user.difficulties_in_accessing_community_environments?.length">
                <span
                  v-for="difficulty in user.difficulties_in_accessing_community_environments"
                  :key="difficulty.access_challenge || difficulty"
                  class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                >
                  {{ formatAccessDifficulty(difficulty) }}
                </span>
              </template>
              <p v-else class="text-secondary text-sm text-center w-full py-2">
                {{ t('info.noAccessibilityDifficulties') }}
              </p>
            </div>
          </div>

          <!-- Contact Information Section -->
          <div v-if="can('action.viewBeneficiarySectionContact')" class="section-block">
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
              <div class="detail-item" v-if="user.email">
                <span class="text-primary text-xs">{{ t('fields.email') }}</span>
                <a 
                  :href="`mailto:${user.email}`" 
                  class="text-secondary text-xs underline"
                >
                  {{ user.email }}
                </a>
              </div>
              <div class="detail-item" v-if="user.user_verification_code">
                <span class="text-primary text-xs">{{
                  t('fields.botVerificationCode')
                }}</span>
                <span class="text-secondary text-xs">{{
                  user.user_verification_code
                }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Surveys Tab -->
        <div v-if="activeTab === 'surveys' && can('action.viewBeneficiarySurveysTab')" class="tab-panel">
          <!-- Assigned Surveys Section -->
          <div>
            <div>
              <!-- Surveys skeleton loading -->
              <template v-if="isLoadingSurveys">
                <div class="space-y-3">
                  <div v-for="i in 3" :key="i" class="bg-app-background/50 rounded-lg p-4 border border-gray-200/20 survey-skeleton" 
                       :style="{ 'animation-delay': `${i * 0.1}s` }">
                    <div class="flex items-start justify-between">
                      <div class="flex items-start space-x-3">
                        <div class="skeleton-loader w-10 h-10 rounded-lg"></div>
                        <div>
                          <div class="skeleton-loader h-5 w-32 rounded mb-1"></div>
                          <div class="skeleton-loader h-4 w-24 rounded mb-2"></div>
                          <div class="skeleton-loader h-4 w-40 rounded"></div>
                        </div>
                      </div>
                      <div class="skeleton-loader h-4 w-16 rounded"></div>
                    </div>
                    <div class="mt-3 w-full bg-gray-200/30 rounded-full h-2">
                      <div class="skeleton-loader h-2 w-1/3 rounded-full"></div>
                    </div>
                  </div>
                </div>
              </template>

              <div v-else-if="assignedSurveys.length === 0" class="text-center text-secondary text-base py-4">
                {{ t('info.noAssignedSurveys') || 'No assigned surveys' }}
              </div>
              <div v-else class="space-y-3">
                <div
                  v-for="survey in assignedSurveys"
                  :key="survey.name"
                  class="bg-app-background/50 rounded-lg p-4 border border-gray-200/20 hover:border-accent/30 transition-all cursor-pointer"
                  @click="navigateToSurvey(survey.survey_name)"
                >
                  <div class="flex items-start justify-between">
                    <div class="flex items-start space-x-3">
                      <div class="bg-accent/10 p-2 rounded-lg">
                        <DocumentTextIcon class="w-6 h-6 text-accent" />
                      </div>
                      <div>
                        <h5 class="font-medium text-primary text-base mb-1">{{ survey.survey }}</h5>
                        <p v-if="survey.activity" class="text-sm text-secondary mb-2">{{ survey.activity }}</p>
                        <div class="flex items-center mt-2 text-sm text-secondary">
                          <ClipboardDocumentCheckIcon class="w-3.5 h-3.5 mr-1" />
                          <span>{{ survey.answered_questions }}/{{ survey.total_questions }} {{ t('values.questionsAnswered') || 'questions answered' }}</span>
                        </div>
                      </div>
                    </div>
                    <div class="text-sm text-secondary whitespace-nowrap ml-2">
                      {{ new Date(survey.date_assigned).toLocaleDateString('es-ES', {day: '2-digit', month: '2-digit', year: 'numeric'}) }}
                    </div>
                  </div>
                  <div class="mt-3 w-full bg-gray-200/30 rounded-full h-2">
                    <div 
                      class="bg-accent h-2 rounded-full" 
                      :style="`width: ${survey.total_questions > 0 ? (survey.answered_questions / survey.total_questions) * 100 : 0}%`"
                    ></div>
                  </div>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </div>
    </div>
    
    <!-- Calendar FAB - Only visible on activities tab -->
    <button
      v-if="activeTab === 'activities'"
      @click="navigateToCalendar"
      class="calendar-fab"
    >
      <CalendarDaysIcon class="w-6 h-6" />
    </button>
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
  text-align: center;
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

/* Consistent spacing between bottom sections on General tab */
.section-block {
  margin-top: 1rem;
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

/* Staggered animations for skeleton items */
.activity-skeleton .skeleton-loader,
.survey-skeleton .skeleton-loader {
  animation-delay: inherit;
}

/* Calendar FAB */
.calendar-fab {
  position: fixed;
  bottom: 88px;
  right: 24px;
  width: 56px;
  height: 56px;
  background-color: var(--accent-color);
  border: none;
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 0 2px 6px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: all 0.3s ease;
  z-index: 40;
}

.calendar-fab:hover {
  background-color: var(--accent-color);
  transform: scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2), 0 3px 8px rgba(0, 0, 0, 0.12);
}

.calendar-fab:active {
  transform: scale(0.95);
}
</style> 