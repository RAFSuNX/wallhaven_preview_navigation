/**
 * Prefetch Engine
 *
 * Smart image prefetching with direction-aware caching and adaptive downloads
 * Ported from chrome/content.js:442-589
 */

import { Wallpaper } from '../../types/wallpaper';
import { Settings } from '../../types/settings';
import { NavigationTracker } from './NavigationTracker';
import { CacheManager, CacheEntry } from './CacheManager';
import { SourceProvider } from '../../types/source';

export interface DownloadStats {
  activeDownloads: number;
  totalBytesDownloaded: number;
  currentSpeed: number; // MB/s
  speedSamples: number[];
  lastUpdateTime: number;
}

export interface PrefetchConfig {
  prefetchAhead: number;
  prefetchBehind: number;
  maxConcurrent: number;
  maxConcurrentBoost: number;
  adaptiveDownloads: boolean;
  rapidNavigationBoost: boolean;
}

export class PrefetchEngine {
  // Core components
  private navigationTracker: NavigationTracker;
  private cacheManager: CacheManager;
  private sourceProvider: SourceProvider;

  // State
  private wallpapers: Wallpaper[] = [];
  private currentIndex: number = 0;
  private prefetchQueue: Wallpaper[] = [];
  private inFlight: Set<string> = new Set();
  private queuedPrefetch: Set<string> = new Set();
  private activePrefetches: number = 0;
  private prefetchInProgress: boolean = false;

  // Configuration
  private config: PrefetchConfig;
  private currentMaxDownloads: number;

  // Stats
  private downloadStats: DownloadStats = {
    activeDownloads: 0,
    totalBytesDownloaded: 0,
    currentSpeed: 0,
    speedSamples: [],
    lastUpdateTime: Date.now(),
  };

  // Constants
  private readonly MAX_CONCURRENT_DOWNLOADS = 6;
  private readonly MAX_CONCURRENT_DOWNLOADS_BOOST = 10;
  private readonly FAST_CONNECTION_THRESHOLD = 1.0; // MB/s

  constructor(
    sourceProvider: SourceProvider,
    settings: Settings,
    cacheManager?: CacheManager
  ) {
    this.sourceProvider = sourceProvider;
    this.navigationTracker = new NavigationTracker();
    this.cacheManager = cacheManager || new CacheManager(
      50,
      settings.maxCacheSize * 1024 * 1024,
      settings.memoryPerImage * 1024 * 1024
    );

    this.config = {
      prefetchAhead: settings.prefetchAhead,
      prefetchBehind: settings.prefetchBehind,
      maxConcurrent: this.MAX_CONCURRENT_DOWNLOADS,
      maxConcurrentBoost: this.MAX_CONCURRENT_DOWNLOADS_BOOST,
      adaptiveDownloads: true,
      rapidNavigationBoost: true,
    };

    this.currentMaxDownloads = this.MAX_CONCURRENT_DOWNLOADS;
  }

  /**
   * Set wallpapers array
   */
  setWallpapers(wallpapers: Wallpaper[]): void {
    this.wallpapers = wallpapers;
  }

  /**
   * Navigate to a new index
   */
  navigateTo(newIndex: number): void {
    const oldIndex = this.currentIndex;
    this.currentIndex = newIndex;

    // Track navigation for adaptive prefetching
    this.navigationTracker.trackNavigation(newIndex, oldIndex);

    // Trigger prefetch around new position
    this.prefetchImages();
  }

  /**
   * Get current maximum concurrent downloads
   * Ported from chrome/content.js:515-523
   */
  private getCurrentMaxDownloads(): number {
    // Adaptive downloads based on connection speed
    if (this.config.adaptiveDownloads && this.downloadStats.currentSpeed > this.FAST_CONNECTION_THRESHOLD) {
      return Math.min(this.MAX_CONCURRENT_DOWNLOADS_BOOST, this.currentMaxDownloads);
    }

    // Rapid navigation boost
    if (this.navigationTracker.isRapidNavigationActive() && this.config.rapidNavigationBoost) {
      return this.MAX_CONCURRENT_DOWNLOADS_BOOST;
    }

    return this.currentMaxDownloads;
  }

  /**
   * Prefetch images around current position
   * Ported from chrome/content.js:442-506
   */
  private async prefetchImages(): Promise<void> {
    if (this.prefetchInProgress) {
      return;
    }

    this.prefetchInProgress = true;

    const indices: number[] = [];

    // Get optimized prefetch range based on navigation patterns
    const { ahead, behind } = this.navigationTracker.getOptimizedPrefetchRange(
      this.config.prefetchAhead,
      this.config.prefetchBehind
    );

    // Add current index
    indices.push(this.currentIndex);

    // Add ahead indices
    for (let i = 1; i <= ahead; i++) {
      if (this.currentIndex + i < this.wallpapers.length) {
        indices.push(this.currentIndex + i);
      }
    }

    // Add behind indices
    for (let i = 1; i <= behind; i++) {
      if (this.currentIndex - i >= 0) {
        indices.push(this.currentIndex - i);
      }
    }

    // Enqueue new fetches
    let newFetches = 0;
    indices.forEach(idx => {
      const wp = this.wallpapers[idx];
      if (wp && !this.cacheManager.has(wp.id) && !this.inFlight.has(wp.id) && !this.queuedPrefetch.has(wp.id)) {
        this.enqueuePrefetch(wp);
        newFetches++;
      }
    });

    console.log(
      `[PrefetchEngine] Prefetching ${newFetches} new images around index ${this.currentIndex + 1}, ` +
      `cache size: ${this.cacheManager.size()}/${this.wallpapers.length}`
    );

    // Enforce cache limits
    this.cacheManager.enforceCacheLimit();

    // Evict images outside range
    const wallpaperIds = this.wallpapers.map(w => w.id);
    this.cacheManager.evictOutsideRange(this.currentIndex, ahead, behind, wallpaperIds);

    this.prefetchInProgress = false;
  }

  /**
   * Enqueue a wallpaper for prefetching
   * Ported from chrome/content.js:508-513
   */
  private enqueuePrefetch(wallpaper: Wallpaper): void {
    if (
      !wallpaper ||
      this.inFlight.has(wallpaper.id) ||
      this.queuedPrefetch.has(wallpaper.id) ||
      this.cacheManager.has(wallpaper.id)
    ) {
      return;
    }

    this.prefetchQueue.push(wallpaper);
    this.queuedPrefetch.add(wallpaper.id);
    this.processPrefetchQueue();
  }

  /**
   * Process prefetch queue with concurrency limiting
   * Ported from chrome/content.js:561-589
   */
  private async processPrefetchQueue(): Promise<void> {
    const maxDownloads = this.getCurrentMaxDownloads();
    const availableSlots = maxDownloads;

    while (this.activePrefetches < availableSlots && this.prefetchQueue.length > 0) {
      const wallpaper = this.prefetchQueue.shift();
      if (!wallpaper) continue;

      this.queuedPrefetch.delete(wallpaper.id);
      this.inFlight.add(wallpaper.id);
      this.activePrefetches++;

      // Start download
      this.downloadImage(wallpaper)
        .then(entry => {
          if (entry) {
            this.cacheManager.set(wallpaper.id, entry);
            console.log(`[PrefetchEngine] Cached ${wallpaper.id}`);
          }
        })
        .catch(error => {
          console.error(`[PrefetchEngine] Failed to download ${wallpaper.id}:`, error);
        })
        .finally(() => {
          this.activePrefetches--;
          this.inFlight.delete(wallpaper.id);
          // Continue processing queue
          this.processPrefetchQueue();
        });
    }
  }

  /**
   * Download an image
   * To be implemented with platform-specific download logic
   */
  private async downloadImage(wallpaper: Wallpaper): Promise<Omit<CacheEntry, 'lastUsed'> | null> {
    try {
      const startTime = Date.now();

      // Resolve full URL
      const fullUrl = await this.sourceProvider.resolveFullUrl(wallpaper);

      // TODO: Implement actual download logic
      // For now, just create a placeholder entry
      const entry: Omit<CacheEntry, 'lastUsed'> = {
        id: wallpaper.id,
        url: fullUrl,
        bytes: 3.5 * 1024 * 1024, // Estimated
        source: wallpaper.source,
      };

      // Update download stats
      const downloadTime = Date.now() - startTime;
      this.updateDownloadStats(entry.bytes, downloadTime);

      return entry;
    } catch (error) {
      console.error(`[PrefetchEngine] Download error:`, error);
      return null;
    }
  }

  /**
   * Update download statistics
   */
  private updateDownloadStats(bytes: number, downloadTimeMs: number): void {
    this.downloadStats.totalBytesDownloaded += bytes;
    this.downloadStats.activeDownloads = this.activePrefetches;

    // Calculate speed (MB/s)
    const speedMBps = (bytes / 1024 / 1024) / (downloadTimeMs / 1000);
    this.downloadStats.speedSamples.push(speedMBps);

    // Keep only last 10 samples
    if (this.downloadStats.speedSamples.length > 10) {
      this.downloadStats.speedSamples.shift();
    }

    // Average speed
    const avgSpeed = this.downloadStats.speedSamples.reduce((a, b) => a + b, 0) / this.downloadStats.speedSamples.length;
    this.downloadStats.currentSpeed = avgSpeed;
    this.downloadStats.lastUpdateTime = Date.now();
  }

  /**
   * Get cached image
   */
  getCachedImage(id: string): CacheEntry | undefined {
    const entry = this.cacheManager.get(id);
    if (entry) {
      this.cacheManager.touch(id); // Update LRU
    }
    return entry;
  }

  /**
   * Check if image is cached
   */
  isCached(id: string): boolean {
    return this.cacheManager.has(id);
  }

  /**
   * Get download statistics
   */
  getStats(): DownloadStats {
    return { ...this.downloadStats };
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return this.cacheManager.getStats();
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cacheManager.clear();
    this.prefetchQueue = [];
    this.queuedPrefetch.clear();
    this.downloadStats = {
      activeDownloads: 0,
      totalBytesDownloaded: 0,
      currentSpeed: 0,
      speedSamples: [],
      lastUpdateTime: Date.now(),
    };
  }

  /**
   * Update configuration
   */
  updateConfig(settings: Partial<Settings>): void {
    if (settings.prefetchAhead !== undefined) {
      this.config.prefetchAhead = settings.prefetchAhead;
    }
    if (settings.prefetchBehind !== undefined) {
      this.config.prefetchBehind = settings.prefetchBehind;
    }

    // Update cache manager limits
    if (settings.maxCacheSize !== undefined || settings.memoryPerImage !== undefined) {
      this.cacheManager.updateLimits(
        undefined,
        settings.maxCacheSize ? settings.maxCacheSize * 1024 * 1024 : undefined,
        settings.memoryPerImage ? settings.memoryPerImage * 1024 * 1024 : undefined
      );
    }
  }
}
