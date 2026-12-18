<template>
  <div class="relative">
    <button
      @click="toggleDropdown"
      class="w-full flex items-center justify-between gap-2 px-3 py-2 border border-divider rounded text-sm focus:outline-none focus:border-accent bg-card-background text-primary"
    >
      <div class="flex items-center gap-2">
        <span class="fi fi-fis" :class="getCurrentFlag()"></span>
        <span>{{ getCurrentLanguageName() }}</span>
      </div>
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
      </svg>
    </button>
    
    <div v-if="isOpen" class="absolute top-full left-0 mt-1 w-full bg-card-background border border-divider rounded-md shadow-lg z-50">
      <button
        v-for="language in availableLanguages"
        :key="language.code"
        @click="selectLanguage(language)"
        class="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-accent/10 text-sm text-primary"
        :class="{ 'bg-accent/20': isLanguageSelected(language) }"
      >
        <span class="fi fi-fis" :class="language.flag"></span>
        <span>{{ language.name }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // For external control (like in Profile)
  selectedLanguage: {
    type: String,
    default: null
  },
  languages: {
    type: Array,
    default: null
  }
});

const emit = defineEmits(['languageChanged', 'language-selected']);

const { locale } = useI18n();
const isOpen = ref(false);

// Default languages with flags
const defaultLanguages = [
  { code: 'es', name: 'Español', flag: 'fi-es' },
  { code: 'en', name: 'English', flag: 'fi-gb' },
  { code: 'ca', name: 'Català', flag: 'fi-es-ct' }
];

// Language mappings for Profile compatibility
const languageMapping = {
  'English': { code: 'en', name: 'English', flag: 'fi-gb' },
  'Castellano': { code: 'es', name: 'Castellano', flag: 'fi-es' },
  'Català': { code: 'ca', name: 'Català', flag: 'fi-es-ct' },
  'Español': { code: 'es', name: 'Español', flag: 'fi-es' }
};

const availableLanguages = computed(() => {
  if (props.languages) {
    // Convert external format to internal format
    return props.languages.map(lang => {
      if (typeof lang === 'object' && lang.label) {
        // Profile format: { value: 'en', label: 'English' }
        return languageMapping[lang.label] || { code: lang.value, name: lang.label, flag: 'fi-es' };
      } else if (typeof lang === 'object' && lang.name) {
        // Already in correct format
        return lang;
      }
      return { code: 'es', name: 'Español', flag: 'fi-es' };
    });
  }
  return defaultLanguages;
});

const currentLanguage = ref(props.selectedLanguage || locale.value || 'es');

// Watch for external changes
watch(() => props.selectedLanguage, (newValue) => {
  if (newValue && newValue !== currentLanguage.value) {
    currentLanguage.value = newValue;
  }
});

const getCurrentFlag = () => {
  const currentLang = currentLanguage.value;
  
  // Check if it's a mapped language (like "English", "Castellano")
  if (languageMapping[currentLang]) {
    return languageMapping[currentLang].flag;
  }
  
  // Check if it's a language code
  const language = availableLanguages.value.find(lang => 
    lang.code === currentLang || lang.name === currentLang
  );
  return language ? language.flag : 'fi-es';
};

const getCurrentLanguageName = () => {
  const currentLang = currentLanguage.value;
  
  // Check if it's a mapped language (like "English", "Castellano")
  if (languageMapping[currentLang]) {
    return languageMapping[currentLang].name;
  }
  
  // Check if it's a language code
  const language = availableLanguages.value.find(lang => 
    lang.code === currentLang || lang.name === currentLang
  );
  return language ? language.name : 'Español';
};

const isLanguageSelected = (language) => {
  const currentLang = currentLanguage.value;
  return language.code === currentLang || 
         language.name === currentLang ||
         (languageMapping[currentLang] && languageMapping[currentLang].code === language.code);
};

const toggleDropdown = () => {
  isOpen.value = !isOpen.value;
};

const selectLanguage = (language) => {
  const oldValue = currentLanguage.value;
  
  // For Profile compatibility, emit the label/name
  if (props.languages && props.languages[0]?.label) {
    currentLanguage.value = language.name;
    emit('language-selected', language.name);
  } else {
    // For login screens, emit the code and update locale
    currentLanguage.value = language.code;
    locale.value = language.code;
    emit('languageChanged', language.code);
  }
  
  isOpen.value = false;
};

// Close dropdown when clicking outside
const closeDropdown = (event) => {
  if (!event.target.closest('.relative')) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', closeDropdown);
});

onUnmounted(() => {
  document.removeEventListener('click', closeDropdown);
});
</script>

<style scoped>
.fi {
  width: 20px;
  height: 15px;
  display: inline-block;
  border-radius: 2px;
}
</style> 