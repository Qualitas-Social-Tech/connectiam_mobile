<template>
  <div class="min-h-screen bg-app-background flex items-center justify-center p-4">
    <div class="w-full max-w-md rounded-lg bg-card p-6 shadow-lg text-center">
      <!-- Loading spinner -->
      <div v-if="!error" class="relative mb-8">
        <div class="w-20 h-20 border-4 border-divider rounded-full animate-spin border-t-accent mx-auto"></div>
        <div class="absolute inset-0 flex items-center justify-center">
          <div class="w-12 h-12 bg-accent/20 rounded-full animate-pulse"></div>
        </div>
      </div>
      
      <!-- Loading text -->
      <div v-if="!error">
        <h2 class="text-2xl font-bold text-primary mb-4">{{ t('smsLogin.loading.title') }}</h2>
        <p class="text-text-secondary text-lg mb-6">{{ t('smsLogin.loading.message') }}</p>
      </div>
      
      <!-- Error state -->
      <div v-if="error" class="text-center">
        <div class="w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <svg class="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
        </div>
        <h3 class="text-xl font-bold text-primary mb-2">{{ t('smsLogin.loading.error') }}</h3>
        <p class="text-text-secondary text-sm mb-6">{{ error }}</p>
        <button 
          @click="goToPhoneLogin"
          class="w-full rounded-md bg-accent p-3 text-white font-medium transition hover:bg-opacity-90 focus:outline-none"
        >
          {{ t('smsLogin.loading.tryAgain') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useToast } from 'vue-toastification';
import { phoneLoginService } from '../services/phoneLoginService';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const toast = useToast();

const error = ref('');

onMounted(async () => {
  // Get the token from route query parameters
  const token = route.query.token;
  
  if (!token) {
    error.value = t('login.errors.linkExpired');
    return;
  }
  
  try {

    // Perform the SMS login
    const result = await phoneLoginService.handleSMSLogin({ token });
    if (import.meta.env.DEV) {
    }
    
    if (result && result.success) {
      
      // Show success toast
      toast.success('Logged in successfully');
      
      // Initialize notifications after successful login
      try {
        const { initializeAfterLogin } = await import('../composables/useNotifications');
        await initializeAfterLogin();
      } catch (notifError) {
        console.warn('[SMS Loading] Failed to initialize notifications after SMS login:', notifError);
        // Don't fail the login for notification errors
      }
      
      // Connect to socket after successful login
      try {
        if (window.connectSocketAfterLogin) {
          window.connectSocketAfterLogin();
        } else {
        }
        
        // Import socket directly for redundancy
        import('../services/api/socket').then(({ socketIO }) => {
          socketIO.resetConnection();
          socketIO.connect();
        }).catch(socketError => {
          console.warn('[SMS Loading] Socket connection failed:', socketError);
          // Don't fail the login for socket errors
        });
      } catch (socketError) {
        console.warn('[SMS Loading] Socket setup failed:', socketError);
        // Don't fail the login for socket errors
      }
      
      // Navigate to main app after short delay to ensure all setup is complete
      setTimeout(() => {
        router.push('/chat');
      }, 1000);
      
    } else {
      console.error('[SMS Loading] Login failed');
      error.value = (result && result.message) || t('login.errors.smsLoginFailed');
    }
  } catch (err) {
    console.error('[SMS Loading] SMS login exception:', err?.message);
    
    error.value = err.message || t('login.errors.smsLoginFailed');
  }
});

const goToPhoneLogin = () => {
  router.push('/phone-login');
};
</script> 