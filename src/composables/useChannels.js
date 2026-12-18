import { ref, computed, onMounted, onUnmounted } from 'vue';
import axios from '../services/api/axiosInstance';
import { useFrappeEventListener } from './useFrappeEventListener';
import { useBootinfo } from '../composables/useBootinfo';

export function useChannels() {
  const channels = ref([]);
  const directMessages = ref([]);
  const unreadChannels = ref([]);
  const isLoading = ref(false);
  const error = ref(null);
  const { bootinfo } = useBootinfo();

  // Mock data for development
  const mockChannels = [
    { name: 'general', channel_name: 'General', last_message: 'Welcome to the general channel', last_message_time: new Date().toISOString(), unread_count: 0, type: 'channel' },
    { name: 'random', channel_name: 'Random', last_message: 'Anyone seen this cool new feature?', last_message_time: new Date().toISOString(), unread_count: 0, type: 'channel' },
    { name: 'support', channel_name: 'Support', last_message: 'How do I reset my password?', last_message_time: new Date().toISOString(), unread_count: 0, type: 'channel' }
  ];

  const mockDMs = [
    { name: 'dm1', channel_name: 'Demo User 1', other_user_name: 'Demo User 1', last_message: 'Hey there!', last_message_time: new Date().toISOString(), unread_count: 0, type: 'dm', is_direct_message: 1 },
    { name: 'dm2', channel_name: 'Demo User 2', other_user_name: 'Demo User 2', last_message: 'When is the meeting?', last_message_time: new Date().toISOString(), unread_count: 0, type: 'dm', is_direct_message: 1 }
  ];

  const mockUnread = [
    { name: 'announcements', channel_name: 'Announcements', last_message: 'Important company update!', last_message_time: new Date().toISOString(), unread_count: 3, type: 'channel' }
  ];

  // Get profile information for a specific user
  const getUserProfile = async (userId) => {
    try {
      const response = await axios.get(`/api/resource/User/${userId}`);
      
      if (response.data && response.data.data) {
        return {
          name: response.data.data.name,
          full_name: response.data.data.full_name,
          email: response.data.data.email
        };
      }
      
      return null;
    } catch (err) {
      console.error(`Error fetching user profile for ${userId}:`, err);
      return null;
    }
  };

  // Fetch all users who have the Raven User role
  const allRavenUsers = ref([]);

  const fetchAllRavenUsers = async () => {
    isLoading.value = true;
    error.value = null;
    
    try {
      // Fetch all users who can be messaged
      const response = await axios.get('/api/method/raven.api.raven_users.get_list');
      
      if (response.data && response.data.message) {
        // Store all users
        allRavenUsers.value = response.data.message;
        
        return allRavenUsers.value;
      }
      
      return [];
    } catch (err) {
      console.error('Error fetching Raven users:', err);
      error.value = err.message || 'Failed to fetch users';
      return [];
    } finally {
      isLoading.value = false;
    }
  };

  // Fetch regular channels (public/private) and DM channels
  const fetchChannels = async (forceRefresh = true) => {
    isLoading.value = true;
    error.value = null;
    
    try {
      // First fetch all Raven users to have the full names available
      await fetchAllRavenUsers();
      
      // Use the custom Raven endpoint for fetching all channels
      const response = await axios.get('/api/method/raven.api.raven_channel.get_all_channels', {
        params: { 
          hide_archived: true,
          _: new Date().getTime() // Add timestamp to prevent caching
        }
      });
      
      if (response.data && response.data.message) {
        // Initialize arrays for channels and DMs
        const regularChannels = [];
        const dmChannels = [];
        
        // Check what structure we're dealing with and handle accordingly
        if (Array.isArray(response.data.message)) {

          // Process as array of channels
          response.data.message.forEach(channel => {
            if (channel.is_direct_message === 0) {
              // For regular channels, process and ensure message fields
              const messageText = channel.last_message_details.content || '';
              regularChannels.push({
                ...channel,
                last_message: messageText,
                content: messageText,
                message: messageText,
                text: messageText
              });
            } else {
              dmChannels.push(channel);
            }
          });
        } else if (typeof response.data.message === 'object') {
          // The API returns an object with separate arrays for channels and DMs
          // Process regular channels
          if (response.data.message.channels && Array.isArray(response.data.message.channels)) {
            response.data.message.channels.forEach(channel => {
              // Extract message text from all possible fields
              const messageText = channel.last_message || channel.content || channel.message || channel.text || '';
              regularChannels.push({
                ...channel,
                last_message: messageText,
                content: messageText,
                message: messageText,
                text: messageText
              });
            });
          }
          
          // Process DM channels - property name is dm_channels, not direct_messages
          if (response.data.message.dm_channels && Array.isArray(response.data.message.dm_channels)) {
            // Process each DM channel to ensure message fields are properly set
            const processedDmChannels = response.data.message.dm_channels.map(channel => {
              const messageText = channel.last_message || channel.content || channel.message || channel.text || '';
              return {
                ...channel,
                last_message: messageText,
                content: messageText,
                message: messageText,
                text: messageText
              };
            });
            dmChannels.push(...processedDmChannels);
          }
        } else {
          console.error('Unexpected response structure:', typeof response.data.message);
        }
        

        // Set regular channels
        channels.value = regularChannels;
       
        // Process DM channels to get user info - match peer_user_id with Raven users
        const processedDMs = dmChannels.map(channel => {
          if (!channel) return null;
          
          // Find the matching Raven user for this peer_user_id
          const peerUser = allRavenUsers.value.find(user => user.name === channel.peer_user_id);
          
          // Extract message text from all possible fields
          const messageText = channel.last_message || channel.content || channel.message || channel.text || '';
          
          return {
            ...channel,
            type: 'dm',
            other_user_name: peerUser ? peerUser.full_name : (channel.peer_user_id || channel.channel_name),
            user_image: peerUser?.user_image || null,
            // Include the peer user's roles if available
            peer_user_roles: peerUser?.roles || [],
            // Ensure all message fields are populated
            last_message: messageText,
            content: messageText,
            message: messageText,
            text: messageText
          };
        }).filter(Boolean);
        
        // Set DM channels
        directMessages.value = processedDMs;
      } else {
        console.warn('No channels found in response');
        channels.value = [];
        directMessages.value = [];
      }
      
      return {
        channels: channels.value,
        directMessages: directMessages.value
      };
    } catch (err) {
      console.error('Error fetching channels:', err);
      error.value = err.message || 'Failed to fetch channels';
      
      // Use mock data for development when API fails
      channels.value = mockChannels;
      directMessages.value = mockDMs;

      return {
        channels: channels.value,
        directMessages: directMessages.value
      };
    } finally {
      isLoading.value = false;
    }
  };

  // This function is kept for compatibility but now just returns the cached values
  const fetchDirectMessages = async () => {
    // Just return whatever DMs we currently have
    return directMessages.value;
  };

  // Fetch unread counts for all channels from API
  const fetchUnreadCounts = async () => {
    try {

      const response = await axios.get('/api/method/raven.api.raven_message.get_unread_count_for_channels');
      
      if (response.data && response.data.message) {

        const unreadData = response.data.message;
        
        // Check if unreadData is an array (direct array of channels)
        if (Array.isArray(unreadData)) {

          // Update regular channels with unread counts
          const updatedChannels = channels.value.map(channel => {
            // Find this channel in the unread data
            const unreadInfo = unreadData.find(c => c.name === channel.name);
            const unreadCount = unreadInfo ? unreadInfo.unread_count : 0;
            
            return {
              ...channel,
              unread_count: unreadCount
            };
          });
          
          // Update DM channels with unread counts
          const updatedDMs = directMessages.value.map(channel => {
            // Find this DM channel in the unread data
            const unreadInfo = unreadData.find(c => c.name === channel.name);
            const unreadCount = unreadInfo ? unreadInfo.unread_count : 0;

            return {
              ...channel,
              unread_count: unreadCount
            };
          });

          // Replace the arrays completely for proper reactivity
          channels.value = updatedChannels;
          directMessages.value = updatedDMs;
          
          // Update unread channels list
          updateUnreadChannelsList();
        } 
        // Keep the existing code for when unreadData is an object with channels property
        else if (unreadData.channels && Array.isArray(unreadData.channels)) {

          // Update regular channels with unread counts
          const updatedChannels = channels.value.map(channel => {
            // Find this channel in the unread data - API returns 'name' not 'channel_id'
            const unreadInfo = unreadData.channels.find(c => c.name === channel.name);
            const unreadCount = unreadInfo ? unreadInfo.unread_count : 0;
            
            return {
              ...channel,
              unread_count: unreadCount
            };
          });
          
          // Update DM channels with unread counts
          const updatedDMs = directMessages.value.map(channel => {
            // Find this DM channel in the unread data - API returns 'name' not 'channel_id'
            const unreadInfo = unreadData.channels.find(c => c.name === channel.name);
            const unreadCount = unreadInfo ? unreadInfo.unread_count : 0;
            
            return {
              ...channel,
              unread_count: unreadCount
            };
          });
          
          // Replace the arrays completely for proper reactivity
          channels.value = updatedChannels;
          directMessages.value = updatedDMs;
          
          // Update unread channels list
          updateUnreadChannelsList();

        }
      }
      
      return response.data;
    } catch (err) {
      console.error('Error fetching unread counts:', err);
      throw err;
    }
  };

  // Fetch unread channels
  const fetchUnreadChannels = async () => {
    // Only fetch unread counts, don't call fetchChannels again
    const unreadData = await fetchUnreadCounts();
    return unreadData.unreadChannels;
  };

  // Create a new channel
  const createChannel = async (channelData) => {
    isLoading.value = true;
    error.value = null;
    
    try {

      // Create the Raven Channel document
      const response = await axios.post('/api/resource/Raven Channel', {
        doctype: 'Raven Channel',
        channel_name: channelData.name,
        channel_description: channelData.description || '',
        type: channelData.type,
        is_direct_message: 0,
        is_archived: 0,
        is_private: channelData.type === 'Private' ? 1 : 0,
        is_open: channelData.type === 'Open' ? 1 : 0,
        workspace: bootinfo.value?.workspace || 'Raven',
        channel_icon: channelData.icon || ''
      });
      

      if (response.data) {
        // Add the channel locally to ensure it shows up immediately
        const newChannel = {
          ...response.data,
          name: response.data.name,
          channel_name: channelData.name,
          channel_description: channelData.description || '',
          type: channelData.type,
          channel_icon: channelData.icon || '',
          icon: channelData.icon || '',
          is_direct_message: 0,
          last_message: '',
          content: '',
          message: '',
          text: '',
          last_message_time: new Date().toISOString(),
          unread_count: 0
        };
        
        // Add to channels list
        channels.value = [...channels.value, newChannel];

        // Refresh the channels list from the server to ensure everything is in sync
        setTimeout(() => {
          fetchChannels(true).catch(e => console.error('Error refreshing channels after creation:', e));
        }, 1000);
        
        return response.data;
      }
    } catch (err) {
      console.error('Error creating channel:', err);
      error.value = err.message || 'Failed to create channel';
      throw err;
    } finally {
      isLoading.value = false;
    }
  };

  // Create a direct message (deprecated - use createDirectMessageChannel)
  const createDirectMessage = async (userId) => {
    return createDirectMessageChannel(userId);
  };

  // Computed property to get DM users
  const getPotentialDmUsers = computed(() => {
    // Get all users except those we already have a DM with
    const dmUserIds = directMessages.value.map(dm => dm.peer_user_id);
    
    // Filter all Raven users to exclude those we already have DMs with
    return allRavenUsers.value.filter(user => !dmUserIds.includes(user.name));
  });

  // Create a direct message channel with a user
  const createDirectMessageChannel = async (userId) => {
    isLoading.value = true;
    error.value = null;
    
    try {
      // Use the Raven API to create a DM channel
      const response = await axios.post('/api/method/raven.api.raven_channel.create_direct_message_channel', {
        user_id: userId,
        workspace: bootinfo.value?.workspace
      });

      if (response.data && response.data.message) {
    
        // Get channel details from the response
        const channelData = response.data.message;
        
        // The API returns the channel ID directly as a string, not an object
        const channelId = typeof channelData === 'string' ? channelData : channelData.name;
        
        // Find the user in our list to get their details
        const peerUser = allRavenUsers.value.find(user => user.name === userId);

        // Create a new DM channel object
        const newDmChannel = {
          name: channelId,
          channel_name: peerUser?.full_name || userId,
          peer_user_id: userId,
          other_user_name: peerUser?.full_name || userId,
          user_image: peerUser?.user_image || null,
          last_message: '',
          content: '',
          message: '',
          text: '',
          last_message_time: new Date().toISOString(),
          unread_count: 0,
          type: 'dm',
          is_direct_message: 1
        };

        // Add to DM channels list
        directMessages.value = [...directMessages.value, newDmChannel];
      
        // Refresh the channels list from the server to ensure everything is in sync
        setTimeout(() => {
          fetchChannels(true).catch(e => console.error('Error refreshing channels after DM creation:', e));
        }, 1000);
        

        // Return the channel ID for the caller to handle navigation
        return channelId;
      } else {
        console.error('[createDirectMessageChannel] API response missing data or message');
      }
      
      return null;
    } catch (err) {
      console.error('[createDirectMessageChannel] Error creating DM channel:', err);
      console.error('[createDirectMessageChannel] Error response:', err.response);
      console.error('[createDirectMessageChannel] Error data:', err.response?.data);
      error.value = err.message || 'Failed to create DM channel';
      throw err;
    } finally {
      isLoading.value = false;
    }
  };

  // Update channel with new last message
  const updateChannelLastMessage = (channelId, lastMessageTime, lastMessageDetails) => {
    // Default message text to "New message" if no details provided
    let messageText = "New message";
    let formattedDetails = lastMessageDetails;
    
    // Format the lastMessageDetails as a string if it's an object
    if (lastMessageDetails && typeof lastMessageDetails === 'object') {
      try {
        formattedDetails = JSON.stringify(lastMessageDetails);
        messageText = lastMessageDetails.content || 
                      lastMessageDetails.text || 
                      lastMessageDetails.message || 
                      "New message";
      } catch (e) {
        console.error('[Channel] Error stringifying lastMessageDetails:', e);
        formattedDetails = JSON.stringify({ content: "New message" });
      }
    }
    // Parse the lastMessageDetails if it's a string
    else if (lastMessageDetails && typeof lastMessageDetails === 'string') {
      try {
        // Check if it's already a JSON string
        if (lastMessageDetails.startsWith('{') && lastMessageDetails.endsWith('}')) {
          const parsed = JSON.parse(lastMessageDetails);
          messageText = parsed.content || 
                        parsed.text || 
                        parsed.message || 
                        "New message";
          formattedDetails = lastMessageDetails; // Keep it as a string
        } else {
          // It's a plain text message, convert to JSON string
          messageText = lastMessageDetails;
          formattedDetails = JSON.stringify({ content: lastMessageDetails });
        }
      } catch (e) {
        console.error('[Channel] Error parsing lastMessageDetails:', e);
        messageText = lastMessageDetails || "New message";
        formattedDetails = JSON.stringify({ content: messageText });
      }
    }
    // Create a default lastMessageDetails if it's null or undefined
    else {
      messageText = "New message";
      formattedDetails = JSON.stringify({ 
        content: messageText,
        message_id: `temp-${Date.now()}`
      });
    }
    
    // Check regular channels
    const channelIndex = channels.value.findIndex(c => c.name === channelId);
    if (channelIndex !== -1) {
      // Create a new array with the updated channel for proper reactivity
      const updatedChannel = {
        ...channels.value[channelIndex],
        last_message: messageText,
        content: messageText,
        message: messageText,
        text: messageText,
        last_message_time: lastMessageTime,
        last_message_timestamp: lastMessageTime,
        last_message_details: formattedDetails
      };
      
      // Replace the entire array for guaranteed reactivity
      const newChannels = [...channels.value];
      newChannels[channelIndex] = updatedChannel;
      channels.value = newChannels;
      
      // Also update unread channels list to make sure UI is refreshed
      updateUnreadChannelsList();
      return;
    }
    
    // Check DM channels
    const dmIndex = directMessages.value.findIndex(c => c.name === channelId);
    if (dmIndex !== -1) {
      // Create a new array with the updated DM channel for proper reactivity
      const updatedDM = {
        ...directMessages.value[dmIndex],
        last_message: messageText,
        content: messageText,
        message: messageText,
        text: messageText,
        last_message_time: lastMessageTime,
        last_message_timestamp: lastMessageTime,
        last_message_details: formattedDetails
      };
      
      // Replace the entire array for guaranteed reactivity
      const newDMs = [...directMessages.value];
      newDMs[dmIndex] = updatedDM;
      directMessages.value = newDMs;

      // Also update unread channels list
      updateUnreadChannelsList();
      return;
    }
  };

  // Update the unread channels list based on current channel states
  const updateUnreadChannelsList = () => {
    // Get all channels with unread counts
    const channelsWithUnread = channels.value.filter(channel => parseInt(channel.unread_count) > 0);
    const dmsWithUnread = directMessages.value.filter(dm => parseInt(dm.unread_count) > 0);
    
    // Combine all channels with unread counts
    const combinedUnread = [...channelsWithUnread, ...dmsWithUnread];
    
    // Sort by last message time (most recent first)
    const sortedUnread = combinedUnread.sort((a, b) => {
      const timeA = a.last_message_time ? new Date(a.last_message_time).getTime() : 0;
      const timeB = b.last_message_time ? new Date(b.last_message_time).getTime() : 0;
      return timeB - timeA;
    });
    
    // Force reactivity by creating a new array
    unreadChannels.value = [...sortedUnread];
    
    // Dispatch a global event to notify everyone about the update
    // Include empty but non-null detail object to prevent destructuring errors
    window.dispatchEvent(new CustomEvent('unread_channel_count_updated', {
      detail: { 
        channelId: null,
        type: 'global_update',
        timestamp: new Date().toISOString()
      }
    }));
  };

  // Set up socket event listeners for real-time updates
  const setupSocketListeners = () => {
    // Listen for new channel creation events
    useFrappeEventListener('doc_update', (data) => {
      if (data.doctype === 'Raven Channel') {
        // Refresh channels to get the new channel
        fetchChannels(true).catch(e => console.error('Error refreshing channels after doc update:', e));
      }
    });
    
    // Listen for list updates for Raven Channel
    useFrappeEventListener('list_update', (data) => {
      if (data.doctype === 'Raven Channel') {
        // Refresh channels to get updated list
        fetchChannels(true).catch(e => console.error('Error refreshing channels after list update:', e));
      }
    });
  };

  // Set up socket listeners when composable is used
  onMounted(() => {
    setupSocketListeners();
  });

  // Export fetchUnreadCounts so it can be called directly
  return {
    channels,
    directMessages,
    unreadChannels,
    allRavenUsers,
    getPotentialDmUsers,
    isLoading,
    error,
    fetchChannels,
    fetchDirectMessages,
    fetchUnreadChannels,
    fetchUnreadCounts,
    fetchAllRavenUsers,
    createChannel,
    createDirectMessage,
    createDirectMessageChannel,
    getUserProfile,
    updateChannelLastMessage
  };
} 