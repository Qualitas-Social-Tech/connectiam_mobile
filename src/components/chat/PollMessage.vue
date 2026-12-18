<template>
  <div class="poll-message w-full rounded-lg p-4 mb-2" :class="isLightMode ? 'bg-gray-50 border border-gray-200' : 'bg-gray-800 border border-gray-700'">
    <!-- Error handling -->
    <div v-if="error" class="text-red-500 text-sm mb-2">
      Error loading poll: {{ error }}
    </div>
    
    <!-- Poll content -->
    <div v-if="pollData" class="poll-content">
      <!-- Poll question -->
      <div class="flex items-start mb-4">
        <h3 class="text-base font-semibold text-gray-900 dark:text-white whitespace-pre-line">{{ pollData.poll.question }}</h3>
        <span v-if="pollData.poll.is_anonymous" class="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full flex-shrink-0">
          {{ $t('polls.anonymous') }}
        </span>
      </div>

      <!-- Poll results (if user has voted and not editing) -->
      <div v-if="hasUserVoted && !isEditing" class="poll-results">
        <div v-for="option in pollData.poll.options" :key="option.name" class="poll-option-result mb-3">
          <div class="flex justify-between items-center mb-1">
            <span class="text-sm text-gray-700 dark:text-gray-300">{{ option.option }}</span>
          </div>
        </div>
        
        <div class="text-sm text-gray-500 mt-3">
          {{ pollData.poll.total_votes || 0 }} {{ (pollData.poll.total_votes === 1) ? $t('polls.vote') : $t('polls.votes') }}
        </div>
        
        <!-- Actions: Change response (if open) and View votes (if not anonymous) -->
        <div class="mt-3 flex items-center gap-4">
          <button 
            v-if="!pollData.poll.is_disabled"
            @click="startEditing"
            class="text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline"
          >
            {{ $t('polls.changeResponse') }}
          </button>
          <button 
            v-if="!pollData.poll.is_anonymous"
            @click="showVotes = true"
            class="text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline"
          >
            {{ $t('polls.viewVotes') }}
          </button>
        </div>
      </div>

      <!-- Poll voting (if user hasn't voted OR is editing, and poll is active) -->
      <div v-else-if="(!hasUserVoted || isEditing) && !pollData.poll.is_disabled" class="poll-voting">
        <!-- Single choice poll -->
        <div v-if="!pollData.poll.is_multi_choice" class="space-y-2">
          <div 
            v-for="option in pollData.poll.options" 
            :key="option.name"
            class="flex items-center p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded cursor-pointer"
            @click="handleSingleVote(option)"
          >
            <input 
              type="radio" 
              :name="`poll-${message.poll_id}`"
              :value="option.name"
              v-model="selectedOption"
              class="mr-3 text-blue-600"
              :disabled="isSubmitting"
            />
            <label class="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              {{ option.option }}
            </label>
          </div>
        </div>

        <!-- Multi choice poll -->
        <div v-else class="space-y-3">
          <div class="space-y-2">
            <div 
              v-for="option in pollData.poll.options" 
              :key="option.name"
              class="flex items-center p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
            >
              <input 
                type="checkbox" 
                :value="option.name"
                v-model="selectedOptions"
                class="mr-3 text-blue-600"
                :disabled="isSubmitting"
              />
              <label class="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                {{ option.option }}
              </label>
            </div>
          </div>
          
          <div class="flex flex-col gap-3">
            <p class="text-sm text-gray-500">
              {{ $t('polls.submitChoices') }}
            </p>
            <button 
              @click="handleMultiVote"
              :disabled="selectedOptions.length === 0 || isSubmitting"
              class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ isSubmitting ? $t('polls.submitting') : $t('polls.submit') }}
            </button>
          </div>
        </div>

        <!-- Cancel editing -->
        <div v-if="isEditing" class="mt-3">
          <button @click="cancelEditing" class="text-gray-600 dark:text-gray-300 text-sm hover:underline">{{ $t('buttons.cancel') }}</button>
        </div>
      </div>

      <!-- Poll closed message -->
      <div v-else class="text-gray-500 text-sm">
        {{ $t('polls.pollClosed') }}
      </div>
    </div>

    <!-- Loading state -->
    <div v-else class="animate-pulse">
      <div class="h-4 bg-gray-300 rounded w-3/4 mb-3"></div>
      <div class="space-y-2">
        <div class="h-3 bg-gray-300 rounded w-1/2"></div>
        <div class="h-3 bg-gray-300 rounded w-2/3"></div>
      </div>
    </div>

    <!-- Poll votes modal -->
    <div v-if="showVotes" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" @click="showVotes = false">
      <div class="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4" @click.stop>
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('polls.pollVotes') }}</h3>
          <button @click="showVotes = false" class="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
            <i class="fas fa-times"></i>
          </button>
        </div>
        
        <div class="space-y-4 max-h-96 overflow-y-auto">
          <div v-for="option in pollData.poll.options" :key="option.name">
            <div class="flex justify-between items-center mb-2">
              <span class="font-medium text-gray-900 dark:text-white">{{ option.option }}</span>
              <span class="text-sm text-gray-500">{{ option.votes || 0 }} {{ (option.votes === 1) ? $t('polls.vote') : $t('polls.votes') }}</span>
            </div>
            <!-- Vote details would go here if we had voter information -->
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import axios from '../../services/api/axiosInstance'
import { getStoredTheme, THEMES } from '../../utils/themeUtils'

const { t: $t } = useI18n()

const props = defineProps({
  message: {
    type: Object,
    required: true
  }
})

const pollData = ref(null)
const error = ref(null)
const isSubmitting = ref(false)
const selectedOption = ref(null)
const selectedOptions = ref([])
const showVotes = ref(false)
  const isEditing = ref(false)

// Computed properties
const isLightMode = computed(() => {
  const theme = getStoredTheme()
  return theme === THEMES.LIGHT
})

const hasUserVoted = computed(() => {
  return pollData.value?.current_user_votes?.length > 0
})

// Methods
const loadPollData = async () => {
  try {

    const response = await axios.get('/api/method/raven.api.raven_poll.get_poll', {
      params: {
        message_id: props.message.name
      }
    })
    
   
    if (response.data && response.data.message) {
      pollData.value = response.data.message
    }
  } catch (err) {
    console.error('Error loading poll data:', err)
    console.error('Error details:', err.response?.data)
    error.value = err.response?.data?.message || err.message || 'Failed to load poll'
  }
}

  const startEditing = () => {
    if (!pollData.value) return
    if (pollData.value.poll.is_multi_choice) {
      selectedOptions.value = (pollData.value.current_user_votes || []).map(v => v.option)
    } else {
      selectedOption.value = (pollData.value.current_user_votes || [])[0]?.option || null
    }
    isEditing.value = true
  }

  const cancelEditing = () => {
    isEditing.value = false
    selectedOption.value = null
    selectedOptions.value = []
  }

const handleSingleVote = async (option) => {
  if (isSubmitting.value || pollData.value?.poll?.is_disabled) return
  
  selectedOption.value = option.name
  await submitVote(option.name) // Single option as string, not array
}

const handleMultiVote = async () => {
  if (isSubmitting.value || selectedOptions.value.length === 0) return
  await submitVote(selectedOptions.value)
}

const submitVote = async (optionIds) => {
  isSubmitting.value = true
  
  try {
   
    const response = await axios.post('/api/method/raven.api.raven_poll.add_vote', {
      message_id: props.message.name,
      option_id: optionIds
    })
    
    // Reload poll data to show results
    await loadPollData()
    
    // Reset form state
    selectedOption.value = null
    selectedOptions.value = []
      isEditing.value = false
    
  } catch (err) {
    console.error('Error submitting vote:', err)
    console.error('Error details:', err.response?.data)
    error.value = err.response?.data?.message || err.message || 'Failed to submit vote'
    
    // Reset form state on error too
    selectedOption.value = null
    selectedOptions.value = []
  } finally {
    isSubmitting.value = false
  }
}

// Real-time updates
let eventListener = null

const setupRealtimeUpdates = () => {
  // Listen for poll updates via custom events (you can integrate this with your socket system)
  eventListener = (event) => {
    if (event.detail?.poll_id === props.message.poll_id) {
      loadPollData()
    }
  }
  
  window.addEventListener('poll-updated', eventListener)
}

const cleanupRealtimeUpdates = () => {
  if (eventListener) {
    window.removeEventListener('poll-updated', eventListener)
  }
}

// Lifecycle
onMounted(() => {
  
  loadPollData()
  setupRealtimeUpdates()
})

onUnmounted(() => {
  cleanupRealtimeUpdates()
})
</script>

<style scoped>
.poll-message {
  border: 1px solid #e5e7eb;
}

.dark .poll-message {
  border-color: #374151;
}

.animate-pulse {
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: .5;
  }
}
</style> 