<template>
  <div class="flex min-h-screen items-center justify-center bg-app-background p-4">
    <div class="w-full max-w-md rounded-lg bg-card p-6 shadow-lg">
      <!-- Language Selector -->
      <div class="mb-4 flex justify-end">
        <LanguageSelector @languageChanged="changeLanguage" />
      </div>
      
      <h1 class="mb-6 text-2xl font-bold text-primary">{{ t('login.title') }}</h1>
      
      <form @submit.prevent="handleLogin" class="space-y-4">
        <div>
          <label for="email" class="mb-1 block text-sm font-medium text-primary">{{ t('login.email') }}</label>
          <input 
            id="email" 
            v-model="email" 
            type="email" 
            required
            class="w-full rounded-md border border-divider bg-card-background p-2 text-primary focus:border-accent focus:outline-none"
            :placeholder="t('login.emailPlaceholder')"
            autocomplete="email"
          />
        </div>
        
        <div>
          <label for="password" class="mb-1 block text-sm font-medium text-primary">{{ t('login.password') }}</label>
          <div class="relative">
            <input 
              id="password" 
              v-model="password" 
              :type="showPassword ? 'text' : 'password'" 
              required
              class="w-full rounded-md border border-divider bg-card-background p-2 pr-10 text-primary focus:border-accent focus:outline-none"
              :placeholder="t('login.passwordPlaceholder')"
              autocomplete="current-password"
            />
            <button
              type="button"
              @click="togglePasswordVisibility"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-secondary hover:text-primary focus:outline-none"
            >
              <EyeIcon v-if="!showPassword" class="h-5 w-5" />
              <EyeSlashIcon v-else class="h-5 w-5" />
            </button>
          </div>
        </div>
        
        <div v-if="error" class="rounded-md bg-red-50 dark:bg-red-900/30 p-3 text-sm text-red-500 dark:text-red-400">
          {{ error }}
        </div>
        
        <button 
          type="submit" 
          class="w-full rounded-md bg-accent p-2 text-white transition hover:bg-opacity-90 focus:outline-none disabled:opacity-50"
          :disabled="loading"
        >
          <span v-if="loading">{{ t('login.loggingIn') }}</span>
          <span v-else>{{ t('login.loginButton') }}</span>
        </button>
      </form>
      
      <!-- SMS Login Section -->
      <div class="mt-6 border-t border-divider pt-6">
        <div class="text-center mb-4">
          <span class="text-sm text-secondary">{{ t('login.or') }}</span>
        </div>
        <button 
          @click="goToPhoneLogin"
          type="button"
          class="w-full rounded-md border border-accent p-2 text-accent transition hover:bg-accent hover:text-white focus:outline-none"
        >
          {{ t('login.phoneLoginButton') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { authService } from '../services/authService';
import { useToast } from 'vue-toastification';
import axiosInstance from '../services/api/axiosInstance';
import { API_ENDPOINTS } from '../services/api/endpoints';
import { useNotifications } from '../composables/useNotifications';
import { getUserType } from '../utils/roleUtils';
import { useI18n } from 'vue-i18n';
import { EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline';
import LanguageSelector from '../components/LanguageSelector.vue';

const EMAIL_STORAGE_KEY = 'last_email';
const router = useRouter();
const route = useRoute();
const toast = useToast();
const email = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const currentLanguage = ref('es');
const showPassword = ref(false);

// Get notifications methods
const { initializeAfterLogin } = useNotifications();

// Get i18n instance
const { t, locale } = useI18n();

// Set Spanish as default language for login
locale.value = 'es';

onMounted(() => {
  // Check if already logged in
  if (authService.isLoggedIn) {
    // If already logged in, make sure socket is connected
    if (window.connectSocketAfterLogin) {
      window.connectSocketAfterLogin();
    }
    
    router.push('/chat');
    return;
  }
  
  // Check for error message in URL query parameters (from unauthorized redirects)
  if (route.query.message) {
    error.value = route.query.message;
    
    // Clean up the URL to remove the error query parameter
    // This prevents the error from persisting on page refresh
    if (Object.keys(route.query).length > 0) {
      router.replace({ path: route.path });
    }
  }
  
  // Check for SMS login errors
  if (route.query.error === 'sms_login_failed') {
    error.value = route.query.message || t('login.errors.smsLoginFailed');
    
    // Clean up the URL
    router.replace({ path: route.path });
  }
  
  // Load previously used email if available
  const savedEmail = localStorage.getItem(EMAIL_STORAGE_KEY);
  if (savedEmail) {
    email.value = savedEmail;
  }
});

// Get the appropriate landing page based on user role
const getInitialRoute = (bootinfo) => {
  // All users go to chat
  return '/chat';
};

const handleLogin = async () => {
  error.value = '';
  loading.value = true;
  
  try {
    // Save email for future use
    localStorage.setItem(EMAIL_STORAGE_KEY, email.value);
    
    // Call login method
    const result = await authService.login({
      email: email.value,
      password: password.value
    });
    
    if (result.error) {
      error.value = result.error;
    } else {
      toast.success('Logged in successfully');
      // Initialize notifications after successful login
      await initializeAfterLogin();
      
      // Connect to socket after successful login
      if (window.connectSocketAfterLogin) {
        window.connectSocketAfterLogin();
        
        // Import socket directly for redundancy
        import('../services/api/socket').then(({ socketIO }) => {
          socketIO.resetConnection();
          socketIO.connect();
        });
      } else {
        console.warn('[Login] Socket connection function not available, trying direct import');
        // Try direct import as fallback
        import('../services/api/socket').then(({ socketIO }) => {
          socketIO.resetConnection();
          socketIO.connect();
        });
      }
      
      // Get the appropriate landing page based on user role
      const initialRoute = getInitialRoute(result.data.bootinfo);
      
      // Small delay to allow state to update
      setTimeout(() => {
        router.push({ path: initialRoute });
      }, 100);
    }
  } catch (err) {
    error.value = t('login.errors.invalidCredentials');
    console.error('Login error:', err?.message);
  } finally {
    loading.value = false;
  }
};

const goToPhoneLogin = () => {
  router.push('/');
};

const changeLanguage = (languageCode) => {
  currentLanguage.value = languageCode;
  locale.value = languageCode;
};

const togglePasswordVisibility = () => {
  showPassword.value = !showPassword.value;
};
</script> 