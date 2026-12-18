import { ref, watch, onUnmounted } from 'vue';
import axiosInstance from '../services/api/axiosInstance';
import avatarCacheMonitor from '../utils/avatarCacheMonitor';

// In-memory cache for quick access
const avatarCache = new Map();
const objectUrls = new Set();

// Cache configuration
const CACHE_CONFIG = {
  maxAge: 1000 * 60 * 60 * 24, // 24 hours
  maxSize: 100, // Maximum number of cached avatars
  dbName: 'AvatarCacheDB',
  storeName: 'avatars',
  version: 1
};

// Helper function to determine if a file is private
const isPrivateFile = (url) => {
  if (!url || typeof url !== 'string') return false;
  
  // Use EXACT same logic as working useAuthenticatedImage
  return url.includes('/private/files/') || 
         (url.startsWith('/files/') && url.includes('is_private')) ||
         (!url.startsWith('http') && !url.includes('/files/'));
};

// Log that cache system is active (only once)
if (import.meta.env.DEV && !window.__avatarCacheLogged) {
  window.__avatarCacheLogged = true;
}

// IndexedDB helper functions
const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(CACHE_CONFIG.dbName, CACHE_CONFIG.version);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(CACHE_CONFIG.storeName)) {
        const store = db.createObjectStore(CACHE_CONFIG.storeName, { keyPath: 'url' });
        store.createIndex('timestamp', 'timestamp');
      }
    };
  });
};

const getFromIndexedDB = async (url) => {
  try {
    const db = await openDB();
    const transaction = db.transaction([CACHE_CONFIG.storeName], 'readonly');
    const store = transaction.objectStore(CACHE_CONFIG.storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.get(url);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  } catch (error) {
    return null;
  }
};

const saveToIndexedDB = async (url, blob, timestamp) => {
  try {
    const db = await openDB();
    const transaction = db.transaction([CACHE_CONFIG.storeName], 'readwrite');
    const store = transaction.objectStore(CACHE_CONFIG.storeName);
    
    await new Promise((resolve, reject) => {
      const request = store.put({ url, blob, timestamp });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
  }
};

const cleanupExpiredCache = async () => {
  try {
    const db = await openDB();
    const transaction = db.transaction([CACHE_CONFIG.storeName], 'readwrite');
    const store = transaction.objectStore(CACHE_CONFIG.storeName);
    const index = store.index('timestamp');
    
    const cutoffTime = Date.now() - CACHE_CONFIG.maxAge;
    const range = IDBKeyRange.upperBound(cutoffTime);
    
    const request = index.openCursor(range);
    request.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        store.delete(cursor.primaryKey);
        cursor.continue();
      }
    };
  } catch (error) {
  }
};

// LRU cache management for in-memory cache
const evictOldestFromMemoryCache = () => {
  if (avatarCache.size >= CACHE_CONFIG.maxSize) {
    const firstKey = avatarCache.keys().next().value;
    const entry = avatarCache.get(firstKey);
    if (entry?.objectUrl) {
      URL.revokeObjectURL(entry.objectUrl);
      objectUrls.delete(entry.objectUrl);
    }
    avatarCache.delete(firstKey);
  }
};

export function useAvatarCache(fileURL) {
  const imageUri = ref(null);
  const isLoading = ref(false);
  const error = ref(null);

  const getPublicImageUrl = (url) => {
    if (!url || typeof url !== 'string') return null;
    
    // If it's already an absolute URL, use it directly
    if (url.startsWith('http')) {
      return url;
    }
    
    // Otherwise, prepend the Frappe API URL for public files
    return `${import.meta.env.VITE_FRAPPE_API_URL}${url}`;
  };

  const getCacheKey = (url) => {
    // Normalize URL for consistent caching
    if (!url) return null;
    
    // In development mode, for private files, keep relative URLs to use Vite proxy
    if (import.meta.env.DEV && isPrivateFile(url)) {
      // If it's already relative, use it as-is
      if (!url.startsWith('http')) {
        return url;
      }
      // If it's absolute but points to private files, convert to relative for proxy
      if (url.includes('/private/files/')) {
        const match = url.match(/\/private\/files\/.*/);
        return match ? match[0] : url;
      }
    }
    
    // For production or public files, use absolute URLs
    if (url.startsWith('http')) return url;
    return getPublicImageUrl(url);
  };



  const fetchAndCacheImage = async (url) => {
    try {
      // Use the EXACT same authentication logic as working useAuthenticatedImage
      const response = await axiosInstance.get(url, {
        responseType: 'blob', // Important: get blob data for images
        headers: {
          'Accept': 'image/*',
        }
      });

      if (response.data) {
        const timestamp = Date.now();
        
        // Save to IndexedDB for persistence
        await saveToIndexedDB(url, response.data, timestamp);
        
        // Create object URL
        const objectUrl = URL.createObjectURL(response.data);
        objectUrls.add(objectUrl);
        
        // Cache in memory
        evictOldestFromMemoryCache();
        avatarCache.set(url, {
          objectUrl,
          timestamp,
          blob: response.data
        });
        
        return objectUrl;
      }
    } catch (err) {
      console.error('Error fetching authenticated image:', err);
      throw err;
    }
  };

  const getAvatarFromCache = async (url) => {
    const cacheKey = getCacheKey(url);
    if (!cacheKey) return null;

    // Check in-memory cache first
    const memoryEntry = avatarCache.get(cacheKey);
    if (memoryEntry && !isExpired(memoryEntry.timestamp)) {
      avatarCacheMonitor.recordCacheHit();
      return memoryEntry.objectUrl;
    }

    // Check IndexedDB cache
    const dbEntry = await getFromIndexedDB(cacheKey);
    if (dbEntry && !isExpired(dbEntry.timestamp)) {
      avatarCacheMonitor.recordCacheHit();
      
      // Restore to memory cache
      const objectUrl = URL.createObjectURL(dbEntry.blob);
      objectUrls.add(objectUrl);
      
      evictOldestFromMemoryCache();
      avatarCache.set(cacheKey, {
        objectUrl,
        timestamp: dbEntry.timestamp,
        blob: dbEntry.blob
      });
      
      return objectUrl;
    }

    avatarCacheMonitor.recordCacheMiss();
    return null;
  };

  const loadAvatar = async (url) => {
    if (!url || typeof url !== 'string') {
      imageUri.value = null;
      return;
    }

    avatarCacheMonitor.recordRequest();
    const startTime = Date.now();

    // For public files, use direct URL without authentication (same as useAuthenticatedImage)
    if (!isPrivateFile(url)) {
      imageUri.value = getPublicImageUrl(url);
      avatarCacheMonitor.recordLoadTime(startTime, Date.now());
      return;
    }

    // For private files, use authenticated fetch with caching
    isLoading.value = true;
    error.value = null;

    const cacheKey = getCacheKey(url);

    try {
      // Try to get from cache first
      const cachedUrl = await getAvatarFromCache(cacheKey);
      if (cachedUrl) {
        imageUri.value = cachedUrl;
        isLoading.value = false;
        avatarCacheMonitor.recordLoadTime(startTime, Date.now());
        return;
      }

      // Fetch and cache if not found
      const objectUrl = await fetchAndCacheImage(cacheKey);
      imageUri.value = objectUrl;
      avatarCacheMonitor.recordLoadTime(startTime, Date.now());
      
    } catch (err) {
      console.error('Error fetching authenticated image:', err);
      error.value = err;
      avatarCacheMonitor.recordError();
      
      // Fallback to public URL approach for other errors
      imageUri.value = getPublicImageUrl(url);
    } finally {
      isLoading.value = false;
    }
  };

  // Watch for URL changes
  watch(
    () => fileURL.value || fileURL,
    (newURL) => loadAvatar(newURL),
    { immediate: true }
  );

  // Cleanup function
  const cleanup = () => {
    // Note: We don't revoke object URLs here as they might be used by other components
    // Global cleanup happens when the page unloads
  };

  onUnmounted(cleanup);

  return {
    imageUri,
    isLoading,
    error,
    refetch: () => loadAvatar(fileURL.value || fileURL),
    clearCache: () => {
      avatarCache.clear();
      objectUrls.forEach(url => URL.revokeObjectURL(url));
      objectUrls.clear();
    }
  };
}

// Global cleanup function - call this when the app unmounts
export const cleanupAvatarCache = () => {
  objectUrls.forEach(url => URL.revokeObjectURL(url));
  objectUrls.clear();
  avatarCache.clear();
  cleanupExpiredCache();
};

// Log cache status for debugging
export const logCacheStatus = () => {
};

// Preload avatar function for better UX
export const preloadAvatar = async (url) => {
  if (!url) return;
  
  avatarCacheMonitor.recordPreload();
  
  // Use the same normalization logic as getCacheKey
  const normalizedUrl = (() => {
    // In development mode, for private files, keep relative URLs to use Vite proxy
    if (import.meta.env.DEV && isPrivateFile(url)) {
      // If it's already relative, use it as-is
      if (!url.startsWith('http')) {
        return url;
      }
      // If it's absolute but points to private files, convert to relative for proxy
      if (url.includes('/private/files/')) {
        const match = url.match(/\/private\/files\/.*/);
        return match ? match[0] : url;
      }
    }
    
    // For production or public files, use absolute URLs
    return url.startsWith('http') ? url : `${import.meta.env.VITE_FRAPPE_API_URL}${url}`;
  })();
  
  // Check if already cached in memory
  const memoryEntry = avatarCache.get(normalizedUrl);
  if (memoryEntry && !isExpired(memoryEntry.timestamp)) {
    avatarCacheMonitor.recordCacheHit();
    return memoryEntry.objectUrl;
  }
  
  // Check IndexedDB cache
  const dbEntry = await getFromIndexedDB(normalizedUrl);
  if (dbEntry && !isExpired(dbEntry.timestamp)) {
    avatarCacheMonitor.recordCacheHit();
    return dbEntry;
  }
  
  avatarCacheMonitor.recordCacheMiss();
  
  // Only preload private files - public files don't need authentication
  if (!isPrivateFile(normalizedUrl)) {
    // Public files can be accessed directly, no need to preload
    return normalizedUrl;
  }

  // Fetch and cache in background if not found
  try {
    const response = await axiosInstance.get(normalizedUrl, {
      responseType: 'blob', // Important: get blob data for images
      headers: {
        'Accept': 'image/*',
      }
    });

    if (response.data) {
      const timestamp = Date.now();
      await saveToIndexedDB(normalizedUrl, response.data, timestamp);
      
      const objectUrl = URL.createObjectURL(response.data);
      objectUrls.add(objectUrl);
      
      evictOldestFromMemoryCache();
      avatarCache.set(normalizedUrl, {
        objectUrl,
        timestamp,
        blob: response.data
      });
      
      return objectUrl;
    }
  } catch (error) {
    avatarCacheMonitor.recordError();
  }
};

// Helper function to check if timestamp is expired
const isExpired = (timestamp) => {
  return Date.now() - timestamp > CACHE_CONFIG.maxAge;
};

// Periodic cleanup function - call this occasionally to clean up expired cache
export const periodicCacheCleanup = () => {
  cleanupExpiredCache();
}; 