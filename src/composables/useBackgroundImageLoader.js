import { ref, watch, onUnmounted, nextTick } from 'vue';
import axiosInstance from '../services/api/axiosInstance';

/**
 * Composable for background image loading
 * Delays image loading to prioritize initial UI rendering
 */
export function useBackgroundImageLoader(fileURL, options = {}) {
  const imageUri = ref(null);
  const isLoading = ref(false);
  const error = ref(null);
  
  // Default options
  const {
    delay = 100, // Delay before starting to load (ms)
    stagger = 50, // Additional stagger delay for each item (ms)
    staggerIndex = 0, // Index for staggering multiple items
    priority = 'low' // Priority level: 'high', 'normal', 'low'
  } = options;
  
  // Store created object URLs for cleanup
  const createdObjectURLs = new Set();
  
  // Queue for managing load order
  const loadQueue = [];
  let isProcessingQueue = false;

  const isPrivateFile = (url) => {
    if (!url || typeof url !== 'string') return false;
    
    // Check if this looks like a private file path
    return url.includes('/private/files/') || 
           (url.startsWith('/files/') && url.includes('is_private')) ||
           (!url.startsWith('http') && !url.includes('/files/'));
  };

  const getPublicImageUrl = (url) => {
    if (!url || typeof url !== 'string') return null;
    
    // If it's already an absolute URL, use it directly
    if (url.startsWith('http')) {
      return url;
    }
    
    // Otherwise, prepend the Frappe API URL for public files
    return `${import.meta.env.VITE_FRAPPE_API_URL}${url}`;
  };

  const fetchImage = async (url) => {
    if (!url || typeof url !== 'string') {
      imageUri.value = null;
      return;
    }

    // For public files, use direct URL without authentication
    if (!isPrivateFile(url)) {
      imageUri.value = getPublicImageUrl(url);
      return;
    }

    // For private files, use authenticated fetch
    isLoading.value = true;
    error.value = null;

    try {
      // Use the authenticated axios instance which includes SID cookies
      const response = await axiosInstance.get(url, {
        responseType: 'blob',
        headers: {
          'Accept': 'image/*',
        },
        timeout: 10000 // 10 second timeout for background loading
      });

      if (response.data) {
        // Convert blob to object URL
        const objectUrl = URL.createObjectURL(response.data);
        createdObjectURLs.add(objectUrl);
        imageUri.value = objectUrl;
      }
    } catch (err) {
      // Silently handle errors in background loading
      error.value = err;
      
      // Don't fallback to public URL for background loading to avoid failed requests
      imageUri.value = null;
    } finally {
      isLoading.value = false;
    }
  };

  const processQueue = async () => {
    if (isProcessingQueue || loadQueue.length === 0) return;
    
    isProcessingQueue = true;
    
    // Process items based on priority
    const highPriority = loadQueue.filter(item => item.priority === 'high');
    const normalPriority = loadQueue.filter(item => item.priority === 'normal');
    const lowPriority = loadQueue.filter(item => item.priority === 'low');
    
    const sortedQueue = [...highPriority, ...normalPriority, ...lowPriority];
    
    for (const item of sortedQueue) {
      try {
        await item.loader();
        // Small delay between loads to avoid overwhelming the browser
        await new Promise(resolve => setTimeout(resolve, 10));
      } catch (err) {
      }
    }
    
    loadQueue.length = 0; // Clear the queue
    isProcessingQueue = false;
  };

  const startBackgroundLoad = async (url) => {
    if (!url) return;
    
    // Calculate total delay including stagger
    const totalDelay = delay + (stagger * staggerIndex);
    
    // Add to queue with priority
    const queueItem = {
      priority,
      loader: () => fetchImage(url)
    };
    
    loadQueue.push(queueItem);
    
    // Wait for initial delay + stagger
    await new Promise(resolve => setTimeout(resolve, totalDelay));
    
    // Process the queue
    nextTick(() => {
      processQueue();
    });
  };

  // Watch for changes in fileURL with background loading
  watch(
    () => fileURL.value || fileURL,
    (newURL) => {
      if (newURL) {
        startBackgroundLoad(newURL);
      } else {
        imageUri.value = null;
      }
    },
    { immediate: true }
  );

  // Cleanup object URLs when component unmounts
  onUnmounted(() => {
    createdObjectURLs.forEach(url => {
      URL.revokeObjectURL(url);
    });
    createdObjectURLs.clear();
  });

  // Also cleanup old object URLs when new ones are created
  const cleanup = () => {
    createdObjectURLs.forEach(url => {
      if (url !== imageUri.value) {
        URL.revokeObjectURL(url);
        createdObjectURLs.delete(url);
      }
    });
  };

  watch(imageUri, cleanup);

  return {
    imageUri,
    isLoading,
    error,
    refetch: () => startBackgroundLoad(fileURL.value || fileURL)
  };
} 