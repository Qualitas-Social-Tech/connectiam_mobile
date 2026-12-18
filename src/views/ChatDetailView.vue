<template>
  <div class="chat-detail">
    <!-- Chat header -->
    <div class="chat-header flex items-center justify-between p-4 border-b bg-background">
      <div class="flex items-center">
        <button @click="goBack" class="mr-3 md:hidden">
          <i class="fas fa-arrow-left"></i>
        </button>
        
        <!-- Header Skeleton Loading -->
        <template v-if="isLoadingHeader">
          <div class="flex items-center">
            <!-- Avatar skeleton -->
            <div class="skeleton-loader w-10 h-10 rounded-full mr-3"></div>
            <div>
              <!-- Name skeleton -->
              <div class="skeleton-loader h-5 w-32 rounded mb-1"></div>
              <!-- Description/member count skeleton -->
              <div class="skeleton-loader h-3 w-24 rounded"></div>
            </div>
          </div>
        </template>
        
        <!-- Actual Header Content -->
        <template v-else-if="channel">
          <div class="flex items-center">
            <div v-if="isDm" class="mr-3">
              <UserAvatar 
                :user-image="getChatHeaderAvatar()"
                :fallback-name="channel.other_user_name || channel.channel_name"
                :user-id="channel.peer_user_id || channel.other_user_id"
                :show-online-status="true"
                size="w-10 h-10"
              />
            </div>
            <div v-else class="w-10 h-10 rounded-md bg-card-background border border-divider flex items-center justify-center mr-3">
              <!-- Channel icon based on type -->
              <i v-if="channel.type === 'Private'" class="fas fa-lock text-secondary"></i>
              <i v-else-if="channel.type === 'Open'" class="fas fa-globe text-secondary"></i>
              <i v-else class="fas fa-hashtag text-secondary"></i>
            </div>
            <div 
              class="cursor-pointer hover:opacity-80" 
              @click="showMembersPopup = true"
            >
              <h2 class="font-bold">{{ isDm ? (channel.other_user_name || channel.channel_name) : channel.channel_name }}</h2>
              <!-- DM peer roles on top bar -->
              <div v-if="isDm && peerRoles.length" class="flex flex-wrap gap-1 mt-1">
                <span 
                  v-for="role in peerRoles" 
                  :key="role" 
                  class="px-2 py-0.5 text-xs rounded-full role-badge"
                  :class="getRoleBadgeClass(role)"
                >
                  {{ role }}
                </span>
              </div>
              <div class="text-xs text-gray-500">
                {{ isDm ? '' : channel.description }}
                <div v-if="!isDm" class="mt-1 flex items-center">
                  <span>{{ 
                    channelMembers.length === 1 
                      ? t('channels.memberCount', { count: channelMembers.length }) 
                      : t('channels.memberCountPlural', { count: channelMembers.length })
                  }}</span>
                  <span v-if="!isDm" class="ml-2 px-2 py-0.5 rounded-full text-xs channel-type-badge"
                        :class="getChannelTypeClass()">
                    <i v-if="channel?.type === 'Private'" class="fas fa-lock mr-1"></i>
                    <i v-else-if="channel?.type === 'Open'" class="fas fa-globe mr-1"></i> 
                    <i v-else class="fas fa-users mr-1"></i>
                    <span class="align-middle">{{ t(`channels.types.${channel?.type?.toLowerCase()}`) }}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
      
      <!-- Options menu - only show when not loading header and not DM -->
      <div v-if="!isLoadingHeader && !isDm" class="flex items-center relative">
        <button class="p-2 text-gray-500 hover:text-gray-700 options-menu-button" @click="toggleOptionsMenu">
          <i class="fas fa-ellipsis-v"></i>
        </button>
        <!-- Options Menu Popup -->
        <div 
          v-if="showOptionsMenu" 
          class="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-gray-800 rounded-md shadow-lg py-1 z-20 options-menu"
        >
          <button 
            v-if="!isDm"
            @click="openMembersPopup"
            class="block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            {{ t('channels.info.channelInfo') }}
          </button>
          <button 
            v-if="isInitialDataLoaded && channel?.type !== 'Open' && (channel?.type !== 'Public' || isCurrentUserMember)" 
            @click="confirmLeaveChannel"
            class="block w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900"
          >
            {{ t('channels.info.leaveChannel') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Members Popup Component -->
    <ChannelMembersPopup
      :channel="channel"
      :show-popup="showMembersPopup"
      :current-user-id="currentUserId"
      :is-dm="isDm"
      :is-initial-data-loaded="isInitialDataLoaded"
      :is-current-user-member="isCurrentUserMember"
      @close="showMembersPopup = false"
      @leave-channel="confirmLeaveChannel"
      @delete-channel="confirmDeleteChannel"
      @show-add-members="showAddMembersForm = true"
    />

    <!-- Add Members Form Popup Component -->
    <AddMembersPopup
      :show-popup="showAddMembersForm"
      :channel-id="channelId"
      :channel-members="channelMembers"
      @close="showAddMembersForm = false"
      @members-added="fetchChannelMembers"
    />

    <!-- Leave Channel Confirmation Dialog -->
    <ConfirmationDialog
      :show="showLeaveConfirmation"
      :title="t('channels.info.leaveConfirmTitle')"
      :message="t('channels.info.leaveConfirmText', { channelName: channel?.channel_name })"
      :additional-info="!isDm ? t('channels.info.leaveConfirmWarning') : ''"
      :confirm-text="t('channels.info.leaveChannel')"
      :cancel-text="t('buttons.cancel')"
      :loading-text="t('channels.info.leaving')"
      :is-loading="isLeavingChannel"
      type="warning"
      action-icon="fas fa-sign-out-alt"
      @confirm="leaveChannel"
      @cancel="cancelLeaveChannel"
    />

    <!-- Delete Channel Confirmation Dialog -->
    <ConfirmationDialog
      :show="showDeleteConfirmation"
      :title="t('channels.info.deleteConfirmTitle')"
      :message="t('channels.info.deleteConfirmText', { channelName: channel?.channel_name })"
      :confirm-text="t('channels.info.deleteChannel')"
      :cancel-text="t('buttons.cancel')"
      :loading-text="t('channels.info.deleting')"
      :is-loading="isDeletingChannel"
      type="danger"
      action-icon="fas fa-trash-alt"
      @confirm="deleteChannel"
      @cancel="showDeleteConfirmation = false"
    />

    <!-- Image preview -->
    <ImagePreviewPopup
      :show="showImagePreview"
      :image-file="previewImage?.file"
      :name="previewImage?.name"
      :title="t('channels.info.imagePreviewTitle')"
      :close-button-text="t('buttons.close')"
      @close="closeImagePreview"
      @error="(file) => console.error('Error loading image:', file)"
    />

    <!-- Flex container to push content apart -->
    <div class="flex flex-col flex-1 overflow-hidden">
      <!-- Messages container with min-height to ensure it takes available space -->
      <div 
        ref="messagesContainer" 
        class="messages-container flex-1 overflow-y-auto p-4 min-h-0"
      >
        <!-- Message Skeleton Loading -->
        <template v-if="isLoadingMessages">
          <!-- Skeleton for multiple messages -->
          <div 
            v-for="index in 8" 
            :key="`message-skeleton-${index}`"
            class="message-skeleton mb-6"
            :class="{ 'pl-12': index % 3 === 0 }" 
          >
            <!-- Message header (sender info) - show for non-grouped messages -->
            <div v-if="index % 3 !== 0" class="message-header flex items-start mb-2">
              <div class="mr-2">
                <div class="skeleton-loader w-10 h-10 rounded-full"></div>
              </div>
              <div>
                <div class="flex items-center">
                  <div class="skeleton-loader h-4 w-20 rounded mr-2"></div>
                  <div class="skeleton-loader h-3 w-12 rounded"></div>
                </div>
              </div>
            </div>
            
            <!-- Message content skeleton -->
            <div class="message-content" :class="{ 'ml-12': index % 3 !== 0 }">
              <!-- Vary the skeleton widths to look more realistic -->
              <div class="skeleton-loader h-4 rounded mb-1" 
                   :class="index % 4 === 0 ? 'w-3/4' : index % 4 === 1 ? 'w-full' : index % 4 === 2 ? 'w-1/2' : 'w-5/6'">
              </div>
              <div v-if="index % 5 === 0" class="skeleton-loader h-4 w-2/3 rounded"></div>
            </div>
          </div>
        </template>
        
        <!-- Actual Messages Content -->
        <template v-else>
          <!-- Loading older messages skeleton -->
          <template v-if="isFetchingEarlier">
            <div class="text-center mb-4">
              <div class="skeleton-loader h-8 w-32 rounded-full mx-auto"></div>
            </div>
            <!-- Show a few skeleton messages when loading older -->
            <div 
              v-for="index in 3" 
              :key="`older-message-skeleton-${index}`"
              class="message-skeleton mb-6"
            >
              <div class="message-header flex items-start mb-2">
                <div class="mr-2">
                  <div class="skeleton-loader w-10 h-10 rounded-full"></div>
                </div>
                <div>
                  <div class="flex items-center">
                    <div class="skeleton-loader h-4 w-20 rounded mr-2"></div>
                    <div class="skeleton-loader h-3 w-12 rounded"></div>
                  </div>
                </div>
              </div>
              <div class="message-content ml-12">
                <div class="skeleton-loader h-4 w-3/4 rounded mb-1"></div>
                <div v-if="index === 2" class="skeleton-loader h-4 w-1/2 rounded"></div>
              </div>
            </div>
          </template>
          
          <!-- Load older messages button -->
          <div v-else-if="canFetchEarlier" class="text-center mb-4">
            <button 
              @click="onShowEarlierMessages" 
              class="text-sm text-gray-500 hover:text-gray-700 px-4 py-2 rounded-full bg-gray-100 dark:bg-gray-800"
            >
              Load older messages
            </button>
          </div>

          <!-- Empty space filler when few messages -->
          <div v-if="messages && messages.length < 5" class="flex-grow min-h-[60vh]"></div>

          <div v-for="(message, index) in displayMessages" :key="message.name">
            <!-- Date separator component -->
            <DateSeparator 
              v-if="message && message.message_type === 'date'" 
              :formatted-date="message.formattedDate"
            />

            <!-- Message component -->
            <ChatMessageItem
              v-else-if="message"
              :message="message"
              :should-group="shouldGroupWithPrevious(message, index)"
              :user-image="getUserImage(message.owner)"
              :user-name="getUserDisplayName(message.owner)"
              :is-dm="isDm"
              :user-roles="getUserRolesById(message.owner)"
              @view-image="openImagePreview"
            />
          </div>

          <!-- Load newer messages section -->
          <div v-if="canFetchLater" class="text-center mt-4">
            <button 
              @click="fetchLaterMessages" 
              class="text-sm text-gray-500 hover:text-gray-700 px-4 py-2 rounded-full bg-gray-100 dark:bg-gray-800"
            >
              Load newer messages
            </button>
          </div>

          <div ref="bottomAnchor"></div>
        </template>
      </div>
    </div>

    <!-- Message input - always at the bottom -->
    <div 
      class="message-input-container px-4 py-2 mb-2 border-t bg-[var(--app-background)] border-t border-divider" 
    >
      <!-- Read-only information message -->
      <div v-if="isReadOnly && isInitialDataLoaded" class="text-center text-sm text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900 p-2 rounded-md mb-3">
        <i class="fas fa-info-circle mr-1"></i>
        {{ t('channels.input.publicReadOnlyNotice') }}
      </div>
      
      <!-- Only show the message input when not read-only -->
      <div v-if="!isReadOnly" class="input-container flex items-end bg-[var(--card-background)] border border-divider rounded-lg py-1 min-h-[3rem]">

        <textarea 
          v-model="newMessage" 
          class="flex-1 px-3 py-0 leading-[40px] h-10 min-h-[40px] bg-transparent outline-none resize-none text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
          :class="[{ 'bg-gray-100 dark:bg-gray-900 cursor-not-allowed': isReadOnly }]"
          :placeholder="isReadOnly ? t('channels.input.readOnly') : t('channels.input.placeholder')"
          rows="1"
          autocorrect="on"
          autocapitalize="sentences"
          autocomplete="on"
          @keydown.enter.prevent="!isReadOnly && sendMessage()" 
          @input="autoResizeTextarea"
          @focus="onInputFocus"
          ref="messageInput"
          :disabled="isReadOnly"
        ></textarea>

        <button 
          class="emoji-toggle-button flex items-center justify-center rounded-md p-2 h-10 w-10"
          :class="[
            isLightMode 
              ? 'hover:bg-gray-100 text-gray-600' 
              : 'hover:bg-gray-700 text-gray-300',
            { 'opacity-50 cursor-not-allowed': isReadOnly }
          ]" 
          @click.stop="toggleEmojiPicker"
          :title="t('channels.input.addEmoji')"
          :disabled="isReadOnly"
        >
          <span class="text-xl">😊</span>
        </button>

        <button 
          class="attachment-btn flex items-center justify-center rounded-md p-2 h-10 w-10"
          :class="[
            isLightMode 
              ? 'hover:bg-gray-100 text-gray-600' 
              : 'hover:bg-gray-700 text-gray-300',
            { 'opacity-50 cursor-not-allowed': isReadOnly }
          ]" 
          @click="openFileSelector"
          title="Attach file"
          :disabled="isReadOnly"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" class="w-6 h-6">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
        </button>

        <button 
          class="send-btn flex items-center justify-center rounded-md bg-primary text-white hover:bg-primary-dark p-2 h-10 w-10"
          @click="sendMessage"
          :disabled="isSending || (!newMessage.trim() && (!selectedFiles || selectedFiles.length === 0))" 
          title="Send message"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" class="w-6 h-6">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>

      </div>

      <!-- Emoji Picker Popover -->
      <EmojiPicker 
        v-if="!isReadOnly"
        v-model="showEmojiPicker"
        @select="onEmojiSelected"
        :anchorRight="true"
      />
      <input 
        v-if="!isReadOnly"
        ref="fileInput"
        type="file" 
        class="hidden" 
        @change="handleFileSelected" 
        multiple
      />

      <!-- Preview of files to be uploaded -->
      <div v-if="selectedFiles.length > 0" class="mt-2 border-t pt-2">
        <div class="text-xs text-gray-500 mb-2">
          {{ selectedFiles.length }} file(s) selected
        </div>
        <div class="file-previews flex flex-wrap gap-2">
          <div 
            v-for="(file, index) in selectedFiles" 
            :key="index"
            class="file-preview relative rounded overflow-hidden"
          >
            <!-- Image preview -->
            <div v-if="file.isImage" class="relative">
              <img 
                :src="file.previewUrl" 
                :alt="file.name" 
                class="w-16 h-16 object-cover rounded"
              />
            </div>
            
            <!-- Non-image file preview -->
            <div v-else class="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded flex items-center justify-center">
              <i class="fas fa-file text-gray-400"></i>
            </div>
            
            <!-- Remove button -->
            <button 
              @click="removeSelectedFile(index)" 
              class="absolute top-0 right-0 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
              title="Remove file"
            >
              &times;
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useChatMessages } from '../composables/useChatMessages';
import { useChannels } from '../composables/useChannels';
import DOMPurify from 'dompurify';
import axios from '../services/api/axiosInstance';
import { useI18n } from 'vue-i18n';
import ChannelMembersPopup from '../components/chat/ChannelMembersPopup.vue';
import AddMembersPopup from '../components/chat/AddMembersPopup.vue';
import ConfirmationDialog from '../components/chat/ConfirmationDialog.vue';
import ImagePreviewPopup from '../components/chat/ImagePreviewPopup.vue';
import DateSeparator from '../components/chat/DateSeparator.vue';
import ChatMessageItem from '../components/chat/ChatMessageItem.vue';
import EmojiPicker from '../components/chat/EmojiPicker.vue';
import UserAvatar from '../components/common/UserAvatar.vue';
import { getStoredTheme, THEMES } from '../utils/themeUtils';
import { markChannelAsRead } from '../utils/markAsRead.js';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';
import { useAvatarCache, preloadAvatar } from '../composables/useAvatarCache';

const route = useRoute();
const router = useRouter();
const channelId = computed(() => route.params.id);

const { 
  messages, 
  channel, 
  isLoading, 
  error,
  canFetchEarlier,
  canFetchLater,
  refresh,
  fetchEarlierMessages,
  fetchLaterMessages,
  sendMessageToChannel,
  messageUsers 
} = useChatMessages(channelId);

const { allRavenUsers, fetchAllRavenUsers } = useChannels();

const messagesContainer = ref(null);
const bottomAnchor = ref(null);
const newMessage = ref('');
const messageInput = ref(null);
const contentEditableDiv = ref(null);
const fileInput = ref(null);
const selectedFiles = ref([]);
const showMembersPopup = ref(false);
const showAddMembersForm = ref(false);
const isFetchingEarlier = ref(false);
const isSending = ref(false);
const showEmojiPicker = ref(false);

// New refs for options menu and leave channel
const showOptionsMenu = ref(false);
const showLeaveConfirmation = ref(false);
const isLeavingChannel = ref(false);
const isInitialDataLoaded = ref(false);


// Check if this is a direct message channel
const isDm = computed(() => {
  return channel.value?.type === 'dm' || channel.value?.is_direct_message === 1;
});

// Remove all the complex type detection logic, just use the type directly
const channelTypeLabel = computed(() => channel.value?.type || 'unknown');

// Simply check if it's a private channel based on type
const isPrivateChannel = computed(() => channel.value?.type === 'Private');

// Channel members state and functionality
const channelMembers = ref([]);

// Current user ID
const currentUserId = ref(null);

// Add ref for current user data
const currentUser = ref(null);

const { t } = useI18n();

// Use cached avatar for DM chat header avatar for better performance
const chatHeaderAvatarUrl = computed(() => {
  if (isDm.value) {
    return getChatHeaderAvatar();
  }
  return null;
});
const { imageUri: authenticatedChatHeaderImageUri, isLoading: chatHeaderImageLoading, error: chatHeaderImageError } = useAvatarCache(chatHeaderAvatarUrl);

// Roles handling
const HIDDEN_ROLES = ['Raven User', 'All', 'Guest', 'Desk User'];

// Compute DM peer roles for top bar (no filtering to match list view behavior)
const peerRoles = computed(() => {
  if (!isDm.value) return [];
  let roles = [];
  if (channel.value?.peer_user_roles && channel.value.peer_user_roles.length) {
    roles = channel.value.peer_user_roles;
  } else if (channel.value?.peer_user_id) {
    const peer = allRavenUsers.value?.find(u => u.name === channel.value.peer_user_id);
    roles = peer?.roles || [];
  }
  return roles || [];
});

// Map role to badge class (keep in sync with ChatView)
const getRoleBadgeClass = (role) => {
  const r = (role || '').toString().toLowerCase();
  switch (r) {
    case 'admin':
    case 'administrator':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    case 'system manager':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    case 'manager':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case 'member':
    case 'raven user':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
    default: {
      const hash = (role || '').split('').reduce((h, c) => c.charCodeAt(0) + h, 0);
      const colorIndex = hash % 5;
      const colors = [
        'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
        'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
        'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
        'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
        'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200'
      ];
      return colors[colorIndex];
    }
  }
};

// Get roles for a given userId (for rendering under names in group chats)
const getUserRolesById = (userId) => {
  if (!userId) return [];
  // Prefer channel members
  const member = channelMembers.value?.find(m => m.name === userId);
  if (member?.roles?.length) {
    return member.roles.filter(r => !HIDDEN_ROLES.includes(r));
  }
  // Fallback to all users
  const user = allRavenUsers.value?.find(u => u.name === userId);
  if (user?.roles?.length) {
    return user.roles.filter(r => !HIDDEN_ROLES.includes(r));
  }
  // DM case: current user or peer
  if (isDm.value) {
    if (userId === currentUserId.value || userId === 'current_user') {
      return (currentUser.value?.roles || []).filter(r => !HIDDEN_ROLES.includes(r));
    }
    return peerRoles.value;
  }
  return [];
};

// Keep the fetchChannelMembers function since we still need it for the header display
const fetchChannelMembers = async () => {
  if (!channelId.value || isDm.value) return;
  
  try {
    const response = await axios.get('/api/method/raven.api.chat.get_channel_members', {
      params: {
        channel_id: channelId.value
      }
    });

    if (response.data.message) {
      // Convert the response to array if it's an object
      const membersArray = Array.isArray(response.data.message) 
        ? response.data.message 
        : Object.values(response.data.message);
      
      // Filter out any null or undefined values and ensure each member has required fields
      channelMembers.value = membersArray
        .filter(member => member && member.name)
        .map(member => ({
          name: member.name,
          full_name: member.full_name || member.name,
          email: member.email || '',
          user_image: member.user_image || null,
          is_admin: member.is_admin || false,
          roles: member.roles || [] // Add the roles field
        }));
    }
  } catch (error) {
    console.error('Error fetching channel members:', error);
    channelMembers.value = [];
  }
};

// Watch for channel changes to fetch members
watch(channelId, () => {
  fetchChannelMembers();
});

watch(channel, (newChannel) => {
  // Debug logs removed
}, { immediate: true, deep: true });

// Watch for loading state changes from useChatMessages
watch(isLoading, (newIsLoading) => {
  // Update our local loading state when the global loading changes
  if (newIsLoading) {
    isLoadingMessages.value = true;
  } else {
    // Only set to false if we've finished initial loading
    if (!isLoadingMessages.value || isInitialDataLoaded.value) {
      isLoadingMessages.value = false;
    }
  }
});

// Setup event handler for tracking visits on page close/refresh
const beforeUnloadHandler = () => {
  const id = channelId.value;
  if (id && route.path.startsWith('/chat/')) {
    // Use sendBeacon for more reliable tracking on page unload
    const data = new FormData();
    data.append('channel_id', id);
    
    // NOTE: Removed mark_all_messages_as_read from beforeUnloadHandler
    // This is now handled by the router guard and component lifecycle to prevent duplicates
    // The beforeUnload event is unreliable and can conflict with other navigation events
  }
};

// Clean up event listeners when component is unmounted
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnloadHandler);
  window.removeEventListener('new-message', handleNewMessage);
  window.removeEventListener('new-message-received', handleNewMessageReceived);
  
  // Remove click outside event listener
  document.removeEventListener('click', handleClickOutside);
  try { messagesContainer.value?.removeEventListener('scroll', updateIsUserNearBottom); } catch {}
});

onMounted(async () => {
  // Set a timeout to ensure skeleton loading doesn't persist indefinitely
  const timeoutId = setTimeout(() => {
    isLoadingHeader.value = false;
    isLoadingMessages.value = false;
    isInitialDataLoaded.value = true;
  }, 10000); // 10 second timeout

  try {
    // Try to get the current user ID immediately
    try {
      const userResponse = await axios.get('/api/method/frappe.auth.get_logged_user');
      currentUserId.value = userResponse.data.message;
      // Also fetch the current user's profile data
      await fetchCurrentUserData();
    } catch (error) {
      console.error('Error getting current user:', error);
    }
    
    // Ensure we have users (for DM roles) before building header
    try {
      if (!allRavenUsers.value || allRavenUsers.value.length === 0) {
        await fetchAllRavenUsers();
      }
    } catch (e) {
      console.warn('Could not prefetch Raven users for DM roles:', e);
    }

    // Refresh the channel data with a forceful reload
    await refresh(true);
    
    // Header data should be ready at this point
    isLoadingHeader.value = false;
    
    // For DM channels, ensure we have the peer user information
    if (channel.value?.is_direct_message === 1 && !channel.value?.other_user_name) {
      try {
        // Force reload channel info for DMs using the working endpoint
        const response = await axios.get('/api/method/raven.api.raven_channel.get_all_channels');
        
        if (response.data && response.data.message) {
          // Find the current channel in either channels or dm_channels list
          const allChannels = response.data.message;
          const currentChannel = [...(allChannels.channels || []), ...(allChannels.dm_channels || [])]
            .find(ch => ch.name === channelId.value);
          
          if (currentChannel) {
            // Update channel with the latest data
            Object.assign(channel.value, currentChannel);
          }
        }
      } catch (err) {
        console.error('Error fetching DM channel details:', err);
      }
    }
    
    await fetchChannelMembers();
    
    // Messages should be ready at this point
    isLoadingMessages.value = false;
    
    // Preload avatars for better performance
    await preloadChannelAvatars();
    
    isInitialDataLoaded.value = true;

    // Only scroll to bottom on initial load, not when loading older messages
    if (!isFetchingEarlier.value) {
      scrollToBottom(true);
    }
    
    // Set up event listeners for new messages
    window.addEventListener('new-message', handleNewMessage);
    window.addEventListener('new-message-received', handleNewMessageReceived);
    // Track scroll position to know if we should auto-scroll on updates
    if (messagesContainer.value) {
      messagesContainer.value.addEventListener('scroll', updateIsUserNearBottom, { passive: true });
      updateIsUserNearBottom();
    }
    
    // Focus the input only on web platforms, not on mobile
    const isNativePlatform = Capacitor.isNativePlatform();
    const isMobilePlatform = isNativePlatform && (Capacitor.getPlatform() === 'android' || Capacitor.getPlatform() === 'ios');
    
    if (!isMobilePlatform && messageInput.value) {
      // Only focus on non-mobile platforms
      messageInput.value.focus();
    }

    // Add click event listener to close options menu when clicking outside
    document.addEventListener('click', handleClickOutside);

    // Add beforeunload event listener
    window.addEventListener('beforeunload', beforeUnloadHandler);

    // Add keyboard specific initialization
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      // Make sure keyboard is set up for text input
      try {
        await Keyboard.setAccessoryBarVisible({ isVisible: true });
        // Ensure we keep the list pinned when keyboard appears on Android
        const showListener = await Keyboard.addListener('keyboardWillShow', () => {
          forceScrollToBottom.value = true;
          scrollToBottomReliable();
        });
        const hideListener = await Keyboard.addListener('keyboardWillHide', () => {
          forceScrollToBottom.value = true;
          scrollToBottomReliable();
        });
        onBeforeUnmount(() => {
          try { showListener?.remove(); } catch {}
          try { hideListener?.remove(); } catch {}
        });
      } catch (err) {
        console.error('Error setting up keyboard:', err);
      }
    }

    // iOS: enable native keyboard resize and only toggle navbar visibility
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios') {
      try {
        // Let iOS shrink the WebView so UI reflows above the keyboard
        await Keyboard.setResizeMode({ mode: 'native' });

        const showListener = await Keyboard.addListener('keyboardWillShow', () => {
          document.body.classList.add('keyboard-open');
          // Nudge scroll to keep latest messages visible after resize
          forceScrollToBottom.value = true;
          setTimeout(() => {
            scrollToBottomReliable();
          }, 30);
        });

        const hideListener = await Keyboard.addListener('keyboardWillHide', () => {
          document.body.classList.remove('keyboard-open');
          setTimeout(() => {
            scrollToBottomReliable();
          }, 30);
        });

        onBeforeUnmount(() => {
          try { showListener?.remove(); } catch {}
          try { hideListener?.remove(); } catch {}
        });
      } catch (err) {
        console.error('Error configuring iOS keyboard behavior:', err);
      }
    }
  } catch (error) {
    console.error('Error loading chat detail data:', error);
  } finally {
    // Clear the timeout and ensure loading states are false
    clearTimeout(timeoutId);
    isLoadingHeader.value = false;
    isLoadingMessages.value = false;
    isInitialDataLoaded.value = true;
  }
});

// Ensure initial sizing/centering of textarea after mount
watch(newMessage, () => {
  autoResizeTextarea();
});
nextTick(() => autoResizeTextarea());

// Get user image for a user ID - updated to not depend on query parameters
const getUserImage = (userId) => {
  // --------- Current User Avatar ---------
  // Return the current user's avatar for messages from "You"
  if (userId === currentUserId.value || userId === 'current_user') {
    if (currentUser.value?.user_image) {
      return currentUser.value.user_image;
    }
  }
  
  // --------- DM Channel Case ---------
  if (isDm.value) {
    // For the current user in a DM, use current user avatar
    if (userId === currentUserId.value || userId === 'current_user') {
      return currentUser.value?.user_image;
    }
    
    // For the other person in a DM, try channel data
    if (channel.value) {
      if (channel.value.user_image) {
        return channel.value.user_image;
      }
      
      if (channel.value.peer_user_avatar) {
        return channel.value.peer_user_avatar;
      }
      
      // Get avatar from peer user in all users list if available
      if (channel.value.peer_user_id) {
        const peerUser = allRavenUsers.value?.find(user => user.name === channel.value.peer_user_id);
        if (peerUser && peerUser.user_image) {
          return peerUser.user_image;
        }
      }
    }
  }
  
  // --------- Standard Lookup for Any Channel ---------
  // Check channel members first for user image
  const member = channelMembers.value?.find(m => m.name === userId);
  if (member && member.user_image) {
    return member.user_image;
  }
  
  // Then check message-specific owner image if available
  const msg = messages.value?.find(m => m.owner === userId);
  if (msg && msg.owner_image) {
    return msg.owner_image;
  }
  
  // Then check all users
  const user = allRavenUsers.value?.find(u => u.name === userId);
  if (user && user.user_image) {
    return user.user_image;
  }
  
  // Nothing found
  return null;
};

// Get user avatar component - useful helper for consistent avatars
const getUserAvatarComponent = (userId) => {
  const image = getUserImage(userId);
  const name = getUserDisplayName(userId);
  
  return {
    image,
    name,
    initials: getInitials(name)
  };
};

// Handle image loading errors
const handleImageError = (event, isHeader = false) => {
  event.target.style.display = 'none';
  // Only if the next element is a span (initials fallback)
  if (event.target.nextElementSibling && event.target.nextElementSibling.tagName === 'SPAN') {
    event.target.nextElementSibling.style.display = 'block';
  }
};

// Convert relative image URLs to absolute
const getImageUrl = (imageUrl) => {

  if (!imageUrl) {
    return null;
  }
  
  // If the URL is absolute (starts with http), use it directly
  if (imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // Otherwise, prepend the Frappe API URL 
  const fullUrl = `${import.meta.env.VITE_FRAPPE_API_URL}${imageUrl}`;
  return fullUrl;
};

// Group messages by the same sender within 5 minutes
const shouldGroupWithPrevious = (message, index) => {
  if (index === 0) return false;
  
  const prevMessage = displayMessages.value[index - 1];
  if (prevMessage.message_type === 'date') return false;
  if (message.owner !== prevMessage.owner) return false;
  
  const messageDate = new Date(message.creation);
  const prevMessageDate = new Date(prevMessage.creation);
  const diffMinutes = (messageDate - prevMessageDate) / (1000 * 60);
  
  return diffMinutes < 5;
};

// Messages interleaved with one separator row per day
const displayMessages = computed(() => {
  if (!messages.value.length) return [];
  
  const result = [];
  let currentDate = null;
  
  // Process messages in reverse chronological order (newest to oldest)
  [...messages.value].reverse().forEach(message => {
    const messageDate = new Date(message.creation);
    const datePart = messageDate.toDateString();
    
    if (datePart !== currentDate) {
      currentDate = datePart;
      result.push({
        message_type: 'date',
        name: `date-${datePart}`,
        creation: message.creation,
        formattedDate: formatDate(messageDate)
      });
    }
    
    result.push(message);
  });
  
  return result;
});

const formatDate = (date) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (date.toDateString() === today.toDateString()) {
    return t('channels.time.today');
  } else if (date.toDateString() === yesterday.toDateString()) {
    return t('channels.time.yesterday');
  } else {
    return date.toLocaleDateString(undefined, { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  }
};

const formatTime = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
};

const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

const scrollToBottom = (immediate = false) => {
  const doScroll = () => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
    if (bottomAnchor.value) {
      bottomAnchor.value.scrollIntoView({ behavior: 'auto' });
    }
  };
  if (immediate) {
    doScroll();
  } else {
    setTimeout(doScroll, 50);
  }
};

// Track whether user is near the bottom to avoid disrupting reading older messages
const BOTTOM_LOCK_THRESHOLD_PX = 80;
const isUserNearBottom = ref(true);
const forceScrollToBottom = ref(false);

const updateIsUserNearBottom = () => {
  const el = messagesContainer.value;
  if (!el) return;
  const distanceFromBottom = el.scrollHeight - (el.scrollTop + el.clientHeight);
  isUserNearBottom.value = distanceFromBottom <= BOTTOM_LOCK_THRESHOLD_PX;
};

const scrollToBottomReliable = (attempts = 3) => {
  let remaining = Math.max(1, attempts);
  const tick = () => {
    scrollToBottom(true);
    remaining -= 1;
    if (remaining > 0) {
      requestAnimationFrame(tick);
    }
  };
  requestAnimationFrame(tick);
};

const autoResizeTextarea = () => {
  const textarea = messageInput.value;
  if (!textarea) return;
  
  const isSingleLine = !textarea.value.includes('\n') && textarea.value.length < 50;
  
  // Vertically center single-line content
  textarea.style.lineHeight = isSingleLine ? '40px' : '1.25rem';
  
  // Reset height first to get the correct scrollHeight
  textarea.style.height = 'auto';
  
  if (isSingleLine) {
    textarea.style.height = '40px';
  } else {
    // Set a minimum height of 40px and a maximum of 150px
    const newHeight = Math.min(Math.max(textarea.scrollHeight, 40), 150);
    textarea.style.height = `${newHeight}px`;
  }
  
  // Prevent scrollbars for single line text
  textarea.style.overflowY = isSingleLine ? 'hidden' : 'auto';
};

// Insert emoji at current caret position within the textarea
const insertEmojiAtCaret = (emoji) => {
  const textarea = messageInput.value;
  if (!textarea) {
    newMessage.value += emoji;
    return;
  }
  const start = textarea.selectionStart ?? newMessage.value.length;
  const end = textarea.selectionEnd ?? newMessage.value.length;
  const before = newMessage.value.slice(0, start);
  const after = newMessage.value.slice(end);
  newMessage.value = `${before}${emoji}${after}`;
  nextTick(() => {
    try {
      // Do not change keyboard state on native mobile
      const isNative = Capacitor.isNativePlatform();
      const platform = isNative ? Capacitor.getPlatform() : '';
      const isMobile = isNative && (platform === 'android' || platform === 'ios');
      const caret = start + emoji.length;
      if (!isMobile) {
        textarea.focus();
      }
      textarea.setSelectionRange(caret, caret);
      autoResizeTextarea();
    } catch {}
  });
};

const toggleEmojiPicker = () => {
  if (isReadOnly.value) return;
  showEmojiPicker.value = !showEmojiPicker.value;
};

const onEmojiSelected = (emoji) => {
  insertEmojiAtCaret(emoji);
  showEmojiPicker.value = false;
};

const sendMessage = async () => {
  // Prevent duplicate sends within a short timeframe
  if (isSending.value) return;

  const text = newMessage.value.trim();
  const files = selectedFiles.value || [];

  // Do not proceed if there's nothing to send
  if (!text && files.length === 0) return;

  // Optimistically clear the UI immediately
  newMessage.value = '';
  selectedFiles.value = [];
  if (messageInput.value) messageInput.value.style.height = 'auto';
  if (contentEditableDiv.value) contentEditableDiv.value.innerText = '';
  // Ensure the textarea collapses back to single line
  nextTick(() => {
    try {
      if (messageInput.value) {
        messageInput.value.style.height = '40px';
        messageInput.value.style.lineHeight = '40px';
        messageInput.value.style.overflowY = 'hidden';
      }
    } catch {}
  });

  // Disable further sends until this one finishes
  isSending.value = true;

  // Prepare payload
  const filesToUpload = files.length > 0 ? files.map(pf => pf.file) : [];

  try {
    await sendMessageToChannel({
      text,
      files: filesToUpload
    });
  } catch (err) {
    console.error('Failed to send message:', err);
  } finally {
    // Release any object URLs to prevent memory leaks
    if (files.length > 0) {
      for (const processedFile of files) {
        if (processedFile.previewUrl) {
          URL.revokeObjectURL(processedFile.previewUrl);
        }
      }
    }
    isSending.value = false;
  }

  // On web, refocus the input (avoid auto-focus on native mobile)
  const isNativePlatform = Capacitor.isNativePlatform();
  const isMobilePlatform = isNativePlatform && (Capacitor.getPlatform() === 'android' || Capacitor.getPlatform() === 'ios');
  if (!isMobilePlatform && messageInput.value) {
    messageInput.value.focus();
  }
};

const handleNewMessage = (event) => {
  const detail = event.detail;
  if (detail && detail.channelId === channelId.value) {
    // This should automatically get handled in the useChatMessages composable
    // But we can scroll to bottom when a new message arrives
    // Only scroll if not loading older messages
    if (!isFetchingEarlier.value) {
      nextTick(() => {
        scrollToBottom(true);
      });
    }
  }
};

const openFileSelector = () => {
  fileInput.value?.click();
};

const handleFileSelected = (event) => {
  const files = Array.from(event.target.files);
  
  // Process files before adding them to the selectedFiles
  const processedFiles = files.map(file => {
    // Check if it's an image file based on MIME type
    const isImage = file.type.startsWith('image/');
    
    return {
      file,
      isImage,
      // The message type will be set server-side based on the file type
      messageType: isImage ? 'Image' : 'File',
      name: file.name,
      size: file.size,
      mime_type: file.type,
      // Create a temporary URL for preview if it's an image
      previewUrl: isImage ? URL.createObjectURL(file) : null
    };
  });
  
  selectedFiles.value = processedFiles;
  
  // Show a status message if files are selected
  if (processedFiles.length > 0) {
    const imageCount = processedFiles.filter(f => f.isImage).length;
    const fileCount = processedFiles.length - imageCount;
    
    let message = '';
    if (imageCount > 0) {
      message += `${imageCount} image${imageCount > 1 ? 's' : ''}`;
    }
    if (fileCount > 0) {
      if (message) message += ' and ';
      message += `${fileCount} file${fileCount > 1 ? 's' : ''}`;
    }
    message += ' selected for upload';
  }
  
  // Clear the input to allow selecting the same file again
  event.target.value = '';
};

const goBack = () => {
  router.push('/chat');
};

const openChannelInfo = () => {
  router.push(`/chat/${channelId.value}/info`);
};

const searchMembers = () => {
  // This is now in the AddMembersPopup component
};

const toggleUserSelection = (user) => {
  // This is now in the AddMembersPopup component
};

const addMembersToChannel = async () => {
  // This is now in the AddMembersPopup component
};

// Update the fetchRavenUsers function
const fetchRavenUsers = async () => {
  try {
    const response = await axios.get('/api/method/raven.api.raven_users.get_list');
    
    // Update allRavenUsers ref if the composable isn't updating it
    if (response.data.message && Array.isArray(response.data.message)) {
      // Check if allRavenUsers is a ref (with a value property) or a direct array
      if (allRavenUsers && typeof allRavenUsers === 'object' && 'value' in allRavenUsers) {
        allRavenUsers.value = response.data.message;
      }
    }
    
    return response.data;
  } catch (error) {
    console.error('Error fetching users:', error);
    return null;
  }
};

// Simplify the debug button function
const showDebugInfo = () => {
  // Debug button functionality removed
};

// Add computed property to check if current user is a channel admin
const isChannelAdmin = computed(() => {
  // Find the current user in the channel members list
  const currentUser = channelMembers.value.find(member => member.name === currentUserId.value);
  
  // Return true if admin or if data isn't loaded yet but user is admin elsewhere
  return currentUser?.is_admin === 1 || currentUser?.is_admin === true;
});

// Get channel type class for styling
const getChannelTypeClass = () => {
  if (isDm.value) return '';
  
  // Use the channel.type field
  const type = channel.value?.type ? channel.value.type.toLowerCase() : '';
  
  switch (type) {
    case 'open':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'private':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'public':
    default:
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
  }
};

// Get user display name - completely rewritten for clarity
const getUserDisplayName = (userId) => {
  // Early exit if no userId
  if (!userId) return 'Unknown User';
  
  // Check if this is the current user
  if (userId === currentUserId.value || userId === 'current_user') {
    return t('channels.messages.you');
  }
  
  // For DM channels, display the other person's name
  if (isDm.value && channel.value?.other_user_name) {
    return channel.value.other_user_name;
  }
  
  // Look up the user in channel members
  const member = channelMembers.value?.find(m => m.name === userId);
  if (member && member.full_name) {
    return member.full_name;
  }
  
  // See if there's a display name in the message itself
  const msg = messages.value?.find(m => m.owner === userId);
  if (msg && msg.owner_name && msg.owner_name !== userId) {
    return msg.owner_name;
  }
  
  // Try to find the user in all Raven users
  const user = allRavenUsers.value?.find(u => u.name === userId);
  if (user && user.full_name) {
    return user.full_name;
  }
  
  // Last resort - return loading placeholder instead of exposing userId/email
  return null;
};

// Add function to fetch current user data
const fetchCurrentUserData = async () => {
  try {
    // First get user ID if not already set
    if (!currentUserId.value) {
      const userResponse = await axios.get('/api/method/frappe.auth.get_logged_user');
      currentUserId.value = userResponse.data.message;
    }
    
    // Use the correct endpoint for getting current user data with avatar
    const profileResponse = await axios.get('/api/method/raven.api.raven_users.get_current_raven_user');
    
    if (profileResponse.data && profileResponse.data.message) {
      currentUser.value = profileResponse.data.message;
    }
  } catch (error) {
    console.error('Error fetching current user data:', error);
    
    // Fallback - try to get user from all users
    if (allRavenUsers.value && allRavenUsers.value.length > 0) {
      const userInList = allRavenUsers.value.find(u => u.name === currentUserId.value);
      if (userInList) {
        currentUser.value = userInList;
      }
    }
  }
};

// Update the chat header to use peer avatar from channel data
const getChatHeaderAvatar = () => {
  if (isDm.value) {
    // Get avatar directly from channel data
    if (channel.value) {
      if (channel.value.user_image) {
        return channel.value.user_image;
      }
      
      if (channel.value.peer_user_avatar) {
        return channel.value.peer_user_avatar;
      }
      
      // Get avatar from peer user in all users list if available
      if (channel.value.peer_user_id) {
        const peerUser = allRavenUsers.value?.find(user => user.name === channel.value.peer_user_id);
        if (peerUser && peerUser.user_image) {
          return peerUser.user_image;
        }
      }
    }
  }
    return null;
};

// Preload avatars for channel members and message users for better performance
const preloadChannelAvatars = async () => {
  const avatarsToPreload = new Set();
  
  // Add channel members' avatars
  if (channelMembers.value && channelMembers.value.length > 0) {
    channelMembers.value.forEach(member => {
      if (member.user_image) {
        avatarsToPreload.add(member.user_image);
      }
    });
  }
  
  // Add message users' avatars from recent messages
  if (messages.value && messages.value.length > 0) {
    messages.value.slice(-20).forEach(message => { // Only preload last 20 messages' avatars
      const userImage = getUserImage(message.owner);
      if (userImage) {
        avatarsToPreload.add(userImage);
      }
    });
  }
  
  // Add DM peer avatar
  if (isDm.value) {
    const chatHeaderAvatar = getChatHeaderAvatar();
    if (chatHeaderAvatar) {
      avatarsToPreload.add(chatHeaderAvatar);
    }
  }
  
  // Add current user avatar
  if (currentUser.value?.user_image) {
    avatarsToPreload.add(currentUser.value.user_image);
  }
  
  // Preload all collected avatars in parallel (but limit concurrency)
  const avatarArray = Array.from(avatarsToPreload);
  const batchSize = 5; // Preload 5 avatars at a time to avoid overwhelming the server
  
  for (let i = 0; i < avatarArray.length; i += batchSize) {
    const batch = avatarArray.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(avatar => preloadAvatar(avatar))
    );
  }
};

// Add refs for delete functionality
const showDeleteConfirmation = ref(false);
const isDeletingChannel = ref(false);

// Loading states for different sections
const isLoadingHeader = ref(true);
const isLoadingMessages = ref(true);

// Confirm delete channel
const confirmDeleteChannel = () => {
  showDeleteConfirmation.value = true;
};

// Delete channel
const deleteChannel = async () => {
  if (!channel.value || !channel.value.name) return;
  
  isDeletingChannel.value = true;
  
  try {
    // Call the delete endpoint
    await axios.delete(`/api/resource/Raven Channel/${channel.value.name}`);
    
    // Close the confirmation dialog
    showDeleteConfirmation.value = false;
    
    // Navigate back to the chat list
    router.push('/chat');
  } catch (error) {
    console.error('Error deleting channel:', error);
    // Show error message
    alert('Failed to delete channel. Please try again later.');
  } finally {
    isDeletingChannel.value = false;
  }
};


// Track visit when switching between channels
watch(
  () => route.params.id,
  (newId, oldId) => {
    if (oldId && oldId !== newId) {
      // Mark all messages as read for the previous channel using debounced utility
      markChannelAsRead(oldId, 'channel-switch')
        .catch(error => console.error('Error marking messages as read on channel switch:', error));
    }
  }
);

// Make sure onBeforeUnmount definitely tracks the visit 
onBeforeUnmount(() => {
  const id = channelId.value;
  if (id) {
    // Mark all messages as read when unmounting using debounced utility
    markChannelAsRead(id, 'component-unmount')
      .catch(error => console.error('Error marking messages as read on unmount:', error));
  }
});

// Inside the script section where other event listeners are defined
const handleNewMessageReceived = (event) => {
  const messageData = event.detail?.message;
  if (messageData) {
    // Only process if this belongs to our channel
    if (messageData.channel === channelId.value) {
      // Preload avatar for the new message sender
      if (messageData.owner) {
        const userImage = getUserImage(messageData.owner);
        if (userImage) {
          preloadAvatar(userImage).catch(() => {});
        }
      }
      
      // No need to modify the message object - it's already properly structured
      // Scroll to bottom when new message arrives, but only if not loading older messages
    if (!isFetchingEarlier.value) {
      scrollToBottom(true);
    }
    }
  }
};

// Auto-scroll when new messages arrive only if user is at/near bottom
watch(() => messages.value.length, (newLength, oldLength) => {
  if (newLength > oldLength && !isFetchingEarlier.value) {
    if (isUserNearBottom.value || forceScrollToBottom.value) {
      scrollToBottomReliable();
      forceScrollToBottom.value = false;
    }
  }
});

// On any messages mutation, keep pinned only if user is near bottom
watch(messages, () => {
  if (!isFetchingEarlier.value && (isUserNearBottom.value || forceScrollToBottom.value)) {
    nextTick(() => {
      scrollToBottomReliable();
      forceScrollToBottom.value = false;
    });
  }
});

// New methods for options menu and leave channel
const toggleOptionsMenu = () => {
  showOptionsMenu.value = !showOptionsMenu.value;
};

// Helper function to open members popup
const openMembersPopup = () => {
  showMembersPopup.value = true;
  showOptionsMenu.value = false; // Close options menu
};

const confirmLeaveChannel = () => {
  showLeaveConfirmation.value = true;
  showOptionsMenu.value = false; // Close options menu
  showMembersPopup.value = false; // Close members popup if open
};

const cancelLeaveChannel = () => {
  showLeaveConfirmation.value = false;
};

const leaveChannel = async () => {
  if (!channel.value || !channel.value.name) return;
  
  isLeavingChannel.value = true;
  
  try {
    // Mark all messages as read before leaving using debounced utility
    await markChannelAsRead(channelId.value, 'leave-channel');

    // Leave the channel
    await axios.post('/api/method/raven.api.raven_channel.leave_channel', {
      channel_id: channelId.value
    });
    
    showLeaveConfirmation.value = false;

    // Navigate back to the chat list
    router.push('/chat');
    
    // Optionally trigger a global channel list refresh
    window.app?.refreshChannels();
    
  } catch (error) {
    console.error('Error leaving channel:', error);
    alert('Failed to leave channel. Please try again.');
  } finally {
    isLeavingChannel.value = false;
  }
};

// Computed property to check if the current user is a member of the channel
const isCurrentUserMember = computed(() => {
  const userId = currentUserId.value;
  const members = channelMembers.value;
  const isMember = members && members.length > 0 && members.some(member => member.name === userId);

  if (!userId || !members || members.length === 0) {
    return false;
  }
  return isMember;
});

// Computed property to determine if the chat should be read-only
const isReadOnly = computed(() => {
  // Only public channels can potentially be read-only for non-members
  if (channel.value?.type === 'Public' && !isCurrentUserMember.value) {
    return true;
  }
  return false;
});

// Add the handleClickOutside function
const handleClickOutside = (event) => {
  // Close options menu when clicking outside
  if (showOptionsMenu.value) {
    const optionsMenuButton = event.target.closest('.options-menu-button');
    const optionsMenu = event.target.closest('.options-menu');
    if (!optionsMenuButton && !optionsMenu) {
      showOptionsMenu.value = false;
    }
  }

  // Close emoji picker when clicking outside its panel and toggle
  if (showEmojiPicker.value) {
    const isEmojiPanel = event.target.closest('.emoji-picker');
    const isEmojiToggle = event.target.closest('.emoji-toggle-button');
    if (!isEmojiPanel && !isEmojiToggle) {
      showEmojiPicker.value = false;
    }
  }
};

// Image preview
const showImagePreview = ref(false);
const previewImage = ref(null);

// Open image preview in full size
const openImagePreview = (message) => {
  // Make sure we have a file with a URL
  if (!message || !message.file) {
    console.error('Cannot open preview: Invalid message or missing file');
    return;
  }
  
  previewImage.value = message;
  showImagePreview.value = true;
};

// Close image preview
const closeImagePreview = () => {
  showImagePreview.value = false;
  previewImage.value = null;
};

// Remove a file from the selected files list
const removeSelectedFile = (index) => {
  // Release object URL if it exists
  if (selectedFiles.value[index].previewUrl) {
    URL.revokeObjectURL(selectedFiles.value[index].previewUrl);
  }
  
  // Remove the file from the array
  selectedFiles.value.splice(index, 1);
};

// Helper function to determine if a message is an image type
const isImageMessage = (message) => {
  // Check if it's an image message based on message_type
  if (!message) return false;
  
  // Check message.message_type (case insensitive)
  if (message.message_type && typeof message.message_type === 'string') {
    const lowerMsgType = message.message_type.toLowerCase();
    if (lowerMsgType === 'image' || lowerMsgType.includes('image')) {
      return true;
    }
  }

  return false;
};

// Check if we're in light mode
const isLightMode = computed(() => {
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Add onInputFocus function after the autoResizeTextarea function
const onInputFocus = async () => {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    // Try to force keyboard to show with proper configuration
    try {
      // Force keyboard to show with proper settings
      await Keyboard.show();
    } catch (err) {
      console.error('Error showing keyboard:', err);
    }
  }
  // When user taps input we want to pin to bottom and keep pinned
  forceScrollToBottom.value = true;
  scrollToBottomReliable();
};

// Add onContentEditableInput function
const onContentEditableInput = (event) => {
  if (contentEditableDiv.value) {
    newMessage.value = contentEditableDiv.value.innerText;
  }
};

// Add isAndroidPlatform computed property
const isAndroidPlatform = computed(() => {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
});

// Load older messages without auto-scrolling to the bottom
const onShowEarlierMessages = async () => {
  if (!messagesContainer.value) return;

  isFetchingEarlier.value = true;
  await fetchEarlierMessages();
  nextTick(() => {
    isFetchingEarlier.value = false;
  });
};

</script>

<style scoped>
.chat-detail {
  height: 100vh;
  height: 100dvh;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  /* Account for navbar at bottom */
  padding-bottom: calc(var(--navbar-safe-height) + 0px);
}

.chat-header {
  background-color: var(--app-background);
  position: sticky;
  top: 0;
  z-index: 10;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.message-input-container {
  width: 100%;
  position: relative;
  padding-bottom: env(safe-area-inset-bottom);
}

/* Fix message input/button colors for light mode */
.message-input-container.bg-white {
  background-color: #ffffff !important;
}

.message-input-container.bg-background {
  background-color: var(--color-background) !important;
}

.send-btn {
  background-color: var(--accent-color);
}

.attachment-btn svg {
  stroke: #4B5563; /* Gray-600 for light */
}
:global(.dark) .attachment-btn svg {
  stroke: #D1D5DB; /* Gray-300 for dark */
}

/* Fix dropdown/popup styles */
.options-menu {
  background-color: white;
}
:global(.dark) .options-menu {
  background-color: #374151; /* Dark gray */
}

.options-menu button {
  color: #374151; /* Dark gray */
}
:global(.dark) .options-menu button {
  color: #F3F4F6; /* Light gray */
}
.options-menu button:hover {
  background-color: #F3F4F6; /* Light gray hover */
}
:global(.dark) .options-menu button:hover {
  background-color: #4B5563; /* Darker gray hover */
}

/* Fix popup backgrounds and text */
.bg-white {
  background-color: white;
}
:global(.dark) .bg-white {
  background-color: #1F2937; /* Adjust dark mode popup background */
}

.text-gray-900 {
  color: #111827;
}
:global(.dark) .text-gray-900 {
  color: #F9FAFB;
}

.text-gray-700 {
  color: #374151;
}
:global(.dark) .text-gray-700 {
  color: #D1D5DB;
}

.text-gray-500 {
  color: #6B7280;
}
:global(.dark) .text-gray-500 {
  color: #9CA3AF;
}

.border-gray-200 {
  border-color: #E5E7EB;
}
:global(.dark) .border-gray-200 {
  border-color: #374151;
}

/* Ensure primary avatar background/text is correct in light mode */
.bg-primary {
  background-color: var(--accent-color);
}
.bg-primary span {
  color: white;
  font-weight: 600;
}

/* Dark mode fixes for avatar - use class-based approach instead of media query */
:global(.dark) .bg-primary {
  background-color: #4B5563 !important; /* gray-600 - darker but not too dark */
}

:global(.dark) .bg-primary span, 
:global(.dark) .text-white {
  color: white !important;
  font-weight: 600;
}

.admin-badge {
  background-color: #EF4444;
  color: white;
}

.send-button {
  background-color: var(--accent-color);
}

/* Channel Type Badges */
.channel-type-badge.bg-blue-100 {
  background-color: #DBEAFE;
  color: #1E40AF;
}

/* Ensure hover states are distinct */
.hover\:bg-gray-100:hover {
  background-color: #F3F4F6;
}
:global(.dark) .hover\:bg-gray-700:hover {
  background-color: #374151;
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

/* Staggered skeleton animation for messages */
.message-skeleton:nth-child(2) .skeleton-loader {
  animation-delay: 0.1s;
}

.message-skeleton:nth-child(3) .skeleton-loader {
  animation-delay: 0.2s;
}

.message-skeleton:nth-child(4) .skeleton-loader {
  animation-delay: 0.3s;
}

.message-skeleton:nth-child(5) .skeleton-loader {
  animation-delay: 0.4s;
}

.message-skeleton:nth-child(6) .skeleton-loader {
  animation-delay: 0.5s;
}

.message-skeleton:nth-child(7) .skeleton-loader {
  animation-delay: 0.6s;
}

.message-skeleton:nth-child(8) .skeleton-loader {
  animation-delay: 0.7s;
}
</style> 