<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ArrowLeftIcon } from '@heroicons/vue/24/outline';
import { surveyService } from '../services/surveyService';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();

const props = defineProps({
  surveyId: {
    type: String,
    required: true,
  },
});

const router = useRouter();
const survey = ref(null);
const loading = ref(true);
const error = ref(null);

// Loading state for skeleton placeholders
const isLoadingSurvey = ref(true);

const goBack = () => {
  router.back();
};

const fetchSurveyDetails = async () => {
  try {
    loading.value = true;
    isLoadingSurvey.value = true;
    error.value = null;

    // Get survey details using the method for global surveys
    const response = await surveyService.getSurveyById(props.surveyId);

    if (response.error) {
      error.value = response.error;
      return;
    }

    survey.value = response.data;

    if (!survey.value) {
      error.value = 'Survey not found';
    }
  } catch (err) {
    error.value = 'Failed to load survey details';
    console.error('Error fetching survey details:', err);
  } finally {
    loading.value = false;
    isLoadingSurvey.value = false;
  }
};

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingSurvey.value = false;
  }, 10000); // 10 second timeout

  try {
    await fetchSurveyDetails();
  } catch (error) {
    console.error('Error loading survey details:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingSurvey.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen">
    <header
      class="bg-card-background px-4 py-3 flex items-center justify-between sticky top-0 z-10 mb-4"
    >
      <button @click="goBack" class="flex items-center text-secondary">
        <ArrowLeftIcon class="w-5 h-5 mr-2" />
      </button>
      <h1 class="text-xl font-bold text-primary">
        {{ t('screens.surveyDetails') }}
      </h1>
      <div class="w-6"></div>
    </header>

    <main class="pb-32">
      <!-- Skeleton Loading State -->
      <template v-if="isLoadingSurvey">
        <div class="space-y-4 mx-4">
          <!-- Survey Title Skeleton -->
          <div class="bg-card-background rounded-lg overflow-hidden p-4">
            <div class="skeleton-loader h-6 w-3/4 rounded mx-auto"></div>
          </div>

          <!-- Questions Skeleton -->
          <div class="space-y-4">
            <div
              v-for="i in 6"
              :key="`question-skeleton-${i}`"
              class="bg-card-background rounded-lg overflow-hidden p-4 question-skeleton"
              :style="{ 'animation-delay': `${i * 0.1}s` }"
            >
              <!-- Question text skeleton -->
              <div class="mb-4">
                <div class="skeleton-loader h-5 w-full rounded mb-2"></div>
                <div class="skeleton-loader h-5 w-2/3 rounded"></div>
              </div>

              <!-- Question type skeleton -->
              <div class="mb-2">
                <div class="skeleton-loader h-3 w-24 rounded"></div>
              </div>

              <!-- Answer options skeleton -->
              <div class="space-y-2">
                <div
                  v-for="j in 3"
                  :key="`option-skeleton-${i}-${j}`"
                  class="bg-app-background rounded-lg px-4 py-2"
                >
                  <div class="skeleton-loader h-4 w-32 rounded"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else-if="error" class="p-4 text-center text-red-500">
        {{ error }}
      </div>

      <div v-else-if="survey" class="space-y-4 mx-4">
        <!-- Survey Title -->
        <div class="bg-card-background rounded-lg overflow-hidden p-4">
          <h2 class="text-lg font-medium text-primary text-center">
            {{ survey.title }}
          </h2>
        </div>

        <!-- Questions -->
        <div class="space-y-4">
          <template v-for="i in 10" :key="i">
            <div
              v-if="survey[`question${i}`] !== null"
              class="bg-card-background rounded-lg overflow-hidden p-4"
            >
              <div class="mb-4">
                <h3 class="text-primary font-medium">
                  {{ survey[`question${i}`].question_text }}
                </h3>
              </div>

              <div class="mb-2">
                <span class="text-xs text-accent">
                  {{ survey[`question${i}`].question_type.display_name }}
                </span>
              </div>

              <div
                v-if="survey[`question${i}`].question_type.name === 'Single Choice'"
                class="space-y-2"
              >
                <div
                  v-for="(option, index) in survey[
                    `question${i}`
                  ].answer_options.filter(Boolean)"
                  :key="index"
                  class="bg-app-background rounded-lg px-4 py-2 text-sm text-primary"
                >
                  {{ option }}
                </div>
              </div>
            </div>
          </template>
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

/* Staggered animation for question skeletons */
.question-skeleton .skeleton-loader {
  animation-delay: inherit;
}
</style>
