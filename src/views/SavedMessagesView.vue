<template>
  <div class="saved-messages-view h-full flex flex-col">
    <!-- Header -->
    <div class="header flex items-center p-4 border-b">
      <button @click="goBack" class="mr-3">
        <i class="fas fa-arrow-left"></i>
      </button>
      <h1 class="text-lg font-bold">Saved Items</h1>
    </div>

    <!-- Saved Messages -->
    <div class="saved-messages flex-1 overflow-y-auto">
      <div v-if="isLoading" class="flex justify-center items-center p-8">
        <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
      
      <div v-else-if="error" class="p-4 text-red-500 text-center">
        {{ error }}
      </div>
      
      <div v-else-if="savedMessages.length === 0" class="p-8 text-center text-gray-500">
        <div class="mb-4">
          <i class="fas fa-bookmark text-4xl opacity-30"></i>
        </div>
        <h3 class="font-medium text-lg mb-2">No saved items</h3>
        <p class="text-sm">
          When you save a message, it will appear here so you can easily find it later.
        </p>
      </div>
      
      <div v-else class="p-2">
        <div 
          v-for="item in savedMessages" 
          :key="item.message.name" 
          class="message-item p-3 mb-2 rounded-md bg-gray-50 dark:bg-gray-800"
        >
          <div class="flex items-center justify-between mb-2">
            <div class="channel-info flex items-center">
              <div v-if="item.channel_type === 'DM'" class="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-white mr-2">
                {{ getInitials(item.channel_name) }}
              </div>
              <div v-else class="w-6 h-6 rounded-md bg-gray-200 dark:bg-gray-700 flex items-center justify-center mr-2">
                <i class="fas fa-hashtag text-gray-500 dark:text-gray-400 text-xs"></i>
              </div>
              <span class="font-medium text-sm">{{ item.channel_name }}</span>
            </div>
            <div class="flex items-center">
              <span class="text-xs text-gray-500 mr-2">{{ formatDate(item.message.creation) }}</span>
              <button 
                @click="unsaveMessage(item.message)" 
                class="text-gray-500 hover:text-gray-700"
                title="Unsave"
              >
                <i class="fas fa-bookmark text-primary"></i>
              </button>
            </div>
          </div>
          
          <div class="message-sender flex items-center mb-1">
            <div class="w-5 h-5 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-gray-700 dark:text-gray-300 mr-2 text-xs">
              {{ getInitials(item.message.owner_name || item.message.owner) }}
            </div>
            <span class="text-xs font-medium">{{ item.message.owner_name || item.message.owner }}</span>
          </div>
          
          <div class="message-text text-sm" v-html="formatMessage(item.message.text)"></div>
          
          <!-- File attachments -->
          <div v-if="item.message.files && item.message.files.length" class="message-attachments mt-2">
            <div 
              v-for="file in item.message.files" 
              :key="file.name" 
              class="attachment p-2 rounded bg-gray-100 dark:bg-gray-700 mb-1 text-xs flex items-center"
            >
              <i class="fas fa-file mr-2 text-gray-500"></i>
              <span>{{ file.file_name }}</span>
              <button 
                @click="handleDownload(file.file_url, file.file_name)"
                class="ml-auto text-primary hover:underline"
                :disabled="isDownloading"
              >
                <i class="fas fa-download" :class="{ 'animate-spin': isDownloading }"></i>
              </button>
            </div>
          </div>
          
          <div class="mt-2 text-right">
            <button @click="openOriginalMessage(item)" class="text-xs text-primary hover:underline">
              View in conversation
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import axios from '../services/api/axiosInstance';
import DOMPurify from 'dompurify';
import { useToast } from 'vue-toastification';
import { useI18n } from 'vue-i18n';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { isNativeIOS, nativeGetBlob } from '../services/api/nativeHttp';

const router = useRouter();
const toast = useToast();
const { t: $t } = useI18n();
const savedMessages = ref([]);
const isLoading = ref(false);
const error = ref(null);
const isDownloading = ref(false);

onMounted(() => {
  fetchSavedMessages();
});

const fetchSavedMessages = async () => {
  isLoading.value = true;
  error.value = null;
  
  try {
    const response = await axios.get('/api/method/raven.api.message.get_saved_messages');
    
    if (response.data && response.data.message) {
      savedMessages.value = response.data.message;
    } else {
      savedMessages.value = [];
    }
  } catch (err) {
    console.error('Error fetching saved messages:', err);
    error.value = err.message || 'Failed to fetch saved messages';
  } finally {
    isLoading.value = false;
  }
};

const unsaveMessage = async (message) => {
  try {
    await axios.post('/api/method/raven.api.message.unsave_message', {
      message_id: message.name
    });
    
    // Remove the message from the saved messages list
    savedMessages.value = savedMessages.value.filter(item => item.message.name !== message.name);
  } catch (err) {
    console.error('Error unsaving message:', err);
  }
};

const openOriginalMessage = (item) => {
  router.push(`/chat/${item.channel_id}?message=${item.message.name}`);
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

const formatDate = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  
  if (diffInDays === 0) {
    // Today - show time
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } else if (diffInDays === 1) {
    // Yesterday
    return 'Yesterday';
  } else if (diffInDays < 7) {
    // Within the last week - show day name
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    // More than a week ago - show date
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
};

const formatMessage = (text) => {
  if (!text) return '';
  
  // Replace URLs with links
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const processedText = text.replace(urlRegex, (url) => {
    return `<a href="${url}" target="_blank" class="text-primary hover:underline">${url}</a>`;
  });
  
  // Sanitize HTML
  return DOMPurify.sanitize(processedText);
};

const goBack = () => {
  router.push('/chat');
};

// Convert blob to base64 for Capacitor
const blobToBase64 = (blob) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result.split(',')[1]; // Remove data:mime;base64, prefix
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Helper functions (similar to useAuthenticatedImage)
const isPrivateFile = (url) => {
  if (!url || typeof url !== 'string') return false;
  
  // Check if this looks like a private file path
  return url.includes('/private/files/') || 
         (url.startsWith('/files/') && url.includes('is_private')) ||
         (!url.startsWith('http') && !url.includes('/files/'));
};

const getPublicFileUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  
  // If it's already an absolute URL, use it directly
  if (url.startsWith('http')) {
    return url;
  }
  
  // Otherwise, prepend the Frappe API URL for public files
  return `${import.meta.env.VITE_FRAPPE_API_URL}${url}`;
};

// Enhanced download handler with authentication fallback (like avatars)
const downloadWithFallback = async (filePath, fileName) => {
  const downloadFileName = fileName || 'download';


  // Method 1: Try authenticated download for private files
  if (isPrivateFile(filePath)) {
    try {
      
      if (Capacitor.isNativePlatform() && isNativeIOS()) {
        const blob = await nativeGetBlob(filePath, '*/*');
        const base64Data = await blobToBase64(blob);
        const cleanFileName = downloadFileName.replace(/[<>:"/\\|?*]/g, '_');
        const result = await Filesystem.writeFile({
          path: cleanFileName,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true
        });
        toast.success($t('files.messages.fileSavedToDocuments', { fileName: cleanFileName }));
        return result;
      } else {
        const response = await axios.get(filePath, {
          responseType: 'blob',
          headers: {
            'Accept': '*/*',
          },
          timeout: 30000
        });
        if (response.data) {
          if (Capacitor.isNativePlatform()) {
            const base64Data = await blobToBase64(response.data);
            const cleanFileName = downloadFileName.replace(/[<>:"/\\|?*]/g, '_');
            const result = await Filesystem.writeFile({
              path: cleanFileName,
              data: base64Data,
              directory: Directory.Documents,
              recursive: true
            });
            toast.success($t('files.messages.fileSavedToDocuments', { fileName: cleanFileName }));
            return result;
          } else {
            const objectUrl = URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = downloadFileName;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
            return;
          }
        }
      }
    } catch (authError) {
      console.warn('Authenticated download failed, trying public URL fallback:', authError);
      
      // Don't throw immediately - try fallback approach
    }
  }

  // Method 2: Fallback to public URL approach
  try {
    
    const publicUrl = getPublicFileUrl(filePath);
    if (!publicUrl) {
      throw new Error('Could not construct public URL');
    }

    const response = await axios.get(publicUrl, {
      responseType: 'blob',
      headers: {
        'Accept': '*/*',
      },
      timeout: 30000
    });

    if (response.data) {
      if (Capacitor.isNativePlatform()) {
        // Convert blob to base64 for Capacitor
        const base64Data = await blobToBase64(response.data);
        const cleanFileName = downloadFileName.replace(/[<>:"/\\|?*]/g, '_');
        
        const result = await Filesystem.writeFile({
          path: cleanFileName,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true
        });
        
        toast.success($t('files.messages.fileSavedToDocuments', { fileName: cleanFileName }));
        return result;
      } else {
        // Web download
        const objectUrl = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = downloadFileName;
        link.target = '_blank';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        return;
      }
    }
  } catch (publicError) {
    console.error('Public URL download also failed:', publicError);
    throw new Error(`Download failed: ${publicError.message}`);
  }
};

// Main download handler that detects platform
const handleDownload = async (fileUrl, fileName) => {
  if (isDownloading.value) return;
  
  isDownloading.value = true;
  
  try {
    if (!fileUrl) {
      console.error('No file URL available for download');
      toast.error($t('files.messages.noFileUrlError'));
      return;
    }
    
    await downloadWithFallback(fileUrl, fileName);
  } catch (error) {
    console.error('Download failed:', error);
    toast.error($t('files.messages.downloadFailed', { error: error.message }));
  } finally {
    isDownloading.value = false;
  }
};
</script>

<style scoped>
.saved-messages-view {
  background-color: var(--color-background);
}

/* Loading animation for download button */
.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style> 