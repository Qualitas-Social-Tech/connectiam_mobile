<template>
  <div class="flex min-h-screen items-center justify-center bg-app-background p-4">
    <div class="w-full max-w-md rounded-lg bg-card p-6 shadow-lg">
      <!-- Language Selector -->
      <div class="mb-4 flex justify-end">
        <LanguageSelector @languageChanged="changeLanguage" />
      </div>
      
      <div class="mb-6 flex items-center">
        <h1 class="text-2xl font-bold text-primary">{{ t('login.phoneLogin.title') }}</h1>
      </div>
      
      <p class="mb-6 text-sm text-text-secondary">
        {{ t('login.phoneLogin.description') }}
      </p>
      
      <form @submit.prevent="handlePhoneLogin" class="space-y-4">
        <div>
          <label for="phone" class="mb-1 block text-sm font-medium text-primary">{{ t('login.phoneLogin.phoneNumber') }}</label>
          <div class="flex rounded-md border border-divider bg-card-background focus-within:border-accent">
            <!-- Country Code Selector -->
            <select 
              v-model="selectedCountry" 
              class="rounded-l-md border-0 bg-transparent p-2 text-primary focus:outline-none"
              style="background-image: none;"
            >
              <option 
                v-for="country in countries" 
                :key="country.code" 
                :value="country"
                class="bg-card-background text-primary"
              >
                {{ country.flag }} {{ country.dialCode }}
              </option>
            </select>
            <!-- Phone Number Input -->
            <input 
              id="phone" 
              v-model="phoneNumber" 
              type="tel" 
              inputmode="numeric"
              pattern="[0-9]*"
              required
              class="flex-1 rounded-r-md border-0 bg-transparent p-2 text-primary focus:outline-none"
              :placeholder="t('login.phoneLogin.phonePlaceholder')"
              autocomplete="tel"
            />
          </div>
          <p class="mt-1 text-xs text-secondary">
            {{ t('login.phoneLogin.phoneNumber') }}: {{ selectedCountry.dialCode }}{{ phoneNumber }}
          </p>
        </div>
        
        <div v-if="error" class="rounded-md bg-red-50 dark:bg-red-900/30 p-3 text-sm text-red-500 dark:text-red-400">
          {{ error }}
        </div>
        
        <button 
          type="submit" 
          class="w-full rounded-md bg-accent p-2 text-white transition hover:bg-opacity-90 focus:outline-none disabled:opacity-50"
          :disabled="loading || !phoneNumber.trim()"
        >
          <span v-if="loading">{{ t('login.phoneLogin.sendingLink') }}</span>
          <span v-else>{{ t('login.phoneLogin.sendLink') }}</span>
        </button>
      </form>
      
      <!-- Email Login Section -->
      <div class="mt-6 border-t border-divider pt-6">
        <div class="text-center mb-4">
          <span class="text-sm text-secondary">{{ t('login.or') }}</span>
        </div>
        <button 
          @click="goToEmailLogin"
          type="button"
          class="w-full rounded-md border border-accent p-2 text-accent transition hover:bg-accent hover:text-white focus:outline-none"
        >
          {{ t('login.emailLoginButton') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useToast } from 'vue-toastification';
import axiosInstance from '../services/api/axiosInstance';
import { phoneLoginService } from '../services/phoneLoginService';
import { useI18n } from 'vue-i18n';
import LanguageSelector from '../components/LanguageSelector.vue';

const router = useRouter();
const route = useRoute();
const toast = useToast();

// Get i18n instance
const { t, locale } = useI18n();

// Set Spanish as default language for phone login
locale.value = 'es';

const phoneNumber = ref('');
const error = ref('');

const loading = ref(false);
const currentLanguage = ref('es');

// Common countries with their dial codes and flags
const countries = ref([
  { code: 'ES', name: 'Spain', dialCode: '+34', flag: '🇪🇸' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪' },
  { code: 'IT', name: 'Italy', dialCode: '+39', flag: '🇮🇹' },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', flag: '🇳🇱' },
  { code: 'BE', name: 'Belgium', dialCode: '+32', flag: '🇧🇪' },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', flag: '🇨🇭' },
  { code: 'AT', name: 'Austria', dialCode: '+43', flag: '🇦🇹' },
  { code: 'MX', name: 'Mexico', dialCode: '+52', flag: '🇲🇽' },
  { code: 'AR', name: 'Argentina', dialCode: '+54', flag: '🇦🇷' },
  { code: 'CO', name: 'Colombia', dialCode: '+57', flag: '🇨🇴' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', flag: '🇧🇷' }
]);

// Default to Spain
const selectedCountry = ref(countries.value[0]);

const fullPhoneNumber = computed(() => {
  return selectedCountry.value.dialCode + phoneNumber.value.replace(/\s/g, '');
});

const goBack = () => {
  router.push('/login');
};

const handlePhoneLogin = async () => {
  error.value = '';
  loading.value = true;
  
  try {
    const fullNumber = fullPhoneNumber.value;
    
    // Validate phone number
    if (!phoneNumber.value.trim()) {
      error.value = t('login.errors.phoneRequired');
      return;
    }
    
    if (phoneNumber.value.trim().length < 6) {
      error.value = t('login.errors.phoneInvalid');
      return;
    }
    
    
    // Use the phoneLoginService to request the login link
    const result = await phoneLoginService.requestLoginLink(fullNumber);
    
    if (result.success) {
      // Clear the form
      phoneNumber.value = '';
      // Show toast notification instead of inline message
      toast.success(t('login.phoneLogin.linkSent'));
    } else {
      error.value = result.message || t('login.errors.smsLoginFailed');
    }
  } catch (err) {
    console.error('Phone login error:', err?.message);
    error.value = err.message || t('login.errors.smsLoginFailed');
    toast.error(t('login.errors.smsLoginFailed'));
  } finally {
    loading.value = false;
  }
};

const changeLanguage = (languageCode) => {
  currentLanguage.value = languageCode;
  locale.value = languageCode;
};

const goToEmailLogin = () => {
  router.push('/email-login');
};

// Handle error messages from URL query parameters
onMounted(() => {
  if (route.query.error && route.query.message) {
    error.value = route.query.message;
    
    // Clean up the URL to remove the error query parameter
    router.replace({ path: route.path });
  }
});
</script> 