<template>
  <div class="message-item mb-4" :class="{ 'pl-12': shouldGroup && !isSystemMessage }">
    <!-- Message header (sender info) -->
    <div v-if="!shouldGroup && !isSystemMessage" class="message-header flex items-start mb-1">
      <div class="mr-2">
        <UserAvatar 
          :user-image="userImage"
          :fallback-name="userName"
          :user-id="message.owner"
          :show-online-status="true"
          size="w-10 h-10"
        />
      </div>
      <div>
        <div class="flex items-center">
          <!-- Skeleton loading placeholder for username -->
          <div v-if="!userName" class="skeleton-loader h-4 w-20 rounded bg-gray-200 dark:bg-gray-700"></div>
          <!-- Actual username -->
          <span v-else class="font-bold text-sm" :class="isLightMode ? 'light-text' : 'text-gray-900 dark:text-white'">{{ userName }}</span>
          <span class="text-xs ml-2" :class="isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-300'">{{ formattedTime }}</span>
        </div>
        <!-- Roles under sender name for group chats -->
        <div v-if="!isDm && userRoles && userRoles.length" class="flex flex-wrap gap-1 mt-0.5">
          <span 
            v-for="role in userRoles" 
            :key="role" 
            class="px-2 py-0.5 text-xs rounded-full role-badge"
            :class="getRoleBadgeClass(role)"
          >
            {{ role }}
          </span>
        </div>
      </div>
    </div>

    <!-- Message content -->
    <div 
      class="message-content" 
      :class="{ 'ml-12': !shouldGroup && !isSystemMessage }"
    >
      <!-- System message -->
      <div 
        v-if="isSystemMessage && message.text" 
        class="system-message text-xs mb-1"
        :class="isLightMode ? 'system-light' : 'system-dark'"
      >
        <span class="mr-2 whitespace-nowrap">{{ formattedTime }}</span>
        <span class="system-message-text italic" :lang="locale" v-html="formattedText"></span>
      </div>
      <!-- Text message -->
      <div 
        v-if="message.text && !isSystemMessage && message.message_type !== 'Image' && message.message_type !== 'File' && message.message_type !== 'Poll'" 
        class="message-text text-sm mb-1 break-words" 
        :class="isLightMode ? 'light-text' : 'text-gray-900 dark:text-white'"
        :lang="locale"
        v-html="formattedText"
      ></div>
      
      <!-- Image message -->
      <div v-if="message.message_type === 'Image' && message.file" class="mb-2">
        <!-- Loading state for image -->
        <div v-if="imageLoading" class="rounded max-w-full bg-gray-200 flex items-center justify-center" style="height: 200px; border: 1px solid #eee;">
          <div class="text-gray-500">Loading image...</div>
        </div>
        <!-- Error state for image -->
        <div v-else-if="imageError" class="rounded max-w-full bg-red-100 border border-red-300 p-4 text-red-700">
          <div class="flex items-center">
            <i class="fas fa-exclamation-triangle mr-2"></i>
            <span>Failed to load private image</span>
          </div>
        </div>
        <!-- Image display -->
        <img 
          v-else-if="authenticatedImageUri"
          :src="authenticatedImageUri" 
          :alt="message.name" 
          class="rounded max-w-full" 
          style="max-height: 300px; border: 1px solid #eee;" 
          @click="$emit('view-image', message)"
          @error="handleImageError"
        />
        <div class="image-caption text-xs mt-1" :class="isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-300'">
          <div class="flex items-center">
            <span>{{ message.content || message.text || 'Image' }}</span>
                            <button 
                  @click="handleDownload(message.file, message.name, 'image')"
                  class="ml-2 text-primary hover:underline"
                  :disabled="isDownloading"
                >
                  <i class="fas fa-download" :class="{ 'animate-spin': isDownloading }"></i>
                </button>
          </div>
        </div>
      </div>
      
      <!-- File message -->
      <div v-if="message.message_type === 'File' && message.file" class="file-attachment mb-2">
        <div class="inline-block p-3 rounded border max-w-full cursor-pointer relative transition-colors hover:bg-gray-50 dark:hover:bg-gray-700" :class="[isLightMode ? 'light-file-attachment' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700', isOpening ? 'opacity-60 pointer-events-none' : '']" @click="handleOpen(message.file, message.name)">
          <div class="flex items-center">
            <div class="file-icon flex-shrink-0 mr-3">
              <i class="fas fa-file-alt text-2xl" :class="isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-400'"></i>
            </div>
            <div class="file-info flex-grow overflow-hidden">
              <div class="font-medium text-sm truncate" :class="isLightMode ? 'light-text' : 'text-gray-900 dark:text-white'">
                {{ message.content || message.text || getFileNameFromPath(message.file) }}
              </div>
              <div class="text-xs mt-1 flex items-center justify-between" :class="isLightMode ? 'light-text-secondary' : 'text-gray-500 dark:text-gray-300'">
                <span class="truncate">{{ getFileType(message.file) }}</span>
                <div class="flex items-center gap-4 ml-4">
                  <span class="inline-flex items-center gap-1 text-primary">
                    <i class="fas fa-external-link-alt text-[10px]"></i>
                    {{ $t('files.clickToOpen') }}
                  </span>
                  <button 
                    @click.stop="handleDownload(message.file, message.name, 'file')"
                    class="text-primary hover:underline"
                    :disabled="isDownloading"
                  >
                    <i class="fas fa-download mr-1" :class="{ 'animate-spin': isDownloading }"></i>
                    {{ $t('files.download') }}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div v-if="isOpening" class="absolute inset-0 z-10 flex items-center justify-center bg-black bg-opacity-10 dark:bg-opacity-20 rounded">
            <i class="fas fa-spinner animate-spin text-primary text-lg"></i>
          </div>
        </div>
      </div>
      
      <!-- Poll message -->
      <div v-if="message.message_type === 'Poll'" class="poll-message-container">
        <PollMessage :message="message" />
      </div>
      
      <!-- File attachments array - for messages with multiple files -->
      <div v-if="message.message_type !== 'Image' && message.message_type !== 'File' && message.files && message.files.length" class="message-attachments">
        <!-- We could implement multiple file handling here if needed -->
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import DOMPurify from 'dompurify';
import { useI18n } from 'vue-i18n';
import { useToast } from 'vue-toastification';
import { getStoredTheme, THEMES } from '../../utils/themeUtils';
import PollMessage from './PollMessage.vue';
import UserAvatar from '../common/UserAvatar.vue';
import { useAuthenticatedImage } from '../../composables/useAuthenticatedImage';
import axiosInstance from '../../services/api/axiosInstance';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { FileViewer } from '@capacitor/file-viewer';
import { isNativeIOS, nativeGetBlob } from '../../services/api/nativeHttp';

const { t: $t, locale } = useI18n();
const toast = useToast();

// Download state
const isDownloading = ref(false);
const isOpening = ref(false);

const props = defineProps({
  message: {
    type: Object,
    required: true
  },
  shouldGroup: {
    type: Boolean,
    default: false
  },
  userImage: {
    type: String,
    default: ''
  },
  userName: {
    type: String,
    default: 'Unknown User'
  },
  isDm: {
    type: Boolean,
    default: false
  },
  userRoles: {
    type: Array,
    default: () => []
  }
});

// Check if we're in light mode
const isLightMode = computed(() => {
  const theme = getStoredTheme();
  return theme === THEMES.LIGHT;
});

// Role badge class mapper (kept consistent with ChatView)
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

// System message check
const isSystemMessage = computed(() => props.message?.message_type === 'System');

const emit = defineEmits(['view-image']);

// Use authenticated image for message files (handles private files with SID cookies)
const messageFileUrl = computed(() => props.message.file);
const { imageUri: authenticatedImageUri, isLoading: imageLoading, error: imageError } = useAuthenticatedImage(messageFileUrl);

// Use authenticated image for user avatars
const userImageUrl = computed(() => props.userImage);
const { imageUri: authenticatedUserImageUri, isLoading: userImageLoading, error: userImageError } = useAuthenticatedImage(userImageUrl);

// Format the message timestamp
const formattedTime = computed(() => {
  if (!props.message?.creation) return '';
  const date = new Date(props.message.creation);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
});

// Format the message text with links
const formattedText = computed(() => {
  if (!props.message?.text) return '';
  
  // Replace URLs with links
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  let processedText = props.message.text.replace(urlRegex, (url) => {
    return `<a href="${url}" target="_blank" class="text-primary hover:underline">${url}</a>`;
  });
  
  // Check if the text contains HTML list tags already
  if (processedText.includes('<ol>') || processedText.includes('<ul>')) {
    // Sanitize HTML but preserve list tags and classes
    return DOMPurify.sanitize(processedText, {
      ALLOWED_TAGS: ['ol', 'ul', 'li', 'p', 'br', 'a', 'strong', 'em', 'span', 'div'],
      ALLOWED_ATTR: ['href', 'target', 'class']
    });
  }
  
  // If no HTML lists found, check for plain text list patterns and convert them
  const lines = processedText.split('\n');
  let inOrderedList = false;
  let inUnorderedList = false;
  const convertedLines = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Check for numbered list pattern (1., 2., 3., etc.)
    const numberedMatch = line.match(/^(\d+)\.\s*(.+)$/);
    if (numberedMatch) {
      if (!inOrderedList) {
        if (inUnorderedList) {
          convertedLines.push('</ul>');
          inUnorderedList = false;
        }
        convertedLines.push('<ol>');
        inOrderedList = true;
      }
      convertedLines.push(`<li>${numberedMatch[2]}</li>`);
      continue;
    }
    
    // Check for bullet point patterns (•, -, *, etc.)
    const bulletMatch = line.match(/^[•\-\*]\s*(.+)$/);
    if (bulletMatch) {
      if (!inUnorderedList) {
        if (inOrderedList) {
          convertedLines.push('</ol>');
          inOrderedList = false;
        }
        convertedLines.push('<ul>');
        inUnorderedList = true;
      }
      convertedLines.push(`<li>${bulletMatch[1]}</li>`);
      continue;
    }
    
    // Regular line - close any open lists
    if (inOrderedList) {
      convertedLines.push('</ol>');
      inOrderedList = false;
    }
    if (inUnorderedList) {
      convertedLines.push('</ul>');
      inUnorderedList = false;
    }
    
    if (line) {
      convertedLines.push(line);
    }
  }
  
  // Close any remaining open lists
  if (inOrderedList) {
    convertedLines.push('</ol>');
  }
  if (inUnorderedList) {
    convertedLines.push('</ul>');
  }
  
  const finalText = convertedLines.join('\n').replace(/\n/g, '<br>');
  
  // Sanitize HTML
  return DOMPurify.sanitize(finalText, {
    ALLOWED_TAGS: ['ol', 'ul', 'li', 'p', 'br', 'a', 'strong', 'em', 'span', 'div'],
    ALLOWED_ATTR: ['href', 'target', 'class']
  });
});

// Get initials from a name
const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

// Convert relative image URLs to absolute
const getImageUrl = (imageUrl) => {
  if (!imageUrl) return null;
  
  // If the URL is absolute (starts with http), use it directly
  if (imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // Otherwise, prepend the Frappe API URL 
  return `${import.meta.env.VITE_FRAPPE_API_URL}${imageUrl}`;
};

// Handle image loading errors
const handleImageError = (event) => {
  event.target.style.display = 'none';
  // Only if the next element is a span (initials fallback)
  if (event.target.nextElementSibling && event.target.nextElementSibling.tagName === 'SPAN') {
    event.target.nextElementSibling.style.display = 'block';
  }
};

// Extract file name from path
const getFileNameFromPath = (filePath) => {
  if (!filePath) return 'Unknown File';
  
  // Remove any query parameters first
  const pathWithoutQuery = filePath.split('?')[0];
  
  // Extract just the filename from the path
  const parts = pathWithoutQuery.split('/');
  const fileName = parts[parts.length - 1];
  
  // Decode URI components in case the filename is encoded
  try {
    return decodeURIComponent(fileName);
  } catch (e) {
    return fileName;
  }
};

// Get file type from file path
const getFileType = (filePath) => {
  if (!filePath) return $t('files.types.genericFile');
  
  const fileName = getFileNameFromPath(filePath);
  const extension = fileName.split('.').pop()?.toLowerCase();
  
  if (!extension) return $t('files.types.genericFile');
  
  // Map common extensions to translation keys
  const typeMap = {
    'pdf': 'files.types.pdfDocument',
    'doc': 'files.types.wordDocument',
    'docx': 'files.types.wordDocument',
    'xls': 'files.types.excelSpreadsheet',
    'xlsx': 'files.types.excelSpreadsheet',
    'ppt': 'files.types.powerpointPresentation',
    'pptx': 'files.types.powerpointPresentation',
    'txt': 'files.types.textDocument',
    'csv': 'files.types.csvFile',
    'zip': 'files.types.zipArchive',
    'rar': 'files.types.rarArchive',
    'mp3': 'files.types.audioFile',
    'mp4': 'files.types.videoFile',
    'avi': 'files.types.videoFile',
    'mov': 'files.types.videoFile'
  };
  
  const translationKey = typeMap[extension];
  if (translationKey) {
    return $t(translationKey);
  }
  
  return `${extension.toUpperCase()} ${$t('files.types.genericFile')}`;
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

// Native Capacitor download handler
const downloadFileNative = async (fileUrl, fileName) => {
  try {
    
    // Fetch file with authentication (prefer native HTTP on iOS)
    let blob;
    if (isNativeIOS()) {
      blob = await nativeGetBlob(fileUrl, '*/*');
    } else {
      const response = await axiosInstance.get(fileUrl, {
        responseType: 'blob',
        headers: {
          'Accept': '*/*',
        },
        timeout: 30000
      });
      if (!response.data) {
        throw new Error('No file data received');
      }
      blob = response.data;
    }
    
    // Convert blob to base64
    const base64Data = await blobToBase64(blob);
    
    // Clean filename - remove invalid characters for filesystem
    const cleanFileName = fileName.replace(/[<>:"/\\|?*]/g, '_');
    
    // Write file to Downloads directory
    const result = await Filesystem.writeFile({
      path: cleanFileName,
      data: base64Data,
      directory: Directory.Documents, // Use Documents instead of Downloads for better compatibility
      recursive: true
    });
    
    
    // Show success message
    toast.success(`File saved to Documents: ${cleanFileName}`);
    
    return result;
  } catch (error) {
    console.error('Native download failed:', error.message);
    
    // Provide more specific error messages
    if (error.response?.status === 404) {
      throw new Error(`File not found (404). URL: ${error.config?.url}`);
    } else if (error.response?.status === 401 || error.response?.status === 403) {
      throw new Error(`Authentication failed (${error.response.status}). Please log in again.`);
    } else {
      throw error;
    }
  }
};

// Web browser download handler
const downloadFileWeb = async (fileUrl, fileName) => {
  try {
    const response = await axiosInstance.get(fileUrl, {
      responseType: 'blob',
      headers: {
        'Accept': '*/*',
      },
      timeout: 30000
    });
    
    if (response.data) {
      // Create blob URL
      const blob = response.data;
      const objectUrl = URL.createObjectURL(blob);
      
      // Create temporary download link
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      link.target = '_blank';
      
      // Append to body, click, and remove
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Cleanup object URL after a short delay
      setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 1000);
      
    }
  } catch (error) {
    console.error('Web download failed:', error);
    throw error;
  }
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

// Open with default app (native) or in new tab (web)
const openWithFallback = async (filePath, fileName) => {
  // Extract filename
  let openFileName = fileName || getFileNameFromPath(filePath) || 'file';
  if (!openFileName.includes('.')) {
    const ext = filePath?.split('.').pop();
    if (ext && ext.length <= 5) openFileName += `.${ext}`;
  }

  if (Capacitor.isNativePlatform()) {
    // Native handling
    if (isPrivateFile(filePath)) {
      // Fetch with auth, save locally, then open
      let blob;
      if (isNativeIOS()) {
        blob = await nativeGetBlob(filePath, '*/*');
      } else {
        const response = await axiosInstance.get(filePath, {
          responseType: 'blob',
          headers: { 'Accept': '*/*' },
          timeout: 30000
        });
        if (!response.data) throw new Error('No file data received');
        blob = response.data;
      }
      const base64Data = await blobToBase64(blob);
      const cleanFileName = openFileName.replace(/[<>:"/\\|?*]/g, '_');
      const writeResult = await Filesystem.writeFile({
        path: cleanFileName,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true
      });

      // Try opening using different path variants if needed
      const candidatePaths = [writeResult.uri, writeResult.uri?.replace('file://', '')].filter(Boolean);
      let lastError = null;
      for (const candidate of candidatePaths) {
        try {
          await FileViewer.openDocumentFromLocalPath({ path: candidate });
          return;
        } catch (e) {
          lastError = e;
        }
      }
      throw lastError || new Error('Unable to open saved file');
    } else {
      // Public URL can be opened directly
      const absoluteUrl = getPublicFileUrl(filePath);
      if (!absoluteUrl) throw new Error('Invalid URL');
      await FileViewer.openDocumentFromUrl({ url: absoluteUrl });
      return;
    }
  } else {
    // Web handling
    if (isPrivateFile(filePath)) {
      // Fetch with cookies, open blob URL in new tab
      const response = await axiosInstance.get(filePath, {
        responseType: 'blob',
        headers: { 'Accept': '*/*' },
        timeout: 30000
      });
      if (!response.data) throw new Error('No file data received');
      const objectUrl = URL.createObjectURL(response.data);
      window.open(objectUrl, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } else {
      const absoluteUrl = getPublicFileUrl(filePath);
      if (!absoluteUrl) throw new Error('Invalid URL');
      window.open(absoluteUrl, '_blank', 'noopener');
    }
  }
};

// Click handler for opening files
const handleOpen = async (filePath, fileName) => {
  try {
    if (isOpening.value) return;
    isOpening.value = true;
    await openWithFallback(filePath, fileName);
  } catch (error) {
    console.error('Open failed:', error);
    toast.error($t('files.messages.downloadFailed', { error: error.message }));
  }
  finally {
    isOpening.value = false;
  }
};

// Enhanced download handler with authentication fallback (like avatars)
const downloadWithFallback = async (filePath, fileName) => {
  // Extract filename from the original filename or path
  let downloadFileName = fileName || getFileNameFromPath(filePath);
  
  // Ensure filename has extension
  if (!downloadFileName.includes('.')) {
    // Try to get extension from file path
    const extension = filePath.split('.').pop();
    if (extension && extension.length <= 4) {
      downloadFileName += `.${extension}`;
    }
  }


  // Method 1: Try authenticated download for private files
  if (isPrivateFile(filePath)) {
    try {
      
      const response = await axiosInstance.get(filePath, {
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

    const response = await axiosInstance.get(publicUrl, {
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
const handleDownload = async (filePath, fileName, type) => {
  if (isDownloading.value) return;
  
  isDownloading.value = true;
  
  try {
    await downloadWithFallback(filePath, fileName);
  } catch (error) {
    console.error('Download failed:', error);
    toast.error($t('files.messages.downloadFailed', { error: error.message }));
  } finally {
    isDownloading.value = false;
  }
};
</script>

<style scoped>
/* Light mode specific styles */
.light-text {
  color: #111827 !important; /* Dark gray */
}

.light-text-secondary {
  color: #374151 !important; /* Medium gray */
}

.light-file-attachment {
  background-color: white !important;
  border-color: #E5E7EB !important;
}

/* Image attachments */
.image-attachment {
  max-width: 100%;
  margin-bottom: 0.5rem;
  border-radius: 0.375rem;
  overflow: hidden;
}

.image-container {
  position: relative;
  display: inline-block;
}

.image-container img {
  cursor: pointer;
  transition: opacity 0.2s;
}

.image-container img:hover {
  opacity: 0.9;
}

.image-caption {
  display: flex;
  align-items: center;
}

.bg-primary {
  background-color: var(--accent-color);
}

.bg-primary span {
  color: white;
  font-weight: 600;
}

/* Prefer natural hyphenation for normal words; still wrap long tokens */
.message-text {
  -webkit-hyphens: auto;
  -ms-hyphens: auto;
  hyphens: auto;
  word-break: normal;
  overflow-wrap: break-word; /* allow long tokens/URLs to wrap */
  line-break: auto;
}

.message-text a {
  /* URLs can break anywhere to avoid overflow */
  overflow-wrap: anywhere;
  word-break: break-all;
}

/* System message styles */
.system-message {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.system-light {
  color: #374151;
}

.system-dark {
  color: #9CA3AF;
}

/* List styling for message content - restore default list styles removed by Tailwind reset */
.message-text ol {
  list-style-type: decimal !important;
  margin-left: 1.5rem !important;
  margin-bottom: 0.5rem !important;
  padding-left: 0.5rem !important;
  display: block !important;
}

.message-text ul {
  list-style-type: disc !important;
  margin-left: 1.5rem !important;
  margin-bottom: 0.5rem !important;
  padding-left: 0.5rem !important;
  display: block !important;
}

.message-text li {
  margin-bottom: 0.25rem !important;
  display: list-item !important;
  margin-left: 0 !important;
  padding-left: 0 !important;
}

.message-text ol ol {
  list-style-type: lower-alpha !important;
  margin-top: 0.25rem !important;
}

.message-text ol ol ol {
  list-style-type: lower-roman !important;
}

.message-text ul ul {
  list-style-type: circle !important;
  margin-top: 0.25rem !important;
}

.message-text ul ul ul {
  list-style-type: square !important;
}

/* Handle rt-Text class and nested p tags in lists - make these even more specific */
.message-text ol li.rt-Text,
.message-text ul li.rt-Text {
  display: list-item !important;
  list-style-position: outside !important;
}

.message-text li.rt-Text p,
.message-text li p.rt-Text {
  margin: 0 !important;
  padding: 0 !important;
  display: inline !important;
}

.message-text .rt-Text {
  display: inherit !important;
  margin: 0 !important;
  padding: 0 !important;
}

/* Dark mode overrides - using Tailwind's dark: classes instead of global overrides */
@media (prefers-color-scheme: dark) {
  .message-item .message-text {
    color: #F9FAFB;
  }
  
  .message-item .text-gray-900 {
    color: #F9FAFB;
  }
  
  .message-item .text-gray-500 {
    color: #9CA3AF;
  }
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