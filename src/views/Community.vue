<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { communityAgentService } from '../services/communityAgentService';
import { hobbyService } from '../services/hobbyService';
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline';
import { useI18n } from 'vue-i18n';
import UserAvatar from '../components/common/UserAvatar.vue';

const { t } = useI18n();

const communityAgents = ref([]);
const router = useRouter();
const loading = ref(true);
const error = ref(null);

const searchQuery = ref('');
const municipalityQuery = ref('');

const filteredAgents = computed(
  () => {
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

    // Apply municipality filter
    if (municipalityQuery.value) {
      const query = municipalityQuery.value.toLowerCase();
      filtered = [...filtered].filter(
        (agent) =>
          (
            agent.municipality?.municipality_display_name?.toLowerCase() || ''
          ).includes(query) ||
          (agent.municipality?.municipality_name?.toLowerCase() || '').includes(
            query
          )
      );
    }

    return filtered;
  },
  { immediate: true }
);

const fetchCommunityAgents = async () => {
  try {
    loading.value = true;
    error.value = null;

    const response = await communityAgentService.getCommunityAgents();

    if (response.error) {
      error.value = response.error;
      return;
    }

    if (response.data) {
      communityAgents.value = response.data;
    } else {
      communityAgents.value = [];
    }
  } catch (err) {
    error.value = 'Failed to load community agents';
    console.error('Error fetching community agents:', err);
  } finally {
    loading.value = false;
  }
};

const navigateToDetails = (agentId) => {
  router.push(`/community/${agentId}`);
};

onMounted(() => {
  fetchCommunityAgents();
});
</script>

<template>
  <div class="min-h-screen">
    <main class="pb-16 pt-4">
      <!-- Filters Section -->
      <div class="filters-section bg-card-background rounded-lg p-4 mx-4 mb-4">
        <!-- Search Bar -->
        <div class="relative mb-4">
          <label class="block text-primary text-sm mb-2">{{
            t('filters.filterAgentName')
          }}</label>
          <div class="relative">
            <MagnifyingGlassIcon
              class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary"
            />
            <input
              type="text"
              v-model="searchQuery"
              @input="($event) => (searchQuery = $event.target.value)"
              :placeholder="t('filters.searchboxAgents')"
              class="w-full bg-app-background text-primary rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>

        <!-- Filters Row -->
        <div class="grid grid-cols-1 gap-4">
          <!-- Municipality Search -->
          <div>
            <label class="block text-primary text-sm mb-2">{{
              t('filters.filterMunicipality')
            }}</label>
            <div class="relative">
              <MagnifyingGlassIcon
                class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary"
              />
              <input
                type="text"
                v-model="municipalityQuery"
                @input="($event) => (municipalityQuery = $event.target.value)"
                :placeholder="t('filters.searchboxMunicipalities')"
                class="w-full bg-app-background text-primary rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Community Agents List -->
      <div v-if="loading" class="p-4 text-center text-secondary">
        <div class="spinner"></div>
        <p>{{ t('info.loadingAgents') }}</p>
      </div>

      <div v-else-if="error" class="p-4 text-center text-red-500">
        {{ error }}
      </div>

      <div
        v-else-if="filteredAgents.length === 0"
        class="p-4 text-center text-secondary"
      >
        <p>{{ t('info.noAgentsFound') }}</p>
      </div>

      <div v-else class="space-y-4">
        <div
          v-for="agent in filteredAgents"
          :key="agent.name"
          class="activity-card bg-card-background rounded-lg p-4 mb-4 mx-4 flex items-center gap-4 cursor-pointer"
          @click="navigateToDetails(agent.name)"
        >
          <div class="flex-shrink-0">
            <UserAvatar 
              :user-image="agent.image_url" 
              :fallback-name="agent.display_name || agent.name"
              size="w-14 h-14"
            />
          </div>
          <div class="flex-1 min-w-0">
          <h3 class="text-base font-medium text-primary mb-2">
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
    </main>
  </div>
</template>

<style scoped>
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
</style>
