<script setup>
import { ref, onMounted } from 'vue';
import { surveyService } from '../services/surveyService';
import SurveyCard from '../components/SurveyCard.vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const loading = ref(true);
const error = ref(null);
const availableSurveys = ref([]);

// Loading state for skeleton placeholders
const isLoadingSurveys = ref(true);

const fetchSurveys = async () => {
  try {
    loading.value = true;
    isLoadingSurveys.value = true;
    error.value = null;

    // Fetch all available surveys
    const response = await surveyService.getAllAvailableSurveys();

    if (response.error) {
      error.value = response.error;
      return;
    }

    availableSurveys.value = response.data || [];
  } catch (err) {
    error.value = 'Failed to load surveys';
    console.error('Error fetching surveys:', err);
  } finally {
    loading.value = false;
    isLoadingSurveys.value = false;
  }
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingSurveys.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchSurveys();
  } catch (error) {
    console.error('Error loading surveys:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingSurveys.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen">
    <main class="pt-4 pb-32">
      <!-- Skeleton Loading State -->
      <template v-if="isLoadingSurveys">
        <div class="space-y-4 mx-4">
          <div class="bg-card-background rounded-lg overflow-hidden">
            <div class="p-4">
              <div class="skeleton-loader h-5 w-40 rounded mb-4"></div>
              <div class="space-y-4">
                <SurveyCard
                  v-for="index in 5"
                  :key="`survey-skeleton-${index}`"
                  :is-loading="true"
                  type="candidate"
                />
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else-if="error" class="p-4 text-center text-red-500">
        {{ error }}
      </div>

      <div v-else class="space-y-4 mx-4">
        <!-- Available Surveys -->
        <div class="bg-card-background rounded-lg overflow-hidden">
          <div class="p-4">
            <h4 class="text-primary font-medium mb-4">
              {{ t('cards.availableSurveys') }}
            </h4>
            <div
              v-if="availableSurveys.length === 0"
              class="text-center text-secondary text-sm py-4"
            >
              {{ t('info.noAvailableSurveys') }}
            </div>
            <div class="space-y-4">
              <SurveyCard
                v-for="survey in availableSurveys"
                :key="survey.name"
                :survey="survey"
                type="candidate"
                @refresh="fetchSurveys"
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.min-h-screen {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

main {
  flex: 1;
  padding-bottom: 70px;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(0, 0, 0, 0.1);
  border-top-color: var(--accent-color);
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
