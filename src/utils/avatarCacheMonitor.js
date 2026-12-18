// Avatar Cache Performance Monitor
// This utility tracks cache performance metrics for optimization

class AvatarCacheMonitor {
  constructor() {
    this.stats = {
      requests: 0,
      cacheHits: 0,
      cacheMisses: 0,
      preloads: 0,
      errors: 0,
      totalLoadTime: 0,
      averageLoadTime: 0
    };
    
    this.startTime = Date.now();
    this.loadTimes = [];
  }

  recordRequest() {
    this.stats.requests++;
  }

  recordCacheHit() {
    this.stats.cacheHits++;
  }

  recordCacheMiss() {
    this.stats.cacheMisses++;
  }

  recordPreload() {
    this.stats.preloads++;
  }

  recordError() {
    this.stats.errors++;
  }

  recordLoadTime(startTime, endTime) {
    const loadTime = endTime - startTime;
    this.loadTimes.push(loadTime);
    this.stats.totalLoadTime += loadTime;
    this.stats.averageLoadTime = this.stats.totalLoadTime / this.loadTimes.length;
  }

  getCacheHitRate() {
    const totalCacheAttempts = this.stats.cacheHits + this.stats.cacheMisses;
    return totalCacheAttempts > 0 ? (this.stats.cacheHits / totalCacheAttempts) * 100 : 0;
  }

  getErrorRate() {
    return this.stats.requests > 0 ? (this.stats.errors / this.stats.requests) * 100 : 0;
  }

  getStats() {
    return {
      ...this.stats,
      cacheHitRate: this.getCacheHitRate().toFixed(2) + '%',
      errorRate: this.getErrorRate().toFixed(2) + '%',
      uptime: ((Date.now() - this.startTime) / 1000 / 60).toFixed(2) + ' minutes',
      medianLoadTime: this.getMedianLoadTime()
    };
  }

  getMedianLoadTime() {
    if (this.loadTimes.length === 0) return 0;
    
    const sorted = [...this.loadTimes].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    
    return sorted.length % 2 !== 0 
      ? sorted[mid] 
      : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  reset() {
    this.stats = {
      requests: 0,
      cacheHits: 0,
      cacheMisses: 0,
      preloads: 0,
      errors: 0,
      totalLoadTime: 0,
      averageLoadTime: 0
    };
    this.startTime = Date.now();
    this.loadTimes = [];
  }

  logStats() {
    const stats = this.getStats();
    console.table(stats);
  }

  // Development helper to show cache performance
  getPerformanceReport() {
    const stats = this.getStats();
    return `
Avatar Cache Performance Report
================================
Requests: ${stats.requests}
Cache Hits: ${stats.cacheHits} (${stats.cacheHitRate})
Cache Misses: ${stats.cacheMisses}
Preloads: ${stats.preloads}
Errors: ${stats.errors} (${stats.errorRate})
Average Load Time: ${stats.averageLoadTime.toFixed(2)}ms
Median Load Time: ${stats.medianLoadTime.toFixed(2)}ms
Uptime: ${stats.uptime}
`;
  }
}

// Global instance
const avatarCacheMonitor = new AvatarCacheMonitor();

// Development helper - add to window for easy access in console
if (import.meta.env.DEV) {
  window.avatarCacheMonitor = avatarCacheMonitor;
  
  // Log stats every 5 minutes in development
  setInterval(() => {
    if (avatarCacheMonitor.stats.requests > 0) {
    }
  }, 5 * 60 * 1000);
}

export default avatarCacheMonitor; 