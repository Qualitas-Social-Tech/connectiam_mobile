import { ref, onMounted } from 'vue';
import { 
  PushNotifications, 
  Token, 
  PushNotificationSchema,
  ActionPerformed,
  Channel,
  Importance,
  Visibility
} from '@capacitor/push-notifications';
import { Device } from '@capacitor/device';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import axiosInstance from '../services/api/axiosInstance';
import { useI18n } from 'vue-i18n';
import { extractNotificationData, handleNotificationNavigation } from '../utils/notificationHandler';
import { authService } from '../services/authService';
import { isAppInForeground } from '../utils/appStateDetector';

// Get notification preference from localStorage
const getStoredNotificationPreference = (): boolean => {
  const preference = localStorage.getItem('notifications_enabled');
  // If no preference is stored yet, default to true
  return preference === null ? true : preference === 'true';
};

// Save notification preference to localStorage
const saveNotificationPreference = (enabled: boolean): void => {
  localStorage.setItem('notifications_enabled', enabled ? 'true' : 'false');
};

export function useNotifications() {
  const { t } = useI18n();
  
  const notificationToken = ref<string | null>(null);
  const hasPermission = ref(false);
  const isLoading = ref(false);
  // Initialize with stored preference, but don't enable by default
  const notificationsEnabled = ref(getStoredNotificationPreference());
  
  // Check if we're running on a native platform that supports push notifications
  const isNativePlatform = Capacitor.isNativePlatform();
  const isAndroid = Capacitor.getPlatform() === 'android';
  const isIOS = Capacitor.getPlatform() === 'ios';
  const supportsPushNotifications = isNativePlatform && (isAndroid || isIOS);

  // Add listeners for push notifications
  const addListeners = () => {
    // Skip if not on a supported platform
    if (!supportsPushNotifications) {
      return;
    }
    
    try {
      // Registration event
      PushNotifications.addListener('registration', (token: Token) => {
        notificationToken.value = token.value;
        
        // Store token in localStorage for unauthorized handler to access
        localStorage.setItem('notification_token', token.value);
        
        // If notifications are enabled AND user is logged in, subscribe to backend when token is received
        const isLoggedIn = authService.getStoredSession()?.isLoggedIn || false;
        if (notificationsEnabled.value && token.value && isLoggedIn) {
          subscribeToBackend(token.value).catch(err => {
            console.error('Failed to auto-subscribe with token:', err);
          });
        }
      });

      // Registration error event
      PushNotifications.addListener('registrationError', (error: any) => {
        console.error('Error on registration:', error);
      });

      // Push notification received event
      PushNotifications.addListener(
        'pushNotificationReceived',
        (notification: PushNotificationSchema) => {
          // This event only triggers when app is in foreground
          // Use our app state detector to double check
          const foreground = isAppInForeground();

          if (foreground) {
            return; // Don't show notification when app is in foreground
          }
          
          // If we somehow get here when the app is not in foreground (shouldn't happen),
          // we would process the notification normally
          const data = extractNotificationData(notification);
        }
      );

      // Push notification action performed event
      PushNotifications.addListener(
        'pushNotificationActionPerformed',
        (notification: ActionPerformed) => {
          // Extract data and handle navigation
          const data = extractNotificationData(notification.notification);
          
          // Check if notification contains channel_id
          if (data && data.channel_id) { 
            // Add a small delay to ensure the app has fully initialized
            // This is especially important when app is opened from a killed state
            setTimeout(() => {
              handleNotificationNavigation(data);
            }, 500);
          } else {
            console.warn('No channel_id found in notification data');
          }
        }
      );
    } catch (error) {
      console.error('Error setting up push notification listeners:', error);
    }
  };

  // Create notification channel (Android only)
  const createNotificationChannel = async () => {
    if (!supportsPushNotifications || !isAndroid) return;
    
    try {
      // Create a single default notification channel
      const channel: Channel = {
        id: 'default_channel',
        name: 'Notifications',
        description: 'All notifications from Connectia\'m',
        // Use low importance to prevent heads-up notifications in foreground
        importance: 3 as Importance, // IMPORTANCE_DEFAULT
        visibility: 1 as Visibility,
        lights: true,
        vibration: true,
        // Empty sound to prevent notification sound in foreground
        sound: ''
      };
      
      await PushNotifications.createChannel(channel);
      // Configure notifications to NOT show in foreground
      if ('removeAllDeliveredNotifications' in PushNotifications) {
        // Clear any existing notifications
        await PushNotifications.removeAllDeliveredNotifications();
      }
    } catch (error) {
      console.error('Failed to create notification channel:', error);
    }
  };

  // Register for push notifications
  const registerPushNotifications = async () => {
    // Skip if not on a supported platform
    if (!supportsPushNotifications) {
      return false;
    }
    
    // Check if user is logged in before registering
    const isLoggedIn = authService.getStoredSession()?.isLoggedIn || false;
    if (!isLoggedIn) {
      return false;
    }
    
    isLoading.value = true;
    try {
      // Check if permission is already granted
      const status = await PushNotifications.checkPermissions();
      
      if (status.receive === 'prompt' || status.receive === 'prompt-with-rationale') {
        // Request permissions
        const requestStatus = await PushNotifications.requestPermissions();
        hasPermission.value = requestStatus.receive === 'granted';
      } else {
        hasPermission.value = status.receive === 'granted';
      }
      
      if (hasPermission.value) {
        // Create notification channel (Android only)
        await createNotificationChannel();
        
        // Register for push
        await PushNotifications.register();
        notificationsEnabled.value = true;
        // Save preference
        saveNotificationPreference(true);
        return true;
      } else {
        // iOS cannot prompt again once denied; direct users to Settings
        if (isIOS && status.receive === 'denied') {
          try { await App.openSettings(); } catch {}
        } else {
          console.warn('Push notification permission was not granted');
        }
        notificationsEnabled.value = false;
        saveNotificationPreference(false);
        return false;
      }
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  // Subscribe to backend with token
  const subscribeToBackend = async (token: string) => {
    // Skip if not on a supported platform
    if (!supportsPushNotifications) {
      return false;
    }
    
    // Check if user is logged in before subscribing
    const isLoggedIn = authService.getStoredSession()?.isLoggedIn || false;
    if (!isLoggedIn) {
      return false;
    }
    
    isLoading.value = true;
    try {
      const deviceInfo = await Device.getInfo();
      
      // Register the device token with the backend
      const response = await axiosInstance.post('/api/method/raven.api.notification.subscribe', {
        fcm_token: token,
        environment: 'Mobile',
        device_information: deviceInfo.name || deviceInfo.model || 'Unknown Device'
      });
    
      notificationsEnabled.value = true;
      // Save preference
      saveNotificationPreference(true);
  
      return true;
    } catch (error) {
      console.error('Failed to subscribe to push notifications on backend:', error);
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  // Method to initialize notifications after login
  const initializeAfterLogin = async () => {
    // Skip if not on a supported platform
    if (!supportsPushNotifications) {
      return;
    }
    
    // Only proceed if notifications are enabled in preferences
    if (notificationsEnabled.value) {
      await registerPushNotifications();
    }
  };

  // Initialize on mount
  onMounted(() => {
    if (!supportsPushNotifications) {
      return;
    }
    
    addListeners();

    // Set up app state change listener to clear notifications when app comes to foreground
    if (isAndroid) {
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          // App has come to foreground, clear any notifications
          PushNotifications.removeAllDeliveredNotifications();
        }
      });
    }
    
    // Check if user is logged in
    const isLoggedIn = authService.getStoredSession()?.isLoggedIn || false;
    
    // Only enable notifications if user is logged in AND they are enabled in preferences
    if (isLoggedIn && notificationsEnabled.value) {
      // Check initial permission status and register if possible
      PushNotifications.checkPermissions().then(status => {
        hasPermission.value = status.receive === 'granted';
        
        if (hasPermission.value) {
          // Permission already granted, register and subscribe
          createNotificationChannel().then(() => {
            PushNotifications.register();
          });
        } else if (status.receive === 'prompt' || status.receive === 'prompt-with-rationale') {
          // Need to request permission - do it automatically
        
          // Actually request permissions now instead of waiting
          registerPushNotifications().then(() => {
          }).catch(err => {
            console.error('Error during automatic push notification registration:', err);
          });
        } else {
          // Permission denied
          notificationsEnabled.value = false;
          saveNotificationPreference(false);
        }
      }).catch(error => {
      });
    }
  });

  // Toggle notifications (for UI)
  const toggleNotifications = async (enabled: boolean) => {
    // Skip if not on a supported platform
    if (!supportsPushNotifications) {
      console.warn('Push notifications are not supported on this platform.');
      return false;
    }
    
    if (enabled) {
      // Try to register for push notifications
      // On iOS, if previously denied, send user to Settings
      if (isIOS) {
        try {
          const status = await PushNotifications.checkPermissions();
          if (status.receive === 'denied') {
            try { await App.openSettings(); } catch {}
            return false;
          }
        } catch {}
      }
      const success = await registerPushNotifications();
      
      if (success && notificationToken.value) {
        // Subscribe with the token if available
        await subscribeToBackend(notificationToken.value);
      }
      
      return success;
    } else {
      // User wants to disable notifications
      notificationsEnabled.value = false;
      saveNotificationPreference(false);
      
      // Simple call that removes the token from the backend if needed
      try {
        // Only try to unsubscribe if there's a token
        if (notificationToken.value) {
          // Keep the same API structure for unsubscribe
          await axiosInstance.post('/api/method/raven.api.notification.unsubscribe', {
            fcm_token: notificationToken.value
          });
          
          // Clean up localStorage when notifications are disabled manually
          localStorage.removeItem('notification_token');
        }
        
        return true;
      } catch (error) {
        console.error('Failed to unsubscribe from push notifications:', error);
        return false;
      }
    }
  };

  // Get current notification status
  const getNotificationStatus = () => {
    return {
      enabled: notificationsEnabled.value,
      hasPermission: hasPermission.value,
      token: notificationToken.value,
      isSupported: supportsPushNotifications
    };
  };

  // Return public API
  return {
    notificationsEnabled,
    hasPermission,
    isLoading,
    registerPushNotifications,
    toggleNotifications,
    getNotificationStatus,
    initializeAfterLogin,
    supportsPushNotifications,
    cleanup: async () => {
      // Clean up all listeners
      await PushNotifications.removeAllListeners();
      if (isAndroid) {
        await App.removeAllListeners();
      }
    }
  };
} 