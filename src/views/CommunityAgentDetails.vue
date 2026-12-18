<script setup>
import { ref, onMounted, onActivated } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeftIcon } from '@heroicons/vue/24/outline';
import { communityAgentService } from '../services/communityAgentService';
import { useI18n } from 'vue-i18n';
import { setupViewForScrolling } from '../utils/scrollFix';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';

const { t } = useI18n();

const props = defineProps({
  id: {
    type: String,
    required: true,
  },
});

const router = useRouter();
const agent = ref(null);
const loading = ref(true);
const error = ref(null);

// Loading state for skeleton placeholders
const isLoadingAgent = ref(true);

// Use authenticated image for community agent avatar
const agentImageUrl = ref(null);
const { imageUri: authenticatedAgentImageUri, isLoading: agentImageLoading, error: agentImageError } = useAuthenticatedImage(agentImageUrl);

const goBack = () => {
  router.back();
};

const fetchAgentDetails = async () => {
  try {
    loading.value = true;
    isLoadingAgent.value = true;
    error.value = null;

    const response = await communityAgentService.getCommunityAgentById(
      props.id
    );

    if (response.error) {
      error.value = response.error;
      return;
    }

    agent.value = response.data;

    if (!agent.value) {
      error.value = 'Community agent not found';
    } else {
      // Set the agent image URL for authentication
      agentImageUrl.value = agent.value.image_url;
    }
  } catch (err) {
    error.value = 'Failed to load community agent details';
    console.error('Error fetching community agent details:', err);
  } finally {
    loading.value = false;
    isLoadingAgent.value = false;
  }
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingAgent.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchAgentDetails();
    setupViewForScrolling('.community-agent-detail-main');
  } catch (error) {
    console.error('Error loading community agent details:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingAgent.value = false;
  }
});

onActivated(() => {
  setupViewForScrolling('.community-agent-detail-main');
});
</script>

<template>
  <div class="min-h-screen flex flex-col bg-app-background">
    <header
      class="bg-card-background px-4 py-3 flex items-center justify-between sticky top-0 z-10"
    >
      <button @click="goBack" class="flex items-center text-secondary">
        <ArrowLeftIcon class="w-5 h-5" />
      </button>
      <h1 class="text-xl font-bold text-primary">
        {{ t('screens.communityAgentDetails') }}
      </h1>
      <div class="w-5"></div>
    </header>

    <main class="community-agent-detail-main view-content">
      <!-- Skeleton Loading State -->
      <template v-if="isLoadingAgent">
        <div class="space-y-4 mx-4 mt-4 pb-16">
          <!-- Agent Image with Name and Description Skeleton -->
          <div class="bg-card-background rounded-lg overflow-hidden p-4">
            <div class="flex flex-col items-center my-2">
              <div class="skeleton-loader w-24 h-24 rounded-full border-2 border-accent"></div>
              <div class="skeleton-loader h-6 w-32 rounded mt-3 mb-1"></div>
              <div class="skeleton-loader h-4 w-48 rounded"></div>
            </div>
          </div>
          
          <!-- General Information Skeleton -->
          <div class="bg-card-background rounded-lg overflow-hidden p-4">
            <div class="skeleton-loader h-6 w-40 rounded mb-4"></div>
            <div class="space-y-1">
              <div v-for="i in 3" :key="i" class="detail-item">
                <div class="skeleton-loader h-4 w-24 rounded"></div>
                <div class="skeleton-loader h-4 w-32 rounded"></div>
              </div>
              
              <!-- Services skeleton -->
              <div class="px-4 py-2">
                <div class="skeleton-loader h-4 w-20 rounded mb-2"></div>
                <div class="flex flex-wrap gap-2">
                  <div v-for="j in 4" :key="j" class="skeleton-loader h-6 w-16 rounded-full"></div>
                </div>
              </div>
              
              <!-- Resources skeleton -->
              <div class="px-4 py-2">
                <div class="skeleton-loader h-4 w-20 rounded mb-2"></div>
                <div class="flex flex-wrap gap-2">
                  <div v-for="j in 3" :key="j" class="skeleton-loader h-6 w-20 rounded-full"></div>
                </div>
              </div>
              
              <!-- Contact volunteer skeleton -->
              <div class="detail-item">
                <div class="skeleton-loader h-4 w-24 rounded"></div>
                <div class="skeleton-loader h-4 w-28 rounded"></div>
              </div>
            </div>
          </div>

          <!-- Contact Information & Location Skeleton -->
          <div class="bg-card-background rounded-lg overflow-hidden p-4">
            <div class="skeleton-loader h-6 w-40 rounded mb-4"></div>
            <div class="space-y-1">
              <div v-for="i in 5" :key="i" class="detail-item">
                <div class="skeleton-loader h-4 w-20 rounded"></div>
                <div class="skeleton-loader h-4 w-36 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else-if="error" class="p-4 text-red-500 text-center">
        {{ error }}
      </div>

      <div v-else-if="agent" class="space-y-4 mx-4 mt-4 pb-16">
        <!-- Agent Image with Name and Description -->
        <div class="bg-card-background rounded-lg overflow-hidden p-4">
          <div class="flex flex-col items-center my-2">
            <div class="w-24 h-24 rounded-full bg-accent flex items-center justify-center overflow-hidden border-2 border-accent">
              <!-- Authenticated agent image -->
              <img v-if="authenticatedAgentImageUri" :src="authenticatedAgentImageUri" alt="Agent image" class="w-full h-full object-cover" />
              <!-- Fallback to initials (shown during loading, error, or no image) -->
              <span v-else class="text-xl text-white font-medium">{{
                agent.display_name ? agent.display_name.substring(0, 2).toUpperCase() : 'CA'
              }}</span>
            </div>
            <h2 class="text-primary font-bold text-lg mt-3 mb-1">{{ agent.display_name }}</h2>
            <p v-if="agent.description" class="text-secondary text-sm text-center max-w-md">{{ agent.description }}</p>
          </div>
        </div>
        
        <!-- General Information -->
        <div class="bg-card-background rounded-lg overflow-hidden p-4">
          <h4 class="card-title">
            {{ t('cards.generalInformation') }}
          </h4>
          <div class="space-y-1">
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.agentType')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                agent.agent_type?.type_display_name
              }}</span>
            </div>
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.contributionType')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                agent.contribution_type
              }}</span>
            </div>

            <!-- Services -->
            <div v-if="agent.services_list?.length" class="px-4 py-2">
              <span class="text-primary text-xs min-w-[100px] block mb-2">{{
                t('fields.services')
              }}</span>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="service in agent.services_list"
                  :key="service"
                  class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                >
                  {{ service }}
                </span>
              </div>
            </div>

            <!-- Resources -->
            <div v-if="agent.resources_list?.length" class="px-4 py-2">
              <span class="text-primary text-xs min-w-[100px] block mb-2">{{
                t('fields.resources')
              }}</span>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="resource in agent.resources_list"
                  :key="resource"
                  class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
                >
                  {{ resource }}
                </span>
              </div>
            </div>
            
            <!-- Contact Volunteer (moved to bottom) -->
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.contactVolunteer')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                agent.responsible_volunteer?.volunteer_nickname || t('values.none')
              }}</span>
            </div>
          </div>
        </div>

        <!-- Contact Information & Location (Combined) -->
        <div class="bg-card-background rounded-lg overflow-hidden p-4">
          <h4 class="card-title">
            {{ t('cards.contactInformation') }}
          </h4>
          <div class="space-y-1">
            <!-- Location Information -->
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{ t('fields.address') }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{ agent.phys_address }}</span>
            </div>
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{
                t('fields.municipality')
              }}</span>
              <span class="text-secondary text-xs text-right flex-1 pl-4">{{
                agent.municipality?.municipality_display_name
              }}</span>
            </div>
            
            <!-- Contact Information -->
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{ t('fields.email') }}</span>
              <span v-if="!agent.email_address" class="text-secondary text-xs text-right flex-1 pl-4">{{
                t('values.notProvided')
              }}</span>
              <a 
                v-else 
                :href="`mailto:${agent.email_address}`"
                class="text-secondary text-xs text-right flex-1 pl-4 underline"
              >
                {{ agent.email_address }}
              </a>
            </div>
            <div class="detail-item">
              <span class="text-primary text-xs min-w-[100px]">{{ t('fields.phone') }}</span>
              <span v-if="!agent.phone_number" class="text-secondary text-xs text-right flex-1 pl-4">{{ 
                t('values.notProvided') 
              }}</span>
              <a 
                v-else 
                :href="`tel:${agent.phone_number}`"
                class="text-secondary text-xs text-right flex-1 pl-4 underline"
              >
                {{ agent.phone_number }}
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.detail-item {
  @apply px-4 py-1 flex justify-between items-start;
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

.min-h-screen {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.community-agent-detail-main {
  flex: 1;
  overflow-y: auto !important;
  -webkit-overflow-scrolling: touch;
  height: calc(100vh - 60px);
  position: relative;
  display: block;
  padding-bottom: 20px;
}

/* Remove these static styles as they will be handled by the scrollFix utility */
:deep(html), :deep(body) {
  height: 100%;
  overflow: hidden;
}

main {
  height: auto;
  overflow-y: visible;
}
</style>