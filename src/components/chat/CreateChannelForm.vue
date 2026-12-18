<template>
  <div class="create-channel-form p-6 rounded-lg">
    <h2 class="text-xl font-bold mb-4">
      <template v-if="channelType">
        {{ t('channels.createType', { type: channelType.toLowerCase() }) }}
      </template>
      <template v-else>
        {{ t('channels.createNew') }}
      </template>
    </h2>
    <p class="text-sm mb-6 secondary-text">
      {{ t('channels.explanation') }}
    </p>

    <form @submit.prevent="handleSubmit" class="space-y-6">
      <!-- Channel Name -->
      <div class="space-y-2">
        <label class="block font-medium">
          {{ t('channels.nameLabel') }} <span class="text-red-500">*</span>
        </label>
        <div :class="['flex items-center border rounded-lg p-2 shadow-sm input-field', errors.channel_name ? 'border-red-500' : '']">
          <span class="mx-2 font-medium secondary-text">#</span>
          <input
            v-model="form.channel_name"
            type="text"
            class="flex-1 bg-transparent border-none focus:outline-none"
            :placeholder="t('channels.namePlaceholder')"
            maxlength="50"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            inputmode="text"
          />
          <span class="text-sm mx-2 secondary-text">
            {{ 50 - (form.channel_name?.length || 0) }}
          </span>
        </div>
        <p v-if="errors.channel_name" class="text-sm text-red-500">{{ errors.channel_name }}</p>
      </div>

      <!-- Channel Description -->
      <div class="space-y-2">
        <label class="block font-medium">
          {{ t('channels.descriptionLabel') }} <span class="secondary-text">{{ t('channels.optional') }}</span>
        </label>
        <textarea
          v-model="form.channel_description"
          class="w-full border rounded-lg p-3 input-field shadow-sm"
          :placeholder="t('channels.descriptionPlaceholder')"
          rows="4"
          maxlength="140"
          autocomplete="on"
          autocorrect="on"
          autocapitalize="sentences"
          spellcheck="true"
          inputmode="text"
        ></textarea>
        <p class="text-sm secondary-text">{{ t('channels.descriptionHint') }}</p>
      </div>

      <!-- Channel Type -->
      <div class="space-y-3">
        <label class="block font-medium">{{ t('channels.typeLabel') }}</label>
        <div class="flex flex-wrap gap-6">
          <label v-for="type in ['Public', 'Private', 'Open']" :key="type" class="flex items-center gap-2 cursor-pointer">
            <div class="relative w-5 h-5">
              <input
                type="radio"
                :value="type"
                v-model="form.type"
                class="sr-only"
              />
              <div :class="[
                'w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center',
                form.type === type ? 'border-accent' : 'border-divider'
              ]">
                <div v-if="form.type === type" class="w-[8px] h-[8px] bg-accent rounded-full"></div>
              </div>
            </div>
            <span>{{ type }}</span>
          </label>
        </div>
        <p class="text-sm secondary-text">{{ typeDescription }}</p>
      </div>

      <!-- Submit Button -->
      <div class="flex justify-end gap-4 pt-2">
        <button
          type="button"
          @click="$emit('cancel')"
          class="px-4 py-2 cancel-btn rounded-lg transition-colors"
        >
          {{ t('buttons.cancel') }}
        </button>
        <button
          type="submit"
          :disabled="isLoading"
          class="px-4 py-2 rounded-lg disabled:opacity-50 transition-colors submit-btn"
        >
          {{ isLoading ? t('channels.creatingButton') : t('channels.createButton') }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useChannels } from '../../composables/useChannels';
import { useI18n } from 'vue-i18n';
import axios from '../../services/api/axiosInstance';

const router = useRouter();
const { createChannel } = useChannels();
const { t } = useI18n();

const form = ref({
  channel_name: '',
  channel_description: '',
  type: 'Public'
});

const errors = ref({});
const isLoading = ref(false);

const typeDescription = computed(() => {
  switch (form.value.type) {
    case 'Private':
      return t('channels.typePrivate');
    case 'Open':
      return t('channels.typeOpen');
    default:
      return t('channels.typePublic');
  }
});

const validateForm = () => {
  const newErrors = {};
  
  if (!form.value.channel_name) {
    newErrors.channel_name = t('channels.errors.nameRequired');
  } else if (form.value.channel_name.length < 3) {
    newErrors.channel_name = t('channels.errors.nameTooShort');
  } else if (form.value.channel_name.length > 50) {
    newErrors.channel_name = t('channels.errors.nameTooLong');
  } else if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(form.value.channel_name)) {
    newErrors.channel_name = t('channels.errors.nameInvalidChars');
  }

  errors.value = newErrors;
  return Object.keys(newErrors).length === 0;
};

const channelType = computed(() => form.value.type || 'Public');

const handleSubmit = async () => {
  form.value.channel_name = form.value.channel_name.toLowerCase().replace(/\s+/g, '-');
  
  if (!validateForm()) return;
  
  isLoading.value = true;
  try {
    // Create the channel
    const result = await createChannel({
      name: form.value.channel_name,
      description: form.value.channel_description,
      type: form.value.type
    });

    if (result) {
      $emit('created', result);
      
      // Allow time for the server to fully process the channel creation
      // and for any socket connections to be established
      setTimeout(async () => {
        try {
          // Fetch fresh channel data to ensure it's complete
          const response = await axios.get('/api/method/raven.api.raven_channel.get_all_channels');
          
          if (response.data && response.data.message) {
            // Find the specific channel in the channels list
            const allChannels = [
              ...(response.data.message.channels || []), 
              ...(response.data.message.dm_channels || [])
            ];
            const freshChannelData = allChannels.find(ch => ch.name === result.name);
            
            if (freshChannelData) {
              // Use openChannel with the fresh channel data
              $emit('openChannel', {
                ...freshChannelData,
                name: result.name,
                channel_name: form.value.channel_name,
                type: form.value.type,
                description: form.value.channel_description,
                is_direct_message: 0
              });
            } else {
              // Fallback to basic channel data if API call fails
              $emit('openChannel', {
                name: result.name,
                channel_name: form.value.channel_name,
                type: form.value.type,
                description: form.value.channel_description,
                is_direct_message: 0
              });
            }
          } else {
            // Fallback if fetch fails
            $emit('openChannel', {
              name: result.name,
              channel_name: form.value.channel_name,
              type: form.value.type,
              description: form.value.channel_description,
              is_direct_message: 0
            });
          }
        } catch (error) {
          console.error('Error fetching fresh channel data:', error);
          // Fallback if fetch fails
          $emit('openChannel', {
            name: result.name,
            channel_name: form.value.channel_name,
            type: form.value.type,
            description: form.value.channel_description,
            is_direct_message: 0
          });
        }
      }, 1000); // 1 second delay to ensure server processing is complete
    }
  } catch (error) {
    console.error('Failed to create channel:', error);
  } finally {
    isLoading.value = false;
  }
};

const $emit = defineEmits(['cancel', 'created', 'openChannel']);
</script>

<style scoped>
.create-channel-form {
  background-color: var(--card-background);
  color: var(--text-primary);
}

.secondary-text {
  color: var(--text-secondary);
}

.input-field {
  background-color: rgba(0, 0, 0, 0.03);
  border-color: var(--divider-color);
}

/* Style for light mode */
@media (prefers-color-scheme: light), (light-mode: light) {
  .input-field {
    background-color: rgba(0, 0, 0, 0.03);
  }
}

/* Style for dark mode */
@media (prefers-color-scheme: dark), (light-mode: dark) {
  .input-field {
    background-color: var(--app-background);
  }
}

.border-accent {
  border-color: var(--accent-color);
}

.bg-accent {
  background-color: var(--accent-color);
}

.border-divider {
  border-color: var(--divider-color);
}

.submit-btn {
  background-color: var(--accent-color);
  color: white;
}

.submit-btn:hover {
  background-color: var(--accent-color);
  opacity: 0.9;
}

.cancel-btn {
  background-color: rgba(0, 0, 0, 0.05);
  color: var(--text-primary);
}

.cancel-btn:hover {
  background-color: rgba(0, 0, 0, 0.1);
}

/* For dark mode */
@media (prefers-color-scheme: dark), (light-mode: dark) {
  .cancel-btn {
    background-color: var(--app-background);
  }
  
  .cancel-btn:hover {
    background-color: var(--divider-color);
  }
}
</style>
