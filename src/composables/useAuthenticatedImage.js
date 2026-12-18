import { ref, watch, onUnmounted } from 'vue';
import axiosInstance from '../services/api/axiosInstance';
import { isNativeIOS, nativeGetBlob, toAbsoluteUrl } from '../services/api/nativeHttp';

/**
 * Composable to fetch private images using authenticated axios instance with SID cookies
 * This solves the private image access issue by using the axios instance that already has cookie auth
 */
export function useAuthenticatedImage(fileURL) {
  const imageUri = ref(null);
  const isLoading = ref(false);
  const error = ref(null);
  
  // Store created object URLs for cleanup
  const createdObjectURLs = new Set();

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

  const fetchAuthenticatedImage = async (url) => {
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
      if (isNativeIOS()) {
        // Use native HTTP on iOS to ensure cookies are sent
        const blob = await nativeGetBlob(url, 'image/*');
        const objectUrl = URL.createObjectURL(blob);
        createdObjectURLs.add(objectUrl);
        imageUri.value = objectUrl;
      } else {
        // Use the authenticated axios instance which includes SID cookies
        const response = await axiosInstance.get(url, {
          responseType: 'blob', // Important: get blob data for images
          headers: {
            'Accept': 'image/*',
          }
        });

        if (response.data) {
          // Convert blob to object URL
          const objectUrl = URL.createObjectURL(response.data);
          createdObjectURLs.add(objectUrl);
          imageUri.value = objectUrl;
        }
      }
    } catch (err) {
      console.error('Error fetching authenticated image:', err);
      error.value = err;
      
      // Fallback to public URL approach
      imageUri.value = getPublicImageUrl(url);
    } finally {
      isLoading.value = false;
    }
  };

  // Watch for changes in fileURL
  watch(
    () => fileURL.value || fileURL,
    (newURL) => {
      fetchAuthenticatedImage(newURL);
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
    refetch: () => fetchAuthenticatedImage(fileURL.value || fileURL)
  };
} 