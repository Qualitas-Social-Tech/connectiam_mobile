<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { ChatBubbleLeftIcon, XMarkIcon } from '@heroicons/vue/24/solid';
import { useI18n } from 'vue-i18n';
import { useUIPolicy } from '../composables/useUIPolicy';
import { activityService } from '../services/activityService';

const { t } = useI18n();
const { can } = useUIPolicy();

const props = defineProps({
  participant: {
    type: Object,
    required: true,
    validator: (value) =>
      [
        'name',
        'nickname',
        'status',
        'statusDisplayName',
        'beneficiaryActivityId',
        'telegram_invite_url',
        'age',
        'gender',
        'image_url',
      ].every((key) => key in value),
  },
});

const statusOptions = ref([]);

const showStatusMenu = ref(false);
const menuRef = ref(null);
const menuPosition = ref({});
const buttonRef = ref(null);
const imageLoadError = ref(false);
const emit = defineEmits(['updateStatus', 'closeOtherMenus']);

const statusColor = computed(() => getStatusColor(props.participant.status));

const getStatusColor = (status) => {
  const colors = {
    Recommended: 'bg-yellow-500',
    Pending: 'bg-yellow-500',
    Prescribed: 'bg-yellow-500',
    Accepted: 'bg-green-500',
    Rejected: 'bg-red-500',
    Unregistered: 'bg-gray-500',
    Assisted: 'bg-blue-400',
    Attended: 'bg-blue-500',
    Absent: 'bg-orange-500',
  };
  return colors[status] || 'bg-gray-500';
};

const calculateMenuPosition = () => {
  if (!buttonRef.value || !menuRef.value) return;

  const buttonRect = buttonRef.value.getBoundingClientRect();
  const menuRect = menuRef.value.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;

  // Start with position next to the button
  let left = buttonRect.right + 8;
  let top = buttonRect.top;

  // If menu would go off right edge, show it to the left of the button
  if (left + menuRect.width > viewportWidth) {
    left = buttonRect.left - menuRect.width - 8;
  }

  // If menu would go off bottom edge, adjust upward
  if (top + menuRect.height > viewportHeight - 56) { // 56px is navbar height
    top = Math.max(8, viewportHeight - menuRect.height - 64); // Keep 8px margin from top
  }

  // Ensure menu stays within left boundary
  left = Math.max(8, left);

  menuPosition.value = {
    top: `${top}px`,
    left: `${left}px`
  };
};

const updateParticipantStatus = (newStatus) => {
  emit('updateStatus', {
    beneficiaryActivityId: props.participant.beneficiaryActivityId,
    status: newStatus,
  });
};

const toggleStatusMenu = () => {
  emit('closeOtherMenus', props.participant.beneficiaryActivityId);
  showStatusMenu.value = !showStatusMenu.value;
  if (showStatusMenu.value) {
    nextTick(calculateMenuPosition);
  }
};

const closeMenu = () => {
  showStatusMenu.value = false;
};

const handleClickOutside = (event) => {
  if (menuRef.value && !menuRef.value.contains(event.target)) {
    showStatusMenu.value = false;
  }
};

// Add click handler to close other dropdowns when opening a new one
onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  activityService.getActivityStatusOptions().then((resp) => {
    if (!resp.error) {
      statusOptions.value = resp.data;
    }
  });
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});

const handleImageError = (event) => {
  imageLoadError.value = true;
  event.target.style.display = 'none';
};

// Reset image error state when participant changes
watch(() => props.participant.beneficiaryActivityId, () => {
  imageLoadError.value = false;
});

defineExpose({
  closeMenu
});
</script>

<template>
  <div class="flex items-center justify-between py-2">
    <div class="flex items-center gap-3">
      <div
        class="w-8 h-8 rounded-full bg-accent flex items-center justify-center overflow-hidden"
      >
        <img 
          v-if="participant.image_url && !imageLoadError" 
          :src="participant.image_url" 
          alt="Participant image" 
          class="w-full h-full object-cover"
          @error="handleImageError"
        />
        <span v-if="!participant.image_url || imageLoadError" class="text-xs text-white font-medium">
          {{
            (participant.nickname || participant.name)
              .substring(0, 2)
              .toUpperCase()
          }}
        </span>
      </div>
      <div class="flex flex-col">
        <span class="text-sm text-primary">{{ participant.nickname }}</span>
        <span class="text-xs text-secondary">
          {{
            [
              participant.age
                ? `${participant.age} ${t('values.years')}`
                : null,
              participant.gender !== 'Not specified'
                ? participant.gender
                : null,
            ]
              .filter(Boolean)
              .join(' · ')
          }}
        </span>

        <div v-if="participant.telegram_invite_url !== null">
          <a
            :href="participant.telegram_invite_url"
            target="_blank"
            rel="noopener noreferrer"
            class="text-accent hover:bg-accent/10 rounded-full transition-colors p-1"
          >
            <ChatBubbleLeftIcon class="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
    <div class="relative" @click.stop>
      <button
        v-if="can('action.updateActivityParticipantStatus')"
        ref="buttonRef"
        @click="toggleStatusMenu"
        class="px-2 py-1 rounded-full text-xs text-white cursor-pointer transition-colors relative"
        :class="[statusColor]"
      >
        {{ participant.statusDisplayName }}
      </button>
      <span v-else class="px-2 py-1 rounded-full text-xs text-white relative" :class="[statusColor]">
        {{ participant.statusDisplayName }}
      </span>

      <!-- Status Menu -->
      <div
        v-if="showStatusMenu && can('action.updateActivityParticipantStatus')"
        ref="menuRef"
        class="status-dropdown fixed bg-card-background rounded-lg overflow-hidden shadow-lg z-50"
        :style="menuPosition"
        @click.stop
      >
        <button
          v-for="status in statusOptions" 
          :key="status.id"
          @click="
            updateParticipantStatus(status.id);
            showStatusMenu = false;
          "
          class="w-full px-4 py-2 text-left text-sm hover:bg-accent/10 text-primary flex items-center gap-2 transition-colors cursor-pointer"
          :class="{ 'text-accent': status.id === participant.status }"
        >
          <div
            class="w-2 h-2 rounded-full"
            :class="getStatusColor(status.id)"
          ></div>
          {{ status.label }}
        </button>
      </div>
    </div>
  </div>
</template>
