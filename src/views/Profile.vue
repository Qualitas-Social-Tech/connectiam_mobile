<script setup>
import { ref, watch, onMounted, onBeforeMount, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { setStoredLanguage } from '../utils/languageUtils';
import { THEMES, getStoredTheme, setStoredTheme } from '../utils/themeUtils';
import axiosInstance from '../services/api/axiosInstance';
import { authService } from '../services/authService';
import { useToast } from 'vue-toastification';
import { API_ENDPOINTS } from '../services/api/endpoints';
import NotificationSettingsToggle from '../components/NotificationSettingsToggle.vue';
import LanguageSelector from '../components/LanguageSelector.vue';
import { useAuthenticatedImage } from '../composables/useAuthenticatedImage';
import { getUserRoles } from '../utils/roleUtils';

// Log platform info when running on mobile
const logPlatformInfo = () => {
  if (window.Capacitor) {
    const platform = window.Capacitor.getPlatform();
  }
};

const router = useRouter();
const { t, locale } = useI18n();
const toast = useToast();

const languages = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Castellano' },
  { value: 'ca', label: 'Català' },
];

// Map locale code to display language
const localeToLanguage = {
  en: 'English',
  es: 'Castellano',
  ca: 'Català',
};

// Map display language to locale code
const languageToLocale = {
  English: 'en',
  Castellano: 'es',
  Català: 'ca',
};

const selectedLanguage = ref(localeToLanguage[locale.value] || 'English');
const selectedTheme = ref(getStoredTheme());
const currentUser = ref(null);
const isUploading = ref(false);
const userData = ref(null);
const showLogoutConfirmation = ref(false);

// Use authenticated image for user avatar
const userAvatarUrl = ref(null);
const { imageUri: authenticatedAvatarUri, isLoading: avatarLoading, error: avatarError } = useAuthenticatedImage(userAvatarUrl);

// Current user roles from bootinfo (filter out system roles)
const HIDDEN_ROLES = ['Raven User', 'All', 'Guest', 'Desk User'];
const userRoles = computed(() => (getUserRoles() || []).filter(r => !HIDDEN_ROLES.includes(r)));

watch(selectedLanguage, async (newValue) => {
  const newLocale = languageToLocale[newValue];
  locale.value = newLocale;
  setStoredLanguage(newLocale);
  // Force axios instance to update its headers
  axiosInstance.defaults.headers['Accept-Language'] = newLocale;
  
  // Sync language with Frappe user
  if (currentUser.value) {
    try {
      await axiosInstance.put(`/api/resource/User/${currentUser.value}`, {
        language: newLocale
      });
    } catch (error) {
      console.error('Error updating user language in Frappe:', error);
      toast.error(t('errors.languageUpdateFailed') || 'Failed to update language');
    }
  }
});

const handleThemeChange = (event) => {
  const newTheme = event.target.value;
  selectedTheme.value = newTheme;
  setStoredTheme(newTheme);
};

const showLogoutDialog = () => {
  showLogoutConfirmation.value = true;
};

const handleLogout = async () => {
  showLogoutConfirmation.value = false;
  try {
    const result = await authService.logout();
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(t('messages.logoutSuccess') || 'Logged out successfully');
      router.push('/login');
    }
  } catch (error) {
    console.error('Logout error:', error);
    toast.error(t('errors.logoutFailed') || 'Failed to logout');
  }
};

const fetchCurrentUser = async () => {
  try {
    // Get current user information
    const response = await axiosInstance.get(API_ENDPOINTS.GET_USER);
    if (response.data && response.data.message) {
      currentUser.value = response.data.message;
      fetchUserAvatar();
      fetchUserLanguage();
    }
  } catch (error) {
    console.error('Error fetching current user:', error);
  }
};

const fetchUserAvatar = async () => {
  try {
    if (!currentUser.value) return;
    
    // Clear current avatar URL
    userAvatarUrl.value = null;
    
    // Check if user has an avatar by getting user info from Frappe User resource
    const response = await axiosInstance.get(`/api/resource/User/${currentUser.value}`);

    if (response.data && response.data.data && response.data.data.user_image) {
      const imageUrl = response.data.data.user_image;
      // Set the URL for the authenticated image handler (add timestamp to bust cache)
      userAvatarUrl.value = `${imageUrl}?t=${Date.now()}`;
    }
  } catch (error) {
    console.error('Error fetching user avatar:', error.response?.data || error);
  }
};

const fetchUserLanguage = async () => {
  try {
    if (!currentUser.value) return;
    
    // Get user data including language from Frappe
    const response = await axiosInstance.get(`/api/resource/User/${currentUser.value}`);
    if (response.data && response.data.data) {
      userData.value = response.data.data;
      
      // If user has a language set in Frappe, update the local language
      if (userData.value.language) {
        const frappeLanguage = userData.value.language;

        // Only update if different from current language
        if (frappeLanguage !== languageToLocale[selectedLanguage.value]) {
          // Set local language if it's one of our supported languages
          if (localeToLanguage[frappeLanguage]) {
            selectedLanguage.value = localeToLanguage[frappeLanguage];
          }
        }
      }
    }
  } catch (error) {
    console.error('Error fetching user language:', error.response?.data || error);
  }
};

// Much simpler image picker that just uses the native file input
const pickImageAndroid = () => {
  // Just trigger the standard file input click - works on all platforms
  document.getElementById('avatarFileInput')?.click();
};

// Function to compress and resize image
const compressImage = (file, maxWidth = 800, maxHeight = 800, quality = 0.8) => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      // Calculate new dimensions while maintaining aspect ratio
      let { width, height } = img;
      
      if (width > height) {
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }
      }
      
      canvas.width = width;
      canvas.height = height;
      
      // Draw and compress
      ctx.drawImage(img, 0, 0, width, height);
      
      canvas.toBlob(resolve, 'image/jpeg', quality);
    };
    
    img.src = URL.createObjectURL(file);
  });
};

// Keep file upload handler separate
const handleFileUpload = async (file) => {
  if (!file) return;
  
  // Validate file type
  if (!file.type.startsWith('image/')) {
    toast.error('Please select a valid image file');
    return;
  }
  
  // Check file size limit (50MB)
  if (file.size > 50 * 1024 * 1024) {
    toast.error('File is too large. Maximum size is 50MB');
    return;
  }
  
  try {
    isUploading.value = true;
    
    // Check file size and compress if needed (compress if > 1MB)
    let fileToUpload = file;
    if (file.size > 1024 * 1024) {
      try {
        //toast.info('Compressing large image...');
        // avatar maximum 300x300px
        fileToUpload = await compressImage(file);
      } catch (compressionError) {
        console.error('Image compression failed:', compressionError);
        //toast.warning('Image compression failed, uploading original file...');
        fileToUpload = file; // Fall back to original file
      }
    }
    
    // Create FormData to upload the file
    const formData = new FormData();
    formData.append('file', fileToUpload, file.name); // Keep original filename
    formData.append('is_private', '1'); // Keep avatar public so it loads faster
    formData.append('doctype', 'User');
    formData.append('docname', currentUser.value);
    formData.append('fieldname', 'user_image');
    formData.append('cmd', 'upload_file');
    let response;
    // Use the existing axios instance (same as chat file uploads)
    try {
      response = await axiosInstance.post('/api/method/upload_file', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 120000, // Increased timeout for large files
        maxContentLength: 50 * 1024 * 1024, // 50MB max content length
        maxBodyLength: 50 * 1024 * 1024 // 50MB max body length
      });
    } catch (error) {
      console.error('Error uploading avatar with axiosInstance, trying with fetch:', error);
      // Try a simpler, more direct fallback approach with plain fetch API
      // Android fix...
      try {
        const fetchFormData = new FormData();
        fetchFormData.append('file', fileToUpload, file.name);
        fetchFormData.append('is_private', '1');
        fetchFormData.append('doctype', 'User');
        fetchFormData.append('docname', currentUser.value);
        fetchFormData.append('fieldname', 'user_image');
        fetchFormData.append('cmd', 'upload_file');
        
        const fetchResponse = await fetch(`${axiosInstance.defaults.baseURL}/api/method/upload_file`, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'X-Frappe-CSRF-Token': axiosInstance.defaults.headers.common['X-Frappe-CSRF-Token']
          },
          body: fetchFormData,
          credentials: 'include'
        });
        
        if (fetchResponse.ok) {
          response = { data: await fetchResponse.json() };
        } else {
          console.error('Fetch API upload failed:', fetchResponse.status, fetchResponse.statusText);
          throw new Error(`Fetch upload failed: ${fetchResponse.status} ${fetchResponse.statusText}`);
        }
      } catch (fetchError) {
        console.error('Fetch fallback error details:', fetchError);
        throw uploadError; // Throw the original error
      }
    } finally {
      isUploading.value = false;
    }
  
    const responseData = response.data;
    
    if (responseData && responseData.message) {
      // Get the file URL from the response
      const fileUrl = responseData.message.file_url;
      
      // Update User document with the new image URL
      try {
        await axiosInstance.put(`/api/resource/User/${currentUser.value}`, {
          user_image: fileUrl
        });
      } catch (updateError) {
        console.error('Error updating user with avatar:', updateError.response?.data || updateError);
      }
      // Update the Raven User document with the same image URL
      try {
          const ravenUserName = currentUser.value;
          
          // Update the Raven User document with the image URL
          await axiosInstance.put(`/api/resource/Raven User/${ravenUserName}`, {
            user_image: fileUrl
          });
      } catch (ravenError) {
        console.error('Error updating Raven User with avatar:', ravenError.response?.data || ravenError);
        // Continue - we don't want to fail the entire operation if this part fails
      }
      
      // Refetch the avatar to update UI
      await fetchUserAvatar();
      toast.success(t('messages.avatarUpdateSuccess'));
      
    } else {
      console.error('File upload response missing message:', responseData);
      toast.error(t('messages.avatarUpdateFailed'));
    }
  } catch (error) {
    console.error('Error uploading avatar:', error);
    toast.error(t('messages.avatarUpdateFailed') || 'Failed to update avatar');
  } finally {
    isUploading.value = false;
  }
};

// Update handleAvatarChange to use the new handleFileUpload function
const handleAvatarChange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  
  await handleFileUpload(file);
};

// Avatar load error is now handled by useAuthenticatedImage composable

// New function to handle language selection from component
const handleLanguageChange = async (languageName) => {
  selectedLanguage.value = languageName;
};

onMounted(() => {
  fetchCurrentUser();
  // Initialize Capacitor plugins
  logPlatformInfo();
});
</script>

<template>
  <div class="min-h-screen bg-app-background">
    <main class="p-4 pb-24 space-y-6">
      <!-- User Avatar Section -->
      <div class="bg-card-background rounded-lg p-4 text-center">
        <div class="mb-4 relative mx-auto w-20 h-20">
          <!-- Loading state for avatar -->
          <div 
            v-if="avatarLoading" 
            class="absolute inset-0 bg-gray-300 rounded-full flex items-center justify-center"
          >
            <div class="w-4 h-4 rounded-full bg-gray-500 animate-pulse"></div>
          </div>
          <!-- Avatar initials fallback -->
          <div 
            v-else-if="!authenticatedAvatarUri" 
            class="absolute inset-0 bg-accent rounded-full flex items-center justify-center"
          >
            <span class="text-lg text-white">{{ 
              currentUser ? currentUser.substring(0, 2).toUpperCase() : 'U' 
            }}</span>
          </div>
          <!-- Authenticated avatar image -->
          <img 
            v-else 
            :src="authenticatedAvatarUri" 
            class="absolute inset-0 w-full h-full object-cover rounded-full" 
            alt="User avatar"
          />
          
          <!-- Camera button -->
          <button 
            @click="pickImageAndroid"
            type="button"
            class="absolute -bottom-2 -right-2 cursor-pointer bg-accent text-white rounded-full p-2 shadow-md"
            :class="{ 'opacity-50': isUploading }"
            :disabled="isUploading"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          
          <!-- Standard HTML File Input - No Capacitor/Special Handling -->
          <input 
            id="avatarFileInput"
            type="file" 
            accept="image/jpeg, image/png, image/jpg" 
            @change="handleAvatarChange"
            class="hidden"
          />
          
          <div v-if="isUploading" class="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-full">
            <div class="spinner w-6 h-6"></div>
          </div>
        </div>
        <div v-if="userData && userData.full_name" class="text-primary text-sm font-medium">
          {{ userData.full_name }}
        </div>
        <div v-if="currentUser" class="text-secondary text-xs mt-1">
          {{ currentUser }}
        </div>
        <!-- Roles badges -->
        <div v-if="userRoles && userRoles.length" class="mt-2 flex flex-wrap gap-2 justify-center">
          <span
            v-for="role in userRoles"
            :key="role"
            class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20"
          >
            {{ t(`userTypes.${role.toLowerCase().replace(/\s+/g, '')}`) || role }}
          </span>
        </div>
      </div>

      <!-- Combined Settings Card: Language, Theme, and Push Notifications -->
      <div class="bg-card-background rounded-lg p-4 space-y-5">
      <!-- Language Selection -->
        <div>
        <label class="block text-sm text-secondary mb-2">{{
          t('fields.language')
        }}</label>
        <LanguageSelector
          :selected-language="selectedLanguage"
          :languages="languages"
          @language-selected="handleLanguageChange"
        />
      </div>

      <!-- Theme Selection -->
        <div>
        <label class="block text-sm text-secondary mb-2">
          {{ t('fields.colorTheme') }}
        </label>
        <select
          :value="selectedTheme"
          @change="handleThemeChange"
          class="w-full bg-app-background text-primary rounded-lg px-4 py-2 focus:outline-none focus:ring-1 focus:ring-accent"
        >
          <option value="light">
            {{ t('values.lightTheme') }}
          </option>
          <option value="dark">
            {{ t('values.darkTheme') }}
          </option> 
        </select>
      </div>

      <!-- Push Notifications -->
        <div>
        <label class="block text-sm text-secondary mb-2">
          {{ t('fields.notifications') || 'Notifications' }}
        </label>
        <NotificationSettingsToggle />
        </div>
      </div>
      
      <!-- Logout Button -->
      <button
        @click="showLogoutDialog"
        class="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-lg font-medium transition-colors mt-8"
      >
        {{ t('buttons.logout') }}
      </button>
      

    </main>

    <!-- Logout Confirmation Dialog -->
    <div
      v-if="showLogoutConfirmation"
      class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50"
    >
      <div class="bg-card-background rounded-lg p-6 max-w-sm w-full mx-4">
        <h3 class="text-lg font-medium text-primary mb-4">{{ t('messages.logoutConfirmTitle') }}</h3>
        <p class="text-secondary mb-6">{{ t('messages.logoutConfirmMessage') }}</p>
        <div class="flex justify-end space-x-3">
          <button
            @click="showLogoutConfirmation = false"
            class="px-4 py-2 text-gray-800 dark:text-white bg-gray-200 dark:bg-gray-700 rounded-md"
          >
            {{ t('buttons.cancel') }}
          </button>
          <button
            @click="handleLogout"
            class="px-4 py-2 text-white bg-red-500 rounded-md"
          >
            {{ t('buttons.confirm') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.spinner {
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top: 2px solid white;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>
