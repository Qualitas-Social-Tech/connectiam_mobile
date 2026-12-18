import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import es from './locales/es.json';
import ca from './locales/ca.json';

// Get stored language or default to 'es' (Spanish)
const storedLocale = localStorage.getItem('locale') || 'es';

export const i18n = createI18n({
  legacy: false,
  locale: storedLocale, // Use stored locale
  fallbackLocale: 'es', // Changed from 'en' to 'es'
  messages: {
    en,
    es,
    ca
  }
});