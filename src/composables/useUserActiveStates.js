import { ref, reactive, onMounted, onUnmounted, computed } from 'vue';
import { socketIO } from '../services/api/socket';

// Global store for user active states
const userActiveStates = reactive(new Map());

export function useUserActiveStates() {
  const isListening = ref(false);

  // Function to update user active state
  const setUserPresence = (user, active) => {
    if (user) {
      userActiveStates.set(user, active);
    }
  };

  // Function to get user active state
  const getUserActiveState = (user) => {
    return userActiveStates.get(user) || false;
  };

  // Function to check if user is online
  const isUserOnline = (user) => {
    return getUserActiveState(user);
  };

  // Get all active users
  const getActiveUsers = () => {
    const activeUsers = [];
    userActiveStates.forEach((isActive, user) => {
      if (isActive) {
        activeUsers.push(user);
      }
    });
    return activeUsers;
  };

  // Get count of active users
  const activeUsersCount = computed(() => {
    return getActiveUsers().length;
  });

  // Set up socket event listener for user active state updates
  const setupUserActiveStateListener = () => {
    if (isListening.value) return;

    const socket = socketIO.getSocket();
    if (!socket) {
      console.warn('[UserActiveStates] Socket not available, retrying in 1 second...');
      setTimeout(setupUserActiveStateListener, 1000);
      return;
    }

    // Listen for user active state updates
    socket.on('raven:user_active_state_updated', (data) => {
      if (data && data.user !== undefined && data.active !== undefined) {
        setUserPresence(data.user, data.active);
        
        // Also dispatch a custom event for components that need it
        window.dispatchEvent(new CustomEvent('user-active-state-changed', {
          detail: {
            user: data.user,
            active: data.active
          }
        }));
      }
    });

    isListening.value = true;
  };

  // Bulk update from server data
  const updateFromServerData = (activeUsersList) => {
    if (Array.isArray(activeUsersList)) {
      // Clear all current states
      userActiveStates.clear();
      
      // Set active users from server
      activeUsersList.forEach(user => {
        setUserPresence(user, true);
      });
      
    }
  };

  // Clean up socket listener
  const cleanup = () => {
    const socket = socketIO.getSocket();
    if (socket && isListening.value) {
      socket.off('raven:user_active_state_updated');
      isListening.value = false;
    }
  };

  // Auto-setup on mount
  onMounted(() => {
    setupUserActiveStateListener();
  });

  // Cleanup on unmount
  onUnmounted(() => {
    cleanup();
  });

  return {
    userActiveStates,
    setUserPresence,
    getUserActiveState,
    isUserOnline,
    getActiveUsers,
    activeUsersCount,
    updateFromServerData,
    setupUserActiveStateListener,
    cleanup
  };
} 