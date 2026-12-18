import { createApp } from 'vue';
import App from './App.vue';
import './style.css';
import router from './router';
import Toast from 'vue-toastification';
import 'vue-toastification/dist/index.css';
import 'flag-icons/css/flag-icons.min.css';
import { i18n } from './i18n';
import { initTheme } from './utils/themeUtils';
import { frappeSocketPlugin } from './services/api/frappeSocketPlugin';
import { Capacitor } from '@capacitor/core';
import { setRouter } from './services/api/axiosInstance';
import { cleanupAvatarCache, periodicCacheCleanup } from './composables/useAvatarCache';

// Initialize Capacitor if available - safely detect if running in browser
const isNativePlatform = Capacitor.isNativePlatform();
const platform = Capacitor.getPlatform();

// Apply theme on app start
initTheme();

// Create Vue app
const app = createApp(App);
app.use(router);
app.use(i18n);
app.use(Toast, {
  position: "top-right",
  timeout: 3000,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  draggablePercent: 0.6,
  showCloseButtonOnHover: false,
  hideProgressBar: true,
  closeButton: "button",
  icon: true,
  rtl: false
});

// Connect router to axios for unauthorized redirects
setRouter(router);

// Make app instance available globally for convenient access in some scenarios
window.app = app;

// Check if sockets are enabled
const enableSockets = import.meta.env.VITE_ENABLE_SOCKETS === 'true';
if (enableSockets) {
  // Set autoConnect to false - sockets will connect after login
  app.use(frappeSocketPlugin, { autoConnect: false });
} else {
}

// Global error handler to catch uncaught Capacitor plugin errors
window.addEventListener('unhandledrejection', event => {
  // Check if this is a Capacitor plugin error in web browser
  if (event.reason && event.reason.message && 
      event.reason.message.includes('plugin is not implemented on web')) {
    console.warn('Ignoring Capacitor plugin error in browser:', event.reason.message);
    event.preventDefault(); // Prevent the default error handling
  }
});

// Setup avatar cache cleanup
// Cleanup when page unloads
window.addEventListener('beforeunload', cleanupAvatarCache);

// Periodic cleanup every hour to remove expired cache entries
setInterval(periodicCacheCleanup, 1000 * 60 * 60); // 1 hour

// Mount the app
app.mount('#app');