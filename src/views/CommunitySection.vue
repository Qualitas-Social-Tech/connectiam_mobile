<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { beneficiaryService } from '../services/beneficiaryService';
import { volunteerService } from '../services/volunteerService';
import { communityAgentService } from '../services/communityAgentService';
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline';
import UserTypeFilter from '../components/UserTypeFilter.vue';
import UserCard from '../components/UserCard.vue';
import { useI18n } from 'vue-i18n';
import { useRouter, useRoute } from 'vue-router';
import UserAvatar from '../components/common/UserAvatar.vue';
import { useUIPolicy } from '../composables/useUIPolicy';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const { can } = useUIPolicy();

const users = ref([]);
const communityAgents = ref([]);
const loading = ref(true);
const loadingAgents = ref(true);
const error = ref(null);
const errorAgents = ref(null);

// Loading states for skeleton placeholders
const isLoadingUsers = ref(true);
const isLoadingAgents = ref(true);
const searchQuery = ref('');
const selectedType = ref('beneficiary');

const filteredUsers = computed(() => {
  if (selectedType.value === 'community') {
    return [];
  }

  let filtered = users.value;

  // First sort all users alphabetically
  filtered.sort((a, b) => a.name.localeCompare(b.name));

  // Filter by selected type
  filtered = filtered.filter((user) => user.type === selectedType.value);

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query)
    );
  }

  return filtered;
});

const filteredAgents = computed(() => {
  if (selectedType.value !== 'community') {
    return [];
  }

  let filtered = communityAgents.value;

  // Apply search filter
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = [...filtered].filter(
      (agent) =>
        (agent.display_name?.toLowerCase() || '').includes(query) ||
        (agent.name?.toLowerCase() || '').includes(query)
    );
  }

  return filtered;
});

const fetchUsers = async () => {
  try {
    loading.value = true;
    isLoadingUsers.value = true;
    error.value = null;

    const beneficiariesResponse = await beneficiaryService.getBeneficiaries();
    // Only fetch volunteers if the current role can view the volunteer tab
    let volunteersResponse = { error: null, data: [] };
    if (can('action.viewVolunteerTab')) {
      volunteersResponse = await volunteerService.getVolunteers();
    }

  
    if (beneficiariesResponse.error || volunteersResponse.error) {
      error.value = beneficiariesResponse.error || volunteersResponse.error;
      return;
    }

    users.value = [
      ...(beneficiariesResponse.data || []),
      ...(volunteersResponse.data || []),
    ];
  } catch (err) {
    error.value = 'Failed to load users. Please try again later.';
  } finally {
    loading.value = false;
    isLoadingUsers.value = false;
  }
};

const fetchCommunityAgents = async () => {
  try {
    loadingAgents.value = true;
    isLoadingAgents.value = true;
    errorAgents.value = null;

    const response = await communityAgentService.getCommunityAgents();

    if (response.error) {
      errorAgents.value = response.error;
      return;
    }

    if (response.data) {
      communityAgents.value = response.data;
    } else {
      communityAgents.value = [];
    }
  } catch (err) {
    errorAgents.value = 'Failed to load community agents';
    console.error('Error fetching community agents:', err);
  } finally {
    loadingAgents.value = false;
    isLoadingAgents.value = false;
  }
};

const navigateToAgentDetails = (agentId) => {
  router.push(`/community/${agentId}`);
};

const handleTypeChange = (type) => {
  if (type === 'community') {
    selectedType.value = 'community';
    if (communityAgents.value.length === 0) {
      isLoadingAgents.value = true;
      fetchCommunityAgents();
    }
    return;
  }
  if (type === 'volunteer' && !can('action.viewVolunteerTab')) {
    // If volunteer tab is disallowed, redirect to beneficiaries
    selectedType.value = 'beneficiary';
    return;
  }
  selectedType.value = type;
  if (type === 'community' && communityAgents.value.length === 0) {
    isLoadingAgents.value = true;
    fetchCommunityAgents();
  }
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingUsers.value = false;
    isLoadingAgents.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchUsers();
    // Check if we should show community tab
    if (route.query.tab === 'community') {
      handleTypeChange('community');
    }
  } catch (error) {
    console.error('Error loading community data:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingUsers.value = false;
    if (route.query.tab !== 'community') {
      isLoadingAgents.value = false;
    }
  }
});

watch(() => route.query.tab, (newValue) => {
  if (newValue === 'community') {
    handleTypeChange('community');
  }
});
</script>

<template>
  <div class="page-container">
    <!-- Fixed header with search and tabs in one card -->
    <div class="fixed-header">
      <div class="header-card">
        <!-- Search filter -->
        <div class="search-section">
          <label class="block text-primary text-sm mb-2">
            {{ selectedType === 'community' ? t('filters.filterAgentName') : t('filters.filterUserNickname') }}
          </label>
          <div class="relative">
            <MagnifyingGlassIcon
              class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary"
            />
            <input
              type="text"
              v-model="searchQuery"
              @input="($event) => (searchQuery = $event.target.value)"
              :placeholder="selectedType === 'community' ? t('filters.searchboxAgents') : t('filters.searchboxUsers')"
              class="w-full bg-app-background text-primary rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
        
        <!-- Tabs directly below search -->
        <div class="tabs-section">
          <UserTypeFilter 
            v-model:selectedType="selectedType" 
            @update:selectedType="handleTypeChange"
          />
        </div>
        
        <!-- Content area - inside the same card -->
        <div class="content-section">
          <!-- Users Content -->
          <div v-if="selectedType !== 'community'">
            <!-- Skeleton Loading State -->
            <template v-if="isLoadingUsers">
              <div class="divide-y divide-divider">
                <UserCard 
                  v-for="index in 8" 
                  :key="`user-skeleton-${index}`"
                  :is-loading="true"
                />
              </div>
            </template>

            <!-- Error State -->
            <div v-else-if="error" class="text-red-500 py-4">
              {{ error }}
            </div>

            <!-- Users List -->
            <div v-else-if="filteredUsers.length > 0" class="divide-y divide-divider">
              <UserCard v-for="user in filteredUsers" :key="user.id" :user="user" />
            </div>

            <!-- Empty State -->
            <div v-else class="text-center text-secondary py-4">
              <p>{{ t('info.noUsersFound') }}</p>
            </div>
          </div>

          <!-- Community Content -->
          <div v-else>
            <!-- Skeleton Loading State -->
            <template v-if="isLoadingAgents">
              <div class="divide-y divide-divider">
                <div
                  v-for="index in 6"
                  :key="`agent-skeleton-${index}`"
                  class="p-4 flex items-center gap-4"
                >
                  <div class="flex-shrink-0">
                    <div class="skeleton-loader w-12 h-12 rounded-full"></div>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="skeleton-loader h-5 w-32 rounded mb-2"></div>
                    <div class="skeleton-loader h-4 w-24 rounded"></div>
                  </div>
                </div>
              </div>
            </template>

            <!-- Error State -->
            <div v-else-if="errorAgents" class="text-red-500 py-4">
              {{ errorAgents }}
            </div>

            <!-- Empty State -->
            <div
              v-else-if="filteredAgents.length === 0"
              class="text-center text-secondary py-4"
            >
              <p>{{ t('info.noAgentsFound') }}</p>
            </div>

            <!-- Community Agents List -->
            <div v-else class="divide-y divide-divider">
              <div
                v-for="agent in filteredAgents"
                :key="agent.name"
                class="p-4 flex items-center gap-4 cursor-pointer hover:bg-app-background/50"
                @click="navigateToAgentDetails(agent.name)"
              >
                <div class="flex-shrink-0">
                  <UserAvatar 
                    :user-image="agent.image_url" 
                    :fallback-name="agent.display_name || agent.name"
                    size="w-12 h-12"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <h3 class="text-base font-medium text-primary mb-1">
                    {{ agent.display_name || agent.name }}
                  </h3>
                  <div v-if="agent.municipality" class="text-sm text-secondary">
                    {{
                      agent.municipality.municipality_display_name ||
                      agent.municipality.municipality_name
                    }}
                  </div>
                  <div v-else class="text-sm text-secondary">
                    {{ t('info.municipalityNotSpecified') }}
                  </div>
                </div>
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
  bottom: 0;
  padding: 1rem;
  background-color: var(--app-background);
  z-index: 30;
  display: flex;
  flex-direction: column;
}

.header-card {
  background-color: var(--card-background);
  border-radius: 0.5rem;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  max-height: calc(100% - 2rem);
}

.search-section {
  padding: 1rem 1rem 0.5rem 1rem;
  flex-shrink: 0;
}

.tabs-section {
  padding-top: 0;
  flex-shrink: 0;
}

.content-section {
  flex-grow: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 5rem; /* Add extra padding at the bottom for better UX */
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