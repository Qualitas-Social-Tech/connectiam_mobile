# Avatar Caching System

This document describes the avatar caching system implemented to reduce server load and improve performance for user avatar images.

## Overview

The avatar caching system implements a multi-layered caching strategy:

1. **In-Memory Cache** - Fast access for frequently used avatars
2. **IndexedDB Cache** - Persistent storage that survives page reloads
3. **LRU Eviction** - Automatically manages memory usage
4. **Cache Expiration** - Removes stale data after 24 hours

## Key Features

- **Automatic Cache Management**: Handles cache size limits and expiration
- **Performance Optimized**: In-memory cache for instant access, IndexedDB for persistence
- **Background Preloading**: Preloads avatars for better user experience
- **Memory Leak Prevention**: Proper cleanup of object URLs and event listeners
- **Graceful Degradation**: Falls back to direct URLs if caching fails

## Usage

### Basic Usage with useAvatarCache Composable

```vue
<script setup>
import { useAvatarCache } from '@/composables/useAvatarCache';

const avatarUrl = ref('/files/user-avatar.jpg');
const { imageUri, isLoading, error } = useAvatarCache(avatarUrl);
</script>

<template>
  <img v-if="imageUri" :src="imageUri" alt="User Avatar" />
  <div v-else-if="isLoading">Loading...</div>
  <div v-else>Default Avatar</div>
</template>
```

### Using the Enhanced UserAvatar Component

```vue
<template>
  <UserAvatar 
    :user-image="userImageUrl"
    :fallback-name="userName"
    :use-caching="true"
    size="w-10 h-10"
  />
</template>
```

### Preloading Avatars

```javascript
import { preloadAvatar } from '@/composables/useAvatarCache';

// Preload a single avatar
await preloadAvatar('/files/user-avatar.jpg');

// Preload multiple avatars (recommended approach in ChatDetailView)
const avatarsToPreload = ['/files/user1.jpg', '/files/user2.jpg'];
const promises = avatarsToPreload.map(url => preloadAvatar(url));
await Promise.allSettled(promises);
```

## Configuration

The cache can be configured by modifying `CACHE_CONFIG` in `useAvatarCache.js`:

```javascript
const CACHE_CONFIG = {
  maxAge: 1000 * 60 * 60 * 24, // 24 hours (in milliseconds)
  maxSize: 100, // Maximum number of cached avatars in memory
  dbName: 'AvatarCacheDB', // IndexedDB database name
  storeName: 'avatars', // IndexedDB store name
  version: 1 // IndexedDB version
};
```

## Implementation Details

### Cache Layers

1. **In-Memory Cache (Map)**
   - Fastest access
   - Limited by `maxSize` (default: 100 avatars)
   - Uses LRU eviction policy
   - Stores blob data and object URLs

2. **IndexedDB Cache**
   - Persistent across sessions
   - Stores blob data with timestamps
   - Automatic cleanup of expired entries
   - Fallback when memory cache misses

### Cache Key Strategy

Cache keys are normalized URLs:
- Relative URLs: Converted to absolute using `VITE_FRAPPE_API_URL`
- Absolute URLs: Used as-is
- Ensures consistent caching across different URL formats

### Memory Management

- Object URLs are tracked and properly revoked
- LRU eviction prevents memory overflow
- Global cleanup on page unload
- Periodic cleanup removes expired entries

## Performance Benefits

### Before Caching
- Each avatar request hits the server
- Multiple requests for the same avatar
- No persistence across page reloads
- Slower loading times for repeat views

### After Caching
- **Instant Loading**: In-memory cache provides immediate access
- **Reduced Server Load**: Avatars cached for 24 hours
- **Persistent Storage**: Survives page reloads and tab closures
- **Preloading**: Background loading improves perceived performance
- **Smart Memory Management**: Automatic cleanup prevents memory leaks

## Integration Points

### ChatDetailView.vue
- Uses `useAvatarCache` for chat header avatars
- Implements `preloadChannelAvatars()` for batch preloading
- Preloads avatars when new messages arrive

### UserAvatar.vue
- Enhanced with `useCaching` prop (default: true)
- Backward compatible with existing usage
- Automatically benefits all avatar displays

### Main App (main.js)
- Global cleanup on page unload
- Periodic cleanup every hour
- Proper resource management

## Monitoring and Debugging

### Debug Functions
```javascript
// Check cache status
console.log('Avatar cache size:', avatarCache.size);
console.log('Object URLs count:', objectUrls.size);

// Clear cache manually
const { clearCache } = useAvatarCache(someUrl);
clearCache();

// Global cleanup
import { cleanupAvatarCache } from '@/composables/useAvatarCache';
cleanupAvatarCache();
```

### Browser DevTools
- **Application Tab → IndexedDB**: View cached avatar data
- **Memory Tab**: Monitor object URL cleanup
- **Network Tab**: Verify reduced avatar requests

## Best Practices

1. **Always use caching for avatars** - Set `useCaching: true` in UserAvatar components
2. **Preload strategically** - Preload avatars for visible users and likely interactions
3. **Monitor cache size** - Adjust `maxSize` based on typical usage patterns
4. **Handle errors gracefully** - Always provide fallbacks for failed loads
5. **Clean up properly** - Ensure cleanup functions are called on component unmount

## Troubleshooting

### Common Issues

**Avatar not loading:**
- Check if the URL is correct
- Verify network connectivity
- Check browser console for errors

**Memory usage high:**
- Reduce `CACHE_CONFIG.maxSize`
- Implement more aggressive cleanup
- Check for memory leaks in object URL handling

**Cache not persisting:**
- Verify IndexedDB is supported and enabled
- Check browser storage limits
- Ensure proper error handling for IndexedDB operations

### Cache Reset
To completely reset the cache:
```javascript
// Clear in-memory cache
import { cleanupAvatarCache } from '@/composables/useAvatarCache';
cleanupAvatarCache();

// Clear IndexedDB (in browser console)
indexedDB.deleteDatabase('AvatarCacheDB');
```

## Future Enhancements

- **Service Worker Integration**: Offline caching with service workers
- **Smart Prefetching**: ML-based prediction of needed avatars
- **Progressive Loading**: Different resolutions based on usage context
- **Cache Analytics**: Detailed metrics on cache hit rates and performance
- **Background Sync**: Update cached avatars when online after offline usage 