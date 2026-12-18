import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import axios from '../services/api/axiosInstance';
import { useFrappeEventListener } from './useFrappeEventListener';
import { socketIO } from '../services/api/socket';

// Add reference to allRavenUsers
const allRavenUsers = ref([]);

// Add function to fetch Raven users
const fetchAllRavenUsers = async () => {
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
    return [];
  }
};

export function useChatMessages(channelId) {
  const messages = ref([]);
  const channel = ref(null);
  const isLoading = ref(false);
  const error = ref(null);
  const canFetchEarlier = ref(false);
  const canFetchLater = ref(false);
  const oldestMessageDate = ref(null);
  const newestMessageDate = ref(null);
  const unreadCount = ref(0);
  const isTyping = ref(false);
  const peopleTyping = ref([]);
  const typingTimers = ref({});

  // Mock data for development when API fails
  const mockChannels = {
    'general': { name: 'general', channel_name: 'General', description: 'General discussions', is_direct_message: 0, type: 'channel' },
    'random': { name: 'random', channel_name: 'Random', description: 'Random chat', is_direct_message: 0, type: 'channel' },
    'support': { name: 'support', channel_name: 'Support', description: 'Get help here', is_direct_message: 0, type: 'channel' },
    'announcements': { name: 'announcements', channel_name: 'Announcements', description: 'Important updates', is_direct_message: 0, type: 'channel' },
    'dm1': { name: 'dm1', channel_name: 'Demo User 1', other_user_name: 'Demo User 1', other_user_email: 'user1@example.com', is_direct_message: 1, type: 'dm' },
    'dm2': { name: 'dm2', channel_name: 'Demo User 2', other_user_name: 'Demo User 2', other_user_email: 'user2@example.com', is_direct_message: 1, type: 'dm' }
  };

  const mockMessages = {
    'general': generateMockMessages('general', 20),
    'random': generateMockMessages('random', 15),
    'support': generateMockMessages('support', 10),
    'announcements': generateMockMessages('announcements', 5),
    'dm1': generateMockMessages('dm1', 12, true),
    'dm2': generateMockMessages('dm2', 8, true)
  };

  function generateMockMessages(channelId, count, isDM = false) {
    const result = [];
    const currentTime = new Date();
    const users = isDM ? 
      ['current_user', mockChannels[channelId].other_user_name] : 
      ['Demo User 1', 'Demo User 2', 'Demo User 3', 'Demo User 4'];
    
    for (let i = 0; i < count; i++) {
      const messageTime = new Date(currentTime.getTime() - (count - i) * 600000);
      const user = users[i % users.length];
      result.push({
        name: `msg_${channelId}_${i}`,
        owner: isDM && user === mockChannels[channelId].other_user_name ? user : 'current_user',
        owner_name: user,
        text: `This is message #${i + 1} in ${channelId}`,
        creation: messageTime.toISOString(),
        channel: channelId,
        files: []
      });
    }
    return result;
  }

  // Fetch channel details
  const fetchChannelDetails = async (force = false) => {
    try {
      // First fetch all Raven users if not already fetched
      if (allRavenUsers.value.length === 0) {
        await fetchAllRavenUsers();
      }
    
      // Skip if we already have the channel data and no force refresh is requested
      if (channel.value && channel.value.name === getChannelIdValue() && !force) {
        return;
      }
      

      
      // Use the general channels endpoint for all channel types
      
      // Fallback to the general channels endpoint
      const response = await axios.get('/api/method/raven.api.raven_channel.get_all_channels');
      const allChannels = response.data.message;
      
      // Find the current channel in either channels or dm_channels list
      const currentChannel = [...(allChannels.channels || []), ...(allChannels.dm_channels || [])]
        .find(ch => ch.name === getChannelIdValue());

      if (currentChannel) {
        // For DM channels, find the peer user's details
        let otherUserName = currentChannel.peer_user_id;
        let peerUserAvatar = null;
        
        if (currentChannel.is_direct_message && currentChannel.peer_user_id) {
          // Find the matching Raven user for this peer_user_id
          const peerUser = allRavenUsers.value.find(user => user.name === currentChannel.peer_user_id);
          if (peerUser) {
            otherUserName = peerUser.full_name;
            peerUserAvatar = peerUser.user_image;
          }
        }
        
        channel.value = {
          ...currentChannel,
          //type: currentChannel.is_direct_message ? 'dm' : (currentChannel.type || 'channel'),
          other_user_name: otherUserName,
          peer_user_avatar: peerUserAvatar
        };
      } else {
        throw new Error('Channel not found');
      }
    } catch (err) {
      console.error('Failed to fetch channel details:', err);
      error.value = 'Failed to fetch channel details';
    }
  };

  // Fetch messages for the current channel
  const fetchMessages = async (force = false) => {
    if (!channelId) return [];
    
    isLoading.value = true;
    error.value = null;
    
    try {
      // Get channel details if not already loaded or force refresh is requested
      await fetchChannelDetails(force);
      
      const channelIdValue = getChannelIdValue();
 
      // Use the correct endpoint for fetching messages
      const response = await axios.get('/api/method/raven.api.chat_stream.get_messages', {
        params: {
          channel_id: channelIdValue,
          limit: 20
        }
      });
      
      if (response.data && response.data.message) {
        // Extract messages from the response
        messages.value = response.data.message.messages || [];
   
        // Set flags for pagination based on the response
        canFetchEarlier.value = response.data.message.has_old_messages || false;
        canFetchLater.value = response.data.message.has_new_messages || false;
        
        if (messages.value.length > 0) {
          // Backend returns messages in descending order (newest first)
          // So first message is newest, last message is oldest
          oldestMessageDate.value = messages.value[messages.value.length - 1].creation;
          newestMessageDate.value = messages.value[0].creation;
        
        } else {
          // Reset dates if no messages
          oldestMessageDate.value = null;
          newestMessageDate.value = null;
        }
      }
      
      return messages.value;
    } catch (err) {
      console.error('Error fetching messages:', err);
      error.value = err.message || 'Failed to fetch messages';
      
      // Use mock data when API fails
      if (mockMessages[channelId]) {
        messages.value = mockMessages[channelId];

        if (messages.value.length > 0) {
          // In mock data, we need to ensure correct order of dates
          // For mocks, we assume oldest first (opposite of API)
          oldestMessageDate.value = messages.value[0].creation;
          newestMessageDate.value = messages.value[messages.value.length - 1].creation;
          canFetchEarlier.value = true;
          canFetchLater.value = false;
        }
      }
      
      return messages.value;
    } finally {
      isLoading.value = false;
    }
  };

  const fetchEarlierMessages = async () => {
    // Skip if already loading or no older messages to load
    if (isLoading.value || !canFetchEarlier.value || !oldestMessageDate.value) return;
    
    isLoading.value = true;
    error.value = null;
    
    try {
      // Extract primitive string value from channelId (which could be reactive)
      const channelIdValue = typeof channelId === 'object' && channelId.value !== undefined 
        ? channelId.value 
        : (typeof channelId === 'function' ? channelId() : String(channelId));
      
      // Get the ID of our oldest message
      const oldestMessageId = messages.value.length > 0 ? 
        messages.value[messages.value.length - 1].name : null;
        
      if (!oldestMessageId) {
        console.warn('No oldest message found, cannot load older messages');
        canFetchEarlier.value = false;
        isLoading.value = false;
        return;
      }
      
      // Use the get_older_messages endpoint with from_message parameter
      const response = await axios.get('/api/method/raven.api.chat_stream.get_older_messages', {
        params: {
          channel_id: channelIdValue,
          from_message: oldestMessageId,
          limit: 20
        }
      });
      
      if (response.data && response.data.message) {
        const olderMessages = response.data.message.messages || [];
    
        if (olderMessages.length > 0) {
          // Ensure we don't have duplicates (although API should prevent this)
          const existingMessageIds = new Set(messages.value.map(msg => msg.name));
          const uniqueOlderMessages = olderMessages.filter(msg => !existingMessageIds.has(msg.name));

          if (uniqueOlderMessages.length > 0) {
            // Append older messages to the end of the current messages array
            messages.value = [...messages.value, ...uniqueOlderMessages];
            
            // Update the oldest message date to the oldest of the newly loaded messages
            oldestMessageDate.value = uniqueOlderMessages[uniqueOlderMessages.length - 1].creation;
       
          }
        }
        
        // Update the flag based on API response
        canFetchEarlier.value = response.data.message.has_old_messages || false;
      }
    } catch (err) {
      console.error('Error loading older messages:', err);
      error.value = err.message || 'Failed to load older messages';
    } finally {
      isLoading.value = false;
    }
  };

  const fetchLaterMessages = async () => {
    // Skip if already loading or no newer messages to load
    if (isLoading.value || !canFetchLater.value || !newestMessageDate.value) return;
    
    isLoading.value = true;
    error.value = null;
    
    try {
      // Extract primitive string value from channelId (which could be reactive)
      const channelIdValue = typeof channelId === 'object' && channelId.value !== undefined 
        ? channelId.value 
        : (typeof channelId === 'function' ? channelId() : String(channelId));
      
      // Get the ID of our newest message
      const newestMessageId = messages.value.length > 0 ? 
        messages.value[0].name : null;
        
      if (!newestMessageId) {
        console.warn('No newest message found, cannot load newer messages');
        canFetchLater.value = false;
        isLoading.value = false;
        return;
      }
      

      // Use the get_newer_messages endpoint with from_message parameter
      const response = await axios.get('/api/method/raven.api.chat_stream.get_newer_messages', {
        params: {
          channel_id: channelIdValue,
          from_message: newestMessageId,
          limit: 20
        }
      });
      
      if (response.data && response.data.message) {
        const newerMessages = response.data.message.messages || [];
     
        if (newerMessages.length > 0) {
          // Ensure we don't have duplicates (although API should prevent this)
          const existingMessageIds = new Set(messages.value.map(msg => msg.name));
          const uniqueNewerMessages = newerMessages.filter(msg => !existingMessageIds.has(msg.name));
          
          if (uniqueNewerMessages.length > 0) {
            // Prepend newer messages to the beginning of the array since they are newer
            messages.value = [...uniqueNewerMessages, ...messages.value];
            // Update the newest message date
            newestMessageDate.value = uniqueNewerMessages[0].creation;
          }
        }
        
        // Update the flag based on API response
        canFetchLater.value = response.data.message.has_new_messages || false;
      }
    } catch (err) {
      console.error('Error loading newer messages:', err);
      error.value = err.message || 'Failed to load newer messages';
    } finally {
      isLoading.value = false;
    }
  };

  const sendMessageToChannel = async ({ text, files = [] }) => {
    if (!channelId || (!text && (!files || files.length === 0))) {
      return null;
    }
    
    const sending = ref(true);
    const sendError = ref(null);
    let newMessage = null;
    
    try {
      // Extract primitive string value from channelId (which could be reactive)
      const channelIdValue = typeof channelId === 'object' && channelId.value !== undefined 
        ? channelId.value 
        : (typeof channelId === 'function' ? channelId() : String(channelId));
      
      // Check if running on Capacitor Android
      const isCapacitorAndroid = 
        typeof window !== 'undefined' && 
        window.Capacitor && 
        window.Capacitor.getPlatform() === 'android';

      // Send the text message first (if there is text)
      if (text && text.trim()) {
        const response = await axios.post('/api/method/raven.api.raven_message.send_message', {
          channel_id: channelIdValue,
          text: text
        });
        
        const responseData = response.data;
        
        if (responseData && responseData.message) {
          newMessage = responseData.message;
  
          // Update the channel list with the text message
          if (window.app && window.app.refreshChannelPreview) {
            const messageDetails = {
              content: text,
              message_id: newMessage.name,
              owner: newMessage.owner,
              files: []
            };
            window.app.refreshChannelPreview(
              channelIdValue, 
              newMessage.creation, 
              messageDetails
            );
          }
        }
      }
      
      // Now handle file uploads - each file becomes a separate message
      if (files.length > 0) {
        // Process and validate each file first
        const processedFiles = [];
        for (const file of files) {
          try {
            const processedFile = await validateAndProcessFile(file);
            processedFiles.push({ original: file, processed: processedFile });
          } catch (validationError) {
            console.error(`File validation failed for ${file.name}:`, validationError);
            // Skip invalid files but continue with others
            continue;
          }
        }
        
        // Send each processed file as a separate message using the dedicated endpoint
        for (const { original, processed } of processedFiles) {
          try {
            // Create FormData with the processed file
            const formData = new FormData();
            formData.append('file', processed, original.name); // Keep original filename
            formData.append('channelID', channelIdValue);
            formData.append('caption', ''); // Empty caption
            formData.append('compressImages', 'false'); // We already compressed on client-side
            
            let uploadResponse;
            
            // Try with axios first
            try {
              uploadResponse = await axios.post(
                '/api/method/raven.api.upload_file.upload_file_with_message', 
                formData,
                {
                  headers: {
                    // Override any JSON content-type from interceptors
                    'Content-Type': undefined,
                    'Accept': 'application/json'
                  },
                  // Prevent axios from transforming FormData to JSON
                  transformRequest: [(data) => data],
                  timeout: 120000, // Increased timeout for large files
                  maxContentLength: 50 * 1024 * 1024, // 50MB max content length
                  maxBodyLength: 50 * 1024 * 1024 // 50MB max body length
                }
              );
            } catch (axiosError) {
              console.error('Axios file upload failed, trying fetch fallback:', axiosError);
              
              // Try fetch API fallback
              try {
                const fetchFormData = new FormData();
                fetchFormData.append('file', processed, original.name);
                fetchFormData.append('channelID', channelIdValue);
                fetchFormData.append('caption', '');
                fetchFormData.append('compressImages', 'false');
                
                const fetchResponse = await fetch(`${axios.defaults.baseURL}/api/method/raven.api.upload_file.upload_file_with_message`, {
                  method: 'POST',
                  headers: {
                    'Accept': 'application/json',
                    'X-Frappe-CSRF-Token': axios.defaults.headers.common['X-Frappe-CSRF-Token']
                  },
                  body: fetchFormData,
                  credentials: 'include'
                });
                
                if (fetchResponse.ok) {
                  uploadResponse = { data: await fetchResponse.json() };
                } else {
                  console.error('Fetch API upload failed:', fetchResponse.status, fetchResponse.statusText);
                  throw new Error(`Fetch upload failed: ${fetchResponse.status} ${fetchResponse.statusText}`);
                }
              } catch (fetchError) {
                console.error('Fetch fallback failed:', fetchError);
                throw axiosError; // Throw the original axios error
              }
            }
            
            if (uploadResponse.data && uploadResponse.data.message) {
              // If we didn't have a text message, use this as our main message for the return value
              if (!newMessage) {
                newMessage = uploadResponse.data.message;
              }
              
            } else {
              console.error('File upload response missing message:', uploadResponse?.data);
              throw new Error(`File upload failed: Invalid response format`);
            }
          } catch (fileError) {
            console.error(`Error sending file message for ${original.name}:`, fileError);
            console.error('Error details:', fileError.response?.data || fileError);
            // Continue with other files even if one fails
          }
        }
      }
      
      return newMessage;
    } catch (err) {
      console.error('Error sending message:', err);
      sendError.value = err.message || 'Failed to send message';
      throw err;
    } finally {
      sending.value = false;
    }
  };


  // Function to compress and resize image for chat messages
  const compressImage = (file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) => {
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

  // Function to validate and process files before upload
  const validateAndProcessFile = async (file) => {
    // Validate file type
    const isImage = file.type.startsWith('image/');
    
    // Check file size limit (50MB for all files, compress images > 2MB)
    if (file.size > 50 * 1024 * 1024) {
      throw new Error(`File "${file.name}" is too large. Maximum size is 50MB`);
    }
    
    let processedFile = file;
    
    // Process images: compress if larger than 1MB
    if (isImage && file.size > 1 * 1024 * 1024) {
      try {
        
        processedFile = await compressImage(file);
        
      } catch (compressionError) {
        console.error('Image compression failed for:', file.name, compressionError);
        // Fall back to original file if compression fails
        processedFile = file;
      }
    }
    
    return processedFile;
  };

  // Add a flag to prevent concurrent calls
  const isRefreshing = ref(false);
  
  const refresh = async (force = false) => {
    // Prevent concurrent calls to avoid duplicate API requests
    if (isRefreshing.value && !force) {
      return messages.value;
    }
    
    isRefreshing.value = true;
    try {
      return await fetchMessages(force);
    } finally {
      isRefreshing.value = false;
    }
  };

  // Helper function to get channel ID value from potentially reactive source
  const getChannelIdValue = () => typeof channelId === 'object' && channelId.value !== undefined
    ? channelId.value
    : (typeof channelId === 'function' ? channelId() : String(channelId));

  // Setup real-time updates with WebSocket
  const setupRealtimeUpdates = () => {
    // Subscribe to the specific channel for message events
    const channelIdValue = getChannelIdValue();

    // Use the socket instance to subscribe directly to this channel
    const socket = socketIO.getSocket();
    if (socket && channelIdValue) {
      // Subscribe to message events for this specific channel
      socket.emit('doc_subscribe', 'Raven Channel', channelIdValue);

      // Also subscribe to message events for this channel
      socket.emit('channel_subscribe', channelIdValue);
    }
    
    // Helper to add new message to the list
    const addNewMessage = (messageData) => {
      if (!messageData) return;
      
      
      // Check for duplicates
      const exists = messages.value.some(msg => msg.name === messageData.name);
      if (!exists) {
        // Add to messages at the beginning (newest first)
        messages.value = [messageData, ...messages.value];
        
        // Update newest message date
        if (messageData.creation) {
          newestMessageDate.value = messageData.creation;
        }
        
        // Dispatch event for other components
        window.dispatchEvent(new CustomEvent('new-message-received', { 
          detail: { message: messageData } 
        }));
      }
    };
    
    // Listen for direct message events in the current channel
    useFrappeEventListener('message', (data) => {
      // Only process messages for the current channel
      const channelIdValue = getChannelIdValue();
      
      // Check if the message belongs to the current channel
      if (data.channel === channelIdValue || data.channel_id === channelIdValue) {
        // Format the message preserving ALL fields for proper rendering
        const formattedMessage = {
          name: data.name || data.message_id || `temp-${Date.now()}`,
          channel: data.channel || data.channel_id,
          text: data.text || data.content || data.message || '', // Prioritize text field for HTML formatting
          content: data.content || data.text || data.message || '', // Keep content as plain text fallback
          owner: data.owner || data.sender || data.user || data.sent_by,
          owner_name: data.owner_name || data.sender_name || data.user_name || data.owner,
          creation: data.creation || data.timestamp || data.last_message_timestamp || new Date().toISOString(),
          files: data.files || data.attachments || [],
          // Preserve critical fields for proper message type rendering
          message_type: data.message_type,
          file: data.file,
          poll_id: data.poll_id,
          // Preserve any other fields that might be present
          ...data
        };
        
        addNewMessage(formattedMessage);
      }
    });
    
    // Listen for message_created event (newer Frappe API may use this)
    useFrappeEventListener('message_created', (data) => {
      const channelIdValue = getChannelIdValue();
      
      // Check if this message is for the current channel
      if (data.channel_id === channelIdValue || data.channel === channelIdValue) {
        // Extract the message details from the nested structure
        const details = data.message_details || {};
        
        // Construct a properly formatted message object
        const messageData = {
          name: details.name || data.message_id || `temp-${Date.now()}`,
          channel: details.channel_id || data.channel_id || details.channel || data.channel,
          text: details.text || details.content || data.content || '', // Prioritize text field for HTML formatting
          content: details.content || details.text || data.content || '', // Keep content as plain text fallback
          owner: details.owner || data.sender || data.owner || "Unknown",
          owner_name: details.owner_name || data.sender_name || details.owner || data.sender || "Unknown",
          creation: details.creation || details.timestamp || data.creation || new Date().toISOString(),
          files: details.files || details.attachments || data.files || [],
          // Preserve critical fields for proper message type rendering
          message_type: details.message_type,
          file: details.file,
          poll_id: details.poll_id,
          // Preserve any other fields that might be present
          ...details
        };
      
        // Add the message to our list
        addNewMessage(messageData);
      }
    });
    
    // Also listen for raven:message events
    useFrappeEventListener('raven:message', (data) => {
      const channelIdValue = getChannelIdValue();
      
      // Check if this message is for the current channel
      if (data.channel_id === channelIdValue || data.channel === channelIdValue) {
        // Convert to our message format preserving ALL fields for proper rendering
        const messageData = {
          name: data.name || data.message_id || `temp-${Date.now()}`,
          channel: data.channel_id || data.channel,
          text: data.text || data.content || '', // Prioritize text field for HTML formatting
          content: data.content || data.text || '', // Keep content as plain text fallback
          owner: data.sender || data.owner || data.user || data.sent_by,
          owner_name: data.sender_name || data.owner_name || data.user_name || data.sent_by,
          creation: data.creation || data.timestamp || data.last_message_timestamp || new Date().toISOString(),
          files: data.attachments || data.files || [],
          // Preserve critical fields for proper message type rendering
          message_type: data.message_type,
          file: data.file,
          poll_id: data.poll_id,
          // Preserve any other fields that might be present
          ...data
        };
        
        addNewMessage(messageData);
      }
    });

    // Listen for typing indicators
    useFrappeEventListener('typing_indicator', (data) => {
      const channelIdValue = getChannelIdValue();
      
      if (data.channel === channelIdValue) {
        if (data.is_typing) {
          // Add user to typing list
          if (!peopleTyping.value.includes(data.user)) {
            peopleTyping.value.push(data.user);
          }
          
          // Clear existing timer for this user
          if (typingTimers.value[data.user]) {
            clearTimeout(typingTimers.value[data.user]);
          }
          
          // Set a timeout to remove the typing indicator after 3 seconds
          typingTimers.value[data.user] = setTimeout(() => {
            peopleTyping.value = peopleTyping.value.filter(user => user !== data.user);
            delete typingTimers.value[data.user];
          }, 3000);
        } else {
          // Remove user from typing list
          peopleTyping.value = peopleTyping.value.filter(user => user !== data.user);
          
          // Clear timer
          if (typingTimers.value[data.user]) {
            clearTimeout(typingTimers.value[data.user]);
            delete typingTimers.value[data.user];
          }
        }
        
        // Update isTyping status
        isTyping.value = peopleTyping.value.length > 0;
      }
    });
    
    // Listen for channel updates (members join/leave)
    useFrappeEventListener('channel_update', (data) => {
      const channelIdValue = getChannelIdValue();
      
      if (data.channel === channelIdValue) {
        // Refresh channel details
        fetchChannelDetails();
      }
    });
  };

  // Send typing indicator to the channel
  const sendTypingIndicator = (isTyping) => {
    // Typing indicators are not sent to the server; only local state is updated
    if (!isTyping) {
      peopleTyping.value = [];
      isTyping.value = false;
    }
  };

  // When a specific channel is loaded, subscribe to message events for that channel
  const subscribeToChannelMessages = () => {
    const channelIdValue = getChannelIdValue();
    
    if (!channelIdValue) return;
    
    // Get the socket instance
    const socket = socketIO.getSocket();
    if (!socket || !socket.connected) return;

    // Subscribe to document-specific events for this channel
    socket.emit('doc_subscribe', 'Raven Channel', channelIdValue);
    // Try different subscription methods that the backend might support
    socket.emit('channel_subscribe', channelIdValue);
    // Track the specific channel for this subscription
    window.currentSubscribedChannel = channelIdValue;
  };
  
  // Helper fetch to get messages newer than the newest we already have
  const fetchMissedMessages = async () => {
    if (messages.value.length === 0) {
      // No local messages yet – just do a normal refresh
      await refresh();
      return;
    }

    try {
      const channelIdValue = getChannelIdValue();
      const newestMessageId = messages.value[0].name;

      const response = await axios.get('/api/method/raven.api.chat_stream.get_newer_messages', {
        params: {
          channel_id: channelIdValue,
          from_message: newestMessageId,
          limit: 50
        }
      });

      if (response.data && response.data.message) {
        const newerMessages = response.data.message.messages || [];

        if (newerMessages.length > 0) {
          const existingIds = new Set(messages.value.map(m => m.name));
          const uniqueNewer = newerMessages.filter(m => !existingIds.has(m.name));

          if (uniqueNewer.length > 0) {
            messages.value = [...uniqueNewer, ...messages.value];
            newestMessageDate.value = uniqueNewer[0].creation;
          }
        }
      }
    } catch (err) {
      console.error('[ChatMessages] Error fetching missed messages after reconnect:', err);
    }
  };

  const handleSocketReconnect = () => {
    // Re-subscribe to this channel in case server lost the doc_subscribe state
    subscribeToChannelMessages();
    // Fetch only the messages we missed without resetting existing list
    fetchMissedMessages();
  };

  // When component is mounted, subscribe to channel-specific events
  onMounted(async () => {
    // Set up global event handling for when messages arrive FIRST
    // This must be done synchronously during component setup to avoid lifecycle hook warnings
    setupRealtimeUpdates();
    
    // Listen for socket reconnection events
    window.addEventListener('socket-reconnected', handleSocketReconnect);
    
    // Add direct window event listener for new-message events
    window.addEventListener('new-message', handleNewMessageEvent);
    
    // NOTE: Removed refresh() call from here to prevent duplicate API calls
    // The parent component (ChatDetailView) will handle the initial data loading
  
    // Wait for socket to connect before subscribing
    const connectSocket = async () => {
      const socket = socketIO.getSocket();
      if (!socket || !socket.connected) {
        await new Promise(resolve => setTimeout(resolve, 500));
        return connectSocket();
      }
      
      // Set up channel-specific subscriptions
      subscribeToChannelMessages();
      return true;
    };
    
    // Start connection attempt
    connectSocket().then(() => {
    });
  });
  
  // Clean up subscriptions when component is unmounted
  onUnmounted(() => {
    // Clear typing timers
    Object.values(typingTimers.value).forEach(timer => clearTimeout(timer));
    typingTimers.value = {};
    
    // Remove socket reconnect listener
    window.removeEventListener('socket-reconnected', handleSocketReconnect);

    // Get the socket instance
    const socket = socketIO.getSocket();
    const channelIdValue = getChannelIdValue();
    
    if (socket && socket.connected && channelIdValue) {
      socket.emit('doc_unsubscribe', 'Raven Channel', channelIdValue);
      // Also try to unsubscribe from the channel directly
      socket.emit('channel_unsubscribe', channelIdValue);
      
      // Remove window reference
      if (window.currentSubscribedChannel === channelIdValue) {
        window.currentSubscribedChannel = null;
      }
    }
    
    // Remove event listeners
    window.removeEventListener('new-message', handleNewMessageEvent);
  });

  // Handle new message events from the custom event
  const handleNewMessageEvent = (event) => {
    const channelIdValue = getChannelIdValue();
    
    // Check if the message is for the current channel
    if (event.detail && event.detail.channelId === channelIdValue) {
      const messageData = {
        name: event.detail.message?.name || `temp-${Date.now()}`,
        channel: event.detail.channelId,
        text: event.detail.message?.text || event.detail.messageContent || event.detail.message?.content || '', // Prioritize text field for HTML formatting
        content: event.detail.message?.content || event.detail.messageContent || event.detail.message?.text || '', // Keep content as plain text fallback
        owner: event.detail.message?.sent_by || event.detail.sender || 'Unknown',
        owner_name: event.detail.message?.sent_by_name || event.detail.message?.sent_by || 'Unknown',
        creation: event.detail.message?.timestamp || event.detail.message?.creation || new Date().toISOString(),
        // Ensure file and message_type are preserved exactly as they are in the event
        file: event.detail.message?.file,
        message_type: event.detail.message?.message_type,
        poll_id: event.detail.message?.poll_id,
        // Preserve any other fields that might be present
        ...event.detail.message
      };
      
  
      // Add to messages at the beginning (newest first)
      const exists = messages.value.some(msg => msg.name === messageData.name);
      // Remove the text check to allow messages with just files
      if (!exists) {
        messages.value = [messageData, ...messages.value];
        
        // Update newest message date
        newestMessageDate.value = messageData.creation;
        
        // Dispatch an event to notify that a message was added
        window.dispatchEvent(new CustomEvent('new-message-received', { 
          detail: { message: messageData } 
        }));
      }
    }
  };

  // Track if this is the first run to avoid calling refresh on initial setup
  const isFirstRun = ref(true);
  
  // Subscribe to channelId changes
  watch(() => channelId, (newChannelId, oldChannelId) => {
    // Skip the first run to prevent immediate API call on composable creation
    if (isFirstRun.value) {
      isFirstRun.value = false;
      return;
    }
    
    if (newChannelId !== oldChannelId) {
      // Clear existing messages and load new ones
      messages.value = [];
      unreadCount.value = 0;
      peopleTyping.value = [];
      isTyping.value = false;
      
      // Clear all typing timers
      Object.values(typingTimers.value).forEach(timer => clearTimeout(timer));
      typingTimers.value = {};
      
      refresh();
    }
  }, { immediate: true });

  return {
    messages,
    channel,
    isLoading,
    error,
    canFetchEarlier,
    canFetchLater,
    sendMessageToChannel,
    fetchEarlierMessages,
    fetchLaterMessages,
    refresh,
    unreadCount,
    isTyping,
    peopleTyping,
    sendTypingIndicator
  };
} 