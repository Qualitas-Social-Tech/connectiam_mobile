<script setup>
import { ref, onMounted, computed, onActivated, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { format, parse, differenceInMinutes, differenceInHours } from 'date-fns';
import {
  ArrowLeftIcon,
  UsersIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  MapPinIcon,
  XMarkIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  UserCircleIcon,
  UserGroupIcon,
  HandRaisedIcon,
  CalendarDaysIcon,
  PhoneIcon,
} from '@heroicons/vue/24/outline';
import { useToast } from 'vue-toastification';
import { activityService } from '../services/activityService';
import { beneficiaryService } from '../services/beneficiaryService';
import ActivityDetailField from '../components/ActivityDetailField.vue';
import ActivityDateTime from '../components/ActivityDateTime.vue';
import ActivityParticipant from '../components/ActivityParticipant.vue';
import { useI18n } from 'vue-i18n';
import { setupViewForScrolling } from '../utils/scrollFix';
import axiosInstance from '../services/api/axiosInstance';
import { apiMethod } from '../services/api/endpoints';
import { loadGoogleMaps } from '../utils/googleMaps';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';
import UserAvatar from '../components/common/UserAvatar.vue';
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
const activity = ref(null);
const loading = ref(true);
const error = ref(null);

// Loading states for skeleton placeholders
const isLoadingActivity = ref(true);
const isLoadingParticipants = ref(true);
const showAllHobbies = ref(false);
const HOBBIES_TO_SHOW = 4;

const visibleHobbies = computed(() => {
  if (!activity.value?.hobbies) return [];
  return showAllHobbies.value 
    ? activity.value.hobbies 
    : activity.value.hobbies.slice(0, HOBBIES_TO_SHOW);
});

const hasMoreHobbies = computed(() => {
  return activity.value?.hobbies && activity.value.hobbies.length > HOBBIES_TO_SHOW;
});
const participants = ref([]);
const participantRefs = new Map();

// Computed property to sort participants by status
const sortedParticipants = computed(() => {
  if (!participants.value) return [];
  
  const statusPriority = {
    'Accepted': 1,
    'Recommended': 2,
    'Rejected': 3,
    'Unregistered': 4
  };
  
  return [...participants.value].sort((a, b) => {
    const statusA = a.status?.name || 'Unregistered';
    const statusB = b.status?.name || 'Unregistered';
    const priorityA = statusPriority[statusA] || 999;
    const priorityB = statusPriority[statusB] || 999;
    
    return priorityA - priorityB;
  });
});

const getGoogleMapsUrl = computed(() => {
  if (!activity.value) return '';
  
  const address = [
    activity.value.address,
    activity.value.addressLine2,
    activity.value.municipality,
    activity.value.zipCode
  ].filter(Boolean).join(', ');
  
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
});

const hasGeneralInfo = computed(() => {
  return !!(
    activity.value?.title ||
    activity.value?.description ||
    activity.value?.startDate ||
    activity.value?.endDate ||
    activity.value?.limitedPlaces ||
    activity.value?.communityAgent ||
    activity.value?.volunteer ||
    activity.value?.activityNotes ||
    (activity.value?.hobbies && activity.value.hobbies.length > 0)
  );
});

const hasLocationInfo = computed(() => {
  return !!(
    activity.value?.address ||
    activity.value?.addressLine2 ||
    activity.value?.municipality ||
    activity.value?.zipCode
  );
});

const hasContactInfo = computed(() => {
  return !!(
    activity.value?.contactPhone ||
    activity.value?.contactEmail ||
    activity.value?.activityUrl
  );
});
const showJoinModal = ref(false);
const selectedBeneficiaries = ref([]);
const beneficiaries = ref([]);
const toast = useToast();

// Use authenticated image for activity image
const activityImageUrl = computed(() => activity.value?.image_url || null);
const { imageUri: authenticatedActivityImageUri, isLoading: activityImageLoading, error: activityImageError } = useAuthenticatedImage(activityImageUrl);

// Attendance management state
const showAttendanceModal = ref(false);
const attendanceOptions = ref([]);
const confirmedAttendanceParticipants = ref([]);
const attendanceSaving = ref({});

const openAttendanceModal = async () => {
  showAttendanceModal.value = true;
  await fetchAttendanceData();
};

const closeAttendanceModal = () => {
  showAttendanceModal.value = false;
};

const fetchAttendanceData = async () => {
  try {
    const [optionsResp, participantsResp] = await Promise.all([
      activityService.getAttendanceStatusOptions(),
      activityService.getConfirmedParticipants(props.id),
    ]);

    if (!optionsResp.error) {
      attendanceOptions.value = optionsResp.data;
    }
    if (!participantsResp.error) {
      confirmedAttendanceParticipants.value = participantsResp.data.map((p) => ({
        id: p.name,
        name: p.beneficiary?.beneficiary_name || '',
        nickname: p.beneficiary?.nickname || p.beneficiary?.beneficiary_name || '',
        age: p.beneficiary?.age || null,
        gender: p.beneficiary?.gender || null,
        statusDisplayName: p.status?.display_name || '',
        attendance_status: p.attendance_status || 'Unknown',
        image_url: p.image_url || null,
      }));
    }
  } catch (err) {
    console.error('Error fetching attendance data:', err);
    toast.error(t('activities.toasts.loadAttendanceFailed') || 'Failed to load attendance data');
  }
};

const handleAttendanceChange = async (beneficiaryActivityId, newStatus) => {
  attendanceSaving.value = { ...attendanceSaving.value, [beneficiaryActivityId]: true };
  try {
    const resp = await activityService.setAttendanceStatus(beneficiaryActivityId, newStatus);
    if (resp.error) {
      toast.error(t('activities.toasts.attendanceUpdateFailed') || 'Failed to update attendance');
    } else {
      toast.success(t('activities.toasts.attendanceUpdateSuccess') || 'Attendance updated');
      // Update local state
      const idx = confirmedAttendanceParticipants.value.findIndex((p) => p.id === beneficiaryActivityId);
      if (idx !== -1) {
        confirmedAttendanceParticipants.value[idx].attendance_status = newStatus;
      }
    }
  } catch (err) {
    console.error('Error updating attendance:', err);
    toast.error(t('activities.toasts.attendanceUpdateFailed') || 'Failed to update attendance');
  } finally {
    attendanceSaving.value = { ...attendanceSaving.value, [beneficiaryActivityId]: false };
  }
};



const availableBeneficiaries = computed(() => {
  return beneficiaries.value.filter(
    (beneficiary) => !participants.value.some((p) => p.name === beneficiary.id)
  );
});

const fetchBeneficiaries = async () => {
  try {
    const response = await beneficiaryService.getBeneficiaries();
    if (!response.error) {
      beneficiaries.value = response.data;
    }
  } catch (err) {
    console.error('Error fetching beneficiaries:', err);
  }
};

const fetchParticipants = async () => {
  try {
    const response = await activityService.getActivityParticipants(props.id);
    if (!response.error) {
      participants.value = response.data;
    }
  } catch (err) {
    console.error('Error fetching participants:', err);
  }
};

const goBack = () => {
  router.back();
};

const openJoinModal = () => {
  showJoinModal.value = true;
  selectedBeneficiaries.value = [];
  fetchBeneficiaries();
};

const closeJoinModal = () => {
  showJoinModal.value = false;
  selectedBeneficiaries.value = [];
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



// Computed property to determine if the recommend button should be enabled
const isRecommendButtonEnabled = computed(() => {
  const result = selectedBeneficiaries.value.length > 0;
  return result;
});

const joinCurrentUser = async () => {
  try {
    const resp = await activityService.joinActivity(props.id);
    if (resp.error) {
      toast.error(resp.error || t('activities.toasts.joinError') || 'Failed to join activity');
    } else {
      toast.success(t('activities.toasts.joinSuccess') || 'Joined the activity successfully');
      await fetchActivityDetails();
    }
  } catch (err) {
    console.error('Error joining activity:', err);
    toast.error(t('activities.toasts.joinError') || 'Failed to join activity');
  }
};

const joinActivity = async () => {
  if (selectedBeneficiaries.value.length === 0) return;

  try {
    const response = await axiosInstance.post(apiMethod('beneficiary_activity_api.assign_beneficiaries_to_activity'), {
      activity_id: props.id,
      beneficiary_names: selectedBeneficiaries.value
    });

    if (response?.data?.error) {
      toast.error(response.data.error);
      return;
    }

    toast.success(t('activities.toasts.beneficiariesRecommended') || 'Successfully recommended beneficiaries');
    await fetchActivityDetails();
    closeJoinModal();
  } catch (err) {
    console.error('Error recommending beneficiaries:', err);
    toast.error(t('activities.toasts.recommendError') || 'Failed to recommend beneficiaries');
  }
};

const updateParticipantStatus = async ({ beneficiaryActivityId, status }) => {
  try {
    const resp = await activityService.updateParticipantStatus(
      beneficiaryActivityId,
      status
    );

    if (resp.error) {
      toast.error(t('activities.toasts.statusUpdateFailed') || 'Status update unsuccessful');
    } else {
      toast.success(t('activities.toasts.statusUpdateSuccess') || 'Status updated successfully');
      // Fetch both updated activity details and participants
      const [activityResponse, participantsResponse] = await Promise.all([
        activityService.getActivityById(props.id),
        activityService.getActivityParticipants(props.id),
      ]);

      if (!activityResponse.error) {
        activity.value = activityResponse.data;
      }

      if (!participantsResponse.error) {
        participants.value = participantsResponse.data;
      }
    }
  } catch (err) {
    const serverMessage = err.response?.data?._server_messages;
    let errorMessage = 'Status update unsuccessful';

    if (serverMessage) {
      try {
        const parsedMessage = JSON.parse(serverMessage);
        const messageObj = JSON.parse(parsedMessage[0]);
        const exceptionMessage = err.response?.data?.exception || '';
        if (
          exceptionMessage.includes(
            'frappe.exceptions.ValidationError: This activity has reached its maximum capacity'
          )
        ) {
          errorMessage = 'This Activity is already full';
        }
      } catch (e) {
        console.error('Error parsing server message:', e);
      }
    }

    toast.error(errorMessage);
    console.error('Error updating participant status:', err);
  }
};

const handleCloseOtherMenus = (currentId) => {
  participantRefs.forEach((ref, id) => {
    if (id !== currentId) {
      ref.closeMenu();
    }
  });
};

const setParticipantRef = (el, id) => {
  if (el) {
    participantRefs.set(id, el);
  } else {
    participantRefs.delete(id);
  }
};

const fetchActivityDetails = async () => {
  try {
    loading.value = true;
    isLoadingActivity.value = true;
    isLoadingParticipants.value = true;
    error.value = null;

    const response = await activityService.getActivityById(props.id);
    if (response.error) {
      error.value = response.error;
      return;
    }

    activity.value = response.data;
    isLoadingActivity.value = false;
    
    await fetchParticipants();
    isLoadingParticipants.value = false;

    if (!activity.value) {
      error.value = 'Activity not found';
    }

    // Fetch beneficiaries when activity details are loaded
    await fetchBeneficiaries();
  } catch (err) {
    error.value = 'Failed to load activity details';
    console.error('Error fetching activity details:', err);
  } finally {
    loading.value = false;
    isLoadingActivity.value = false;
    isLoadingParticipants.value = false;
  }
};

// Add duration calculation
const activityDuration = computed(() => {
  if (!activity.value?.startDate || !activity.value?.endDate) return null;
  
  const start = new Date(activity.value.startDate);
  const end = new Date(activity.value.endDate);
  
  const minutesDiff = differenceInMinutes(end, start);
  const hoursDiff = differenceInHours(end, start);
  
  if (hoursDiff > 0) {
    const remainingMinutes = minutesDiff % 60;
    if (remainingMinutes === 0) {
      return { 
        value: hoursDiff, 
        unit: hoursDiff === 1 ? t('time.hour') : t('time.hours')
      };
    }
    return { 
      value: `${hoursDiff}:${remainingMinutes.toString().padStart(2, '0')}`,
      unit: t('time.hours')
    };
  }
  
  return { 
    value: minutesDiff, 
    unit: minutesDiff === 1 ? t('time.minute') : t('time.minutes')
  };
});

// Helper computed property to get target audience name
const targetAudienceName = computed(() => {
  return activity.value?.target_audience?.target_audience_display_name || '';
});

const activeTab = ref('who');

const setActiveTab = (tab) => {
  activeTab.value = tab;
};

// Function to handle opening maps with dynamic loading
const openInMaps = async (event) => {
  // Prevent default link behavior
  event.preventDefault();
  
  try {
    // Load Google Maps API if needed
    await loadGoogleMaps();
    
    // Open the Google Maps URL
    const url = getGoogleMapsUrl.value;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  } catch (error) {
    console.error('Error loading Google Maps:', error);
    
    // Fallback: open the URL directly without loading the API
    const url = getGoogleMapsUrl.value;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingActivity.value = false;
    isLoadingParticipants.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchActivityDetails();
    setupViewForScrolling('.activity-detail-main');
  } catch (error) {
    console.error('Error loading activity details:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingActivity.value = false;
    isLoadingParticipants.value = false;
  }
});

onActivated(() => {
  setupViewForScrolling('.activity-detail-main');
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
        {{ t('screens.activityDetails') }}
      </h1>
      <div class="w-5"></div>
    </header>

    <!-- Skeleton Loading State -->
    <template v-if="isLoadingActivity">
      <!-- Fixed Header Skeleton -->
      <header class="fixed-header">
        <div class="skeleton-loader w-5 h-5 rounded"></div>
        <div class="skeleton-loader h-6 w-40 rounded"></div>
        <div class="w-5"></div>
      </header>

      <!-- Activity Header Skeleton -->
      <div class="activity-header">
        <!-- Image skeleton -->
        <div class="relative">
          <div class="h-48 w-full">
            <div class="skeleton-loader w-full h-full"></div>
          </div>
          
          <!-- Hobbies skeleton on top of image -->
          <div class="absolute top-0 left-0 right-0 p-3 bg-gradient-to-b from-black/30 to-transparent">
            <div class="flex flex-wrap gap-2">
              <div v-for="i in 3" :key="i" class="skeleton-loader h-6 w-16 rounded-full"></div>
            </div>
          </div>
          
          <!-- Telegram button skeleton -->
          <div class="absolute top-3 right-3">
            <div class="skeleton-loader w-9 h-9 rounded-full"></div>
          </div>
        </div>
        
        <!-- Title and description skeleton -->
        <div class="p-4">
          <div class="skeleton-loader h-6 w-3/4 rounded mb-3"></div>
          <div class="skeleton-loader h-4 w-full rounded mb-2"></div>
          <div class="skeleton-loader h-4 w-5/6 rounded"></div>
        </div>
      </div>

      <!-- Tabs Skeleton -->
      <div class="fixed-tabs">
        <div class="tab-container">
          <div class="tab-buttons flex">
            <div v-for="i in 4" :key="i" class="tab-button flex-1 py-3 px-4">
              <div class="skeleton-loader h-4 w-12 rounded mx-auto"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Content Skeleton -->
      <div class="scrollable-content">
        <div class="tab-panel">
          <div class="mb-6">
            <div class="flex justify-between items-center mb-4">
              <div class="skeleton-loader h-4 w-32 rounded"></div>
            </div>
            <div class="space-y-2">
              <div v-for="i in 4" :key="i" class="p-3 border rounded-lg border-gray-200/20">
                <div class="flex items-center gap-3">
                  <div class="skeleton-loader w-10 h-10 rounded-full"></div>
                  <div class="flex-1">
                    <div class="skeleton-loader h-4 w-24 rounded mb-1"></div>
                    <div class="skeleton-loader h-3 w-32 rounded"></div>
                  </div>
                  <div class="skeleton-loader w-16 h-6 rounded"></div>
                </div>
              </div>
            </div>
            <div class="mt-4">
              <div class="skeleton-loader w-full h-10 rounded-lg"></div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-else-if="error" class="error-container">
      {{ error }}
    </div>
    
    <div v-else-if="activity" class="content-container">
      <!-- Activity Image with Title and Description - Fixed -->
      <div class="activity-header">
        <!-- Card header with image -->
        <div class="relative">
          <div class="h-48 w-full bg-gradient-to-r from-accent/30 to-primary/30 flex items-center justify-center overflow-hidden">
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
              <CalendarDaysIcon class="w-16 h-16 text-white/50" />
            </div>
          </div>
          
          <!-- Hobbies/Interests positioned on top of the image -->
          <div 
            v-if="activity.hobbies?.length" 
            class="absolute top-0 left-0 right-0 p-3 bg-gradient-to-b from-black/70 to-transparent"
          >
            <div class="flex flex-wrap gap-2">
              <span
                v-for="hobby in visibleHobbies"
                :key="hobby"
                class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-accent/80 text-white border border-accent/20"
              >
                {{ hobby }}
              </span>
              <button
                v-if="hasMoreHobbies"
                @click="showAllHobbies = !showAllHobbies"
                class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/30 text-white"
              >
                <span>{{ showAllHobbies ? t('buttons.showLess') : `+${activity.hobbies.length - HOBBIES_TO_SHOW}` }}</span>
                <component :is="showAllHobbies ? ChevronUpIcon : ChevronDownIcon" class="w-3 h-3 ml-1" />
              </button>
            </div>
          </div>
          
          <!-- Telegram link positioned as floating button -->
          <a
            v-if="activity.telegram_invite_url"
            :href="activity.telegram_invite_url"
            target="_blank"
            rel="noopener noreferrer"
            class="absolute top-3 right-3 p-2 bg-white rounded-full shadow-md text-accent hover:bg-accent hover:text-white transition-all duration-300"
            @click.stop
          >
            <ChatBubbleLeftIcon class="w-5 h-5" />
          </a>
        </div>
        
        <!-- Card content -->
        <div class="p-4">
          <h2 class="text-xl font-bold text-primary mb-3">{{ activity.title }}</h2>
          <p v-if="activity.description" class="text-secondary text-sm">{{ activity.description }}</p>
        </div>
      </div>

      <!-- Tabs Navigation - Fixed -->
      <div class="fixed-tabs">
        <div class="tab-container">
          <div class="tab-buttons flex">
            <button 
              @click="setActiveTab('who')" 
              class="tab-button flex-1 py-3 px-4 text-center font-medium"
              :class="activeTab === 'who' ? 'active-tab' : 'inactive-tab'"
            >
              {{ t('tabs.who') || 'Who' }}
            </button>
            <button 
              @click="setActiveTab('general')" 
              class="tab-button flex-1 py-3 px-4 text-center font-medium"
              :class="activeTab === 'general' ? 'active-tab' : 'inactive-tab'"
            >
              {{ t('tabs.what') }}
            </button>
            <button 
              @click="setActiveTab('when')" 
              class="tab-button flex-1 py-3 px-4 text-center font-medium"
              :class="activeTab === 'when' ? 'active-tab' : 'inactive-tab'"
            >
              {{ t('tabs.when') || 'When' }}
            </button>
            <button 
              @click="setActiveTab('where')" 
              class="tab-button flex-1 py-3 px-4 text-center font-medium"
              :class="activeTab === 'where' ? 'active-tab' : 'inactive-tab'"
            >
              {{ t('tabs.where') || 'Where' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Scrollable Tab Content -->
      <div class="scrollable-content">
        <!-- Who Tab -->
        <div v-if="activeTab === 'who'" class="tab-panel">
          <!-- Assigned Beneficiaries -->
          <div class="mb-6">
            <div class="flex justify-between items-center mb-4">
              <span
                :class="[
                  'text-xs',
                  activity.limitedPlaces &&
                  activity.participants >= activity.capacity
                    ? 'text-red-500'
                    : 'text-secondary',
                ]"
              >
                {{
                  activity.limitedPlaces
                    ? `${activity.participants}/${activity.capacity} ${
                        activity.participants === 1
                          ? t('values.participant')
                          : t('values.participants')
                      }`
                    : `${activity.participants} ${
                        activity.participants === 1
                          ? t('values.participant')
                          : t('values.participants')
                      }`
                }}
              </span>
            </div>
            <!-- Participants skeleton loading -->
            <template v-if="isLoadingParticipants">
              <div class="space-y-2">
                <div v-for="i in 3" :key="i" class="p-3 border rounded-lg border-gray-200/20">
                  <div class="flex items-center gap-3">
                    <div class="skeleton-loader w-10 h-10 rounded-full"></div>
                    <div class="flex-1">
                      <div class="skeleton-loader h-4 w-24 rounded mb-1"></div>
                      <div class="skeleton-loader h-3 w-32 rounded"></div>
                    </div>
                    <div class="skeleton-loader w-16 h-6 rounded"></div>
                  </div>
                </div>
              </div>
            </template>

            <div v-else-if="participants.length === 0" class="text-center text-secondary text-sm py-4">
              {{ t('info.noActivityParticipants') }}
            </div>
            <div v-else class="space-y-2">
              <ActivityParticipant
                v-for="participant in sortedParticipants"
                :key="participant.id"
                :ref="(el) => setParticipantRef(el, participant.id)"
                :participant="{
                  id: participant.id,
                  name: participant.name,
                  nickname: participant.nickname,
                  status: participant.status?.name || 'Recommended',
                  statusDisplayName:
                    participant.status?.display_name || 'Pending',
                  beneficiaryActivityId: participant.id,
                  age: participant.age || 'N/A',
                  gender: participant.gender || 'Not specified',
                  telegram_invite_url: participant.telegram_invite_url || null,
                  image_url: participant.image_url || null,
                }"
                @close-other-menus="handleCloseOtherMenus"
                @update-status="updateParticipantStatus"
              />
            </div>
            <div class="mt-4 space-y-2">
              <button
                v-if="can('action.joinActivity')"
                @click="joinCurrentUser"
                class="w-full bg-accent text-white py-2 rounded-lg text-base font-medium flex items-center justify-center gap-2"
              >
                <UsersIcon class="w-5 h-5" />
                {{ t('buttons.join') || 'Join' }}
              </button>
              <button
                v-if="can('action.recommendActivity')"
                @click="openJoinModal"
                class="w-full bg-accent text-white py-2 rounded-lg text-base font-medium flex items-center justify-center gap-2"
              >
                <UsersIcon class="w-5 h-5" />
                {{ t('buttons.recommendActivity') }}
              </button>
              <button
                v-if="can('action.manageAttendance') && activity?.is_organizer"
                @click="openAttendanceModal"
                class="w-full bg-accent text-white py-2 rounded-lg text-base font-medium flex items-center justify-center gap-2"
              >
                <UsersIcon class="w-5 h-5" />
                {{ t('buttons.manageAttendance') || 'Manage attendance' }}
              </button>
            </div>
          </div>
        </div>

        <!-- General Info Tab -->
        <div v-if="activeTab === 'general'" class="tab-panel">
          <!-- General Information -->
          <div class="mb-6">
            <!-- General tab skeleton loading -->
            <template v-if="isLoadingActivity">
              <div class="space-y-1">
                <div v-for="i in 6" :key="i" class="detail-item">
                  <div class="skeleton-loader h-3 w-20 rounded"></div>
                  <div class="skeleton-loader h-3 w-32 rounded"></div>
                </div>
              </div>
            </template>

            <div v-else class="space-y-1">
              <div v-if="targetAudienceName" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.targetAudience')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  targetAudienceName
                }}</span>
              </div>

              <div v-if="activity.activity_description" class="py-3 border-b border-gray-200/20">
                <span class="text-primary text-xs block mb-2">{{
                  t('fields.description')
                }}</span>
                <div class="text-secondary text-sm leading-relaxed">
                  {{ activity.activity_description }}
                </div>
              </div>

              <div v-if="activity.volunteer" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.volunteer')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  activity.volunteer.volunteer_nickname
                }}</span>
              </div>

              <div v-if="activity.activityNotes" class="py-3 border-b border-gray-200/20">
                <span class="text-primary text-xs block mb-2">{{
                  t('fields.observations')
                }}</span>
                <div class="text-secondary text-sm leading-relaxed">
                  {{ activity.activityNotes }}
                </div>
              </div>

              <!-- Contact Information integrated here -->
              <div v-if="activity.contactEmail" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.email')
                }}</span>
                <a
                  :href="`mailto:${activity.contactEmail}`"
                  class="text-accent text-xs underline text-right flex-1 pl-4 break-all"
                >
                  {{ activity.contactEmail }}
                </a>
              </div>

              <div v-if="activity.contactPhone" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.phone')
                }}</span>
                <a
                  :href="`tel:${activity.contactPhone}`"
                  class="text-accent text-xs underline text-right flex-1 pl-4"
                >
                  {{ activity.contactPhone }}
                </a>
              </div>

              <div v-if="activity.activityUrl" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.website')
                }}</span>
                <a
                  :href="activity.activityUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-accent text-xs underline text-right flex-1 pl-4 break-all"
                >
                  {{ activity.activityUrl }}
                </a>
              </div>

              <!-- New Activity-Specific Fields -->
              <div v-if="activity.movie_or_play" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.movieOrPlay')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  activity.movie_or_play
                }}</span>
              </div>

              <div v-if="activity.starting_point" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.startingPoint')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  activity.starting_point
                }}</span>
              </div>

              <div v-if="activity.destination_point" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.destinationPoint')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  activity.destination_point
                }}</span>
              </div>

              <div v-if="activity.cost" class="detail-item">
                <span class="text-primary text-xs min-w-[100px]">{{
                  t('fields.cost')
                }}</span>
                <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                  `€${parseFloat(activity.cost).toFixed(2).replace('.', ',')}`
                }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- When Tab -->
        <div v-if="activeTab === 'when'" class="tab-panel">
          <!-- When tab skeleton loading -->
          <template v-if="isLoadingActivity">
            <div class="space-y-1">
              <div v-for="i in 4" :key="i" class="detail-item">
                <div class="skeleton-loader h-3 w-16 rounded"></div>
                <div class="skeleton-loader h-3 w-28 rounded"></div>
              </div>
            </div>
          </template>

          <div v-else class="space-y-1">
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.date')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">
                {{ activity.startDate ? format(new Date(activity.startDate), 'dd-MM-yyyy') : '' }}
              </span>
            </div>

            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.time')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">
                {{ activity.startDate ? format(new Date(activity.startDate), 'HH:mm') : '' }}
                {{ activity.endDate ? `- ${format(new Date(activity.endDate), 'HH:mm')}` : '' }}
              </span>
            </div>

            <div v-if="activityDuration" class="detail-item">
              <span class="text-primary text-xs min-w-[100px] flex items-center">
                <ClockIcon class="w-4 h-4 mr-1" />
                {{ t('fields.duration') }}
              </span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">
                {{ activityDuration.value }} {{ activityDuration.unit }}
              </span>
            </div>
            
          </div>
        </div>

        <!-- Where Tab -->
        <div v-if="activeTab === 'where'" class="tab-panel">
          <!-- Where tab skeleton loading -->
          <template v-if="isLoadingActivity">
            <div class="space-y-1">
              <div v-for="i in 5" :key="i" class="detail-item">
                <div class="skeleton-loader h-3 w-20 rounded"></div>
                <div class="skeleton-loader h-3 w-32 rounded"></div>
              </div>
              <div class="mt-4">
                <div class="skeleton-loader w-full h-10 rounded-lg"></div>
              </div>
            </div>
          </template>

          <div v-else class="space-y-1">
            <div v-if="activity.communityAgent" class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.communityAgent')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                activity.communityAgent
              }}</span>
            </div>
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.municipality')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                activity.municipality
              }}</span>
            </div>
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.address')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                activity.address
              }}</span>
            </div>

            <div v-if="activity.addressLine2" class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.addressLine2', 'Address 2')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                activity.addressLine2
              }}</span>
            </div>

            <div v-if="activity.zipCode" class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.zipCode')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                activity.zipCode
              }}</span>
            </div>
            
                        <!-- Get Directions Button -->
            <div class="mt-4">
              <button
                @click="openInMaps"
                class="w-full bg-accent hover:bg-accent/90 text-white py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <MapPinIcon class="w-5 h-5" />
                {{ t('buttons.getDirections') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Join Modal -->
    <div
      v-if="showJoinModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    >
      <div class="bg-card-background rounded-lg p-4 w-11/12 max-w-md max-h-[85vh] overflow-y-auto">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-bold text-primary">
            {{ t('dialogs.selectBeneficiary') }}
          </h3>
          <button @click="closeJoinModal" class="text-secondary">
            <XMarkIcon class="w-6 h-6" />
          </button>
        </div>

        <div class="space-y-4">
          <div class="mt-2">
            <div class="flex justify-between items-center mb-3">
              <h4 class="text-sm font-medium text-primary">{{ t('fields.beneficiaries') }}</h4>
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
                        size="w-8 h-8"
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
            @click="joinActivity"
            :disabled="selectedBeneficiaries.length === 0"
            :class="[
              'w-full py-2 rounded-lg text-white',
              selectedBeneficiaries.length > 0 
                ? 'bg-accent hover:bg-accent/90 cursor-pointer' 
                : 'bg-gray-400 cursor-not-allowed'
            ]"
          >
            {{ t('buttons.recommend') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Attendance Modal -->
    <div
      v-if="showAttendanceModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
    >
      <div class="bg-card-background rounded-lg p-4 w-11/12 max-w-md max-h-[85vh] overflow-y-auto">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-bold text-primary">
            {{ t('dialogs.manageAttendance') || 'Manage attendance' }}
          </h3>
          <button @click="closeAttendanceModal" class="text-secondary">
            <XMarkIcon class="w-6 h-6" />
          </button>
        </div>

        <div class="space-y-2">
          <div v-if="confirmedAttendanceParticipants.length === 0" class="py-4 text-center text-secondary">
            {{ t('info.noActivityParticipants') }}
          </div>
          <div v-else class="rounded-lg border border-divider bg-app-background p-2 space-y-2 max-h-[60vh] overflow-y-auto">
            <div
              v-for="p in confirmedAttendanceParticipants"
              :key="p.id"
              class="flex items-center justify-between p-2 rounded-lg hover:bg-app-background/80 transition-colors"
            >
              <div class="flex items-center gap-3">
                <UserAvatar 
                  :user-image="p.image_url" 
                  :fallback-name="p.nickname || p.name"
                  size="w-8 h-8"
                />
                <div class="flex flex-col">
                  <span class="text-sm text-primary">{{ p.nickname || p.name }}</span>
                  <span class="text-xs text-secondary">{{ p.statusDisplayName }}</span>
                </div>
              </div>
              <div class="ml-2">
                <select
                  class="text-sm bg-card-background text-primary border border-divider rounded px-2 py-1"
                  :disabled="attendanceSaving[p.id]"
                  :value="p.attendance_status"
                  @change="(e) => handleAttendanceChange(p.id, e.target.value)"
                >
                  <option
                    v-for="opt in attendanceOptions"
                    :key="opt.id"
                    :value="opt.id"
                  >
                    {{ opt.label }}
                  </option>
                </select>
              </div>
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

.activity-header {
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  background-color: var(--card-background);
  z-index: 20;
}

.fixed-tabs {
  position: fixed;
  top: 290px; /* Header height + activity header height */
  left: 0;
  right: 0;
  height: 48px;
  display: flex;
  background-color: var(--card-background);
  border-bottom: 1px solid var(--divider-color);
  z-index: 20;
  padding: 0 1rem;
}

.tab-container {
  background-color: var(--card-background);
  border-radius: 0.5rem;
  overflow: hidden;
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

.scrollable-content {
  position: absolute;
  top: 338px; /* Header + activity header + tabs height */
  left: 0;
  right: 0;
  bottom: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0;
  padding-bottom: 5rem; /* Add extra padding at the bottom for better UX */
}

.tab-panel {
  background-color: var(--card-background);
  padding: 1rem;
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

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--divider-color);
  border-top: 3px solid var(--accent-color);
  border-radius: 50%;
  margin: 20px auto;
  animation: spin 1s linear infinite;
}

.custom-scrollbar {
  scrollbar-width: thin;
  scrollbar-color: var(--text-secondary) transparent;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 2px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: var(--text-secondary);
  border-radius: 2px;
}

/* Hide scrollbar arrows in WebKit browsers */
.custom-scrollbar::-webkit-scrollbar-button {
  display: none;
}

/* Font size adjustments for mobile readability */
.text-xs { font-size: 1rem; }      /* 16px */
.text-sm { font-size: 1.125rem; }  /* 18px */
.text-base { font-size: 1.25rem; } /* 20px */
.text-lg { font-size: 1.5rem; }    /* 24px */

/* Card title styling for better prominence */
.card-title {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--accent-color);
  padding-bottom: 10px;
  margin-bottom: 15px;
  border-bottom: 2px solid var(--accent-color);
  text-align: left;
  width: 100%;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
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
