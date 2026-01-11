/**
 * Cache Manager
 *
 * Manages image cache with LRU eviction and range-based cleanup
 * Ported from chrome/content.js:605-652
 */

export interface CacheEntry {
  id: string;
  url: string;
  localPath?: string; // File path on mobile device
  imageData?: any; // Platform-specific image data
  bytes: number;
  lastUsed: number; // Timestamp for LRU
  source: string; // 'wallhaven', 'unsplash', etc.
}

export interface CacheStats {
  totalEntries: number;
  totalBytes: number;
  maxEntries: number;
  maxBytes: number;
}

export class CacheManager {
  private cache: Map<string, CacheEntry> = new Map();
  private maxCacheSize: number = 50; // Max number of images
  private maxCacheBytes: number = 500 * 1024 * 1024; // 500MB default
  private memoryPerImage: number = 3.5 * 1024 * 1024; // 3.5MB average

  constructor(maxCacheSize: number = 50, maxCacheBytes?: number, memoryPerImage?: number) {
    this.maxCacheSize = maxCacheSize;
    if (maxCacheBytes !== undefined) {
      this.maxCacheBytes = maxCacheBytes;
    }
    if (memoryPerImage !== undefined) {
      this.memoryPerImage = memoryPerImage;
    }
  }

  /**
   * Set cache entry
   * Ported from chrome/content.js:605-608
   */
  set(id: string, entry: Omit<CacheEntry, 'lastUsed'>): void {
    const bytes = entry.bytes || this.estimateBytes(entry);
    this.cache.set(id, {
      ...entry,
      bytes,
      lastUsed: Date.now(),
    });
  }

  /**
   * Get cache entry
   */
  get(id: string): CacheEntry | undefined {
    return this.cache.get(id);
  }

  /**
   * Check if entry exists in cache
   */
  has(id: string): boolean {
    return this.cache.has(id);
  }

  /**
   * Touch cache entry (update lastUsed timestamp)
   * Ported from chrome/content.js:610-615
   */
  touch(id: string): void {
    const entry = this.cache.get(id);
    if (entry) {
      entry.lastUsed = Date.now();
    }
  }

  /**
   * Delete cache entry
   */
  delete(id: string): boolean {
    return this.cache.delete(id);
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Clear entire cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get all cache entries
   */
  entries(): IterableIterator<[string, CacheEntry]> {
    return this.cache.entries();
  }

  /**
   * Get all cache keys
   */
  keys(): IterableIterator<string> {
    return this.cache.keys();
  }

  /**
   * Estimate bytes for an image
   */
  private estimateBytes(entry: Partial<CacheEntry>): number {
    // Use provided bytes if available
    if (entry.bytes) {
      return entry.bytes;
    }
    // Otherwise use average estimate
    return this.memoryPerImage;
  }

  /**
   * Enforce cache size limit using LRU eviction
   * Ported from chrome/content.js:617-629
   */
  enforceCacheLimit(): number {
    if (this.cache.size <= this.maxCacheSize) {
      return 0;
    }

    // LRU eviction: remove least recently used entries
    const entries = Array.from(this.cache.entries())
      .map(([id, entry]) => ({ id, lastUsed: entry.lastUsed }))
      .sort((a, b) => a.lastUsed - b.lastUsed);

    const toRemove = this.cache.size - this.maxCacheSize;
    let removed = 0;

    for (let i = 0; i < toRemove; i++) {
      this.cache.delete(entries[i].id);
      removed++;
    }

    if (removed > 0) {
      console.log(`[CacheManager] LRU evicted ${removed} images`);
    }

    return removed;
  }

  /**
   * Evict images outside the current viewing range
   * Ported from chrome/content.js:631-652
   *
   * @param currentIndex Current wallpaper position
   * @param prefetchAhead Number of images prefetched ahead
   * @param prefetchBehind Number of images prefetched behind
   * @param wallpaperIds Array of wallpaper IDs in order
   */
  evictOutsideRange(
    currentIndex: number,
    prefetchAhead: number,
    prefetchBehind: number,
    wallpaperIds: string[]
  ): number {
    // Keep range: 2x prefetch window
    const keepRange = {
      start: Math.max(0, currentIndex - (prefetchBehind * 2)),
      end: Math.min(wallpaperIds.length - 1, currentIndex + (prefetchAhead * 2)),
    };

    // Build set of IDs to keep
    const idsToKeep = new Set<string>();
    for (let i = keepRange.start; i <= keepRange.end; i++) {
      if (wallpaperIds[i]) {
        idsToKeep.add(wallpaperIds[i]);
      }
    }

    // Evict images not in keep range
    let evictedCount = 0;
    for (const id of this.cache.keys()) {
      if (!idsToKeep.has(id)) {
        this.cache.delete(id);
        evictedCount++;
      }
    }

    if (evictedCount > 0) {
      console.log(`[CacheManager] Range evicted ${evictedCount} images`);
    }

    return evictedCount;
  }

  /**
   * Enforce byte limit (mobile-specific)
   * Evicts LRU entries until under byte limit
   */
  enforceByteLimit(): number {
    const totalBytes = this.getTotalBytes();
    if (totalBytes <= this.maxCacheBytes) {
      return 0;
    }

    // LRU eviction until under limit
    const entries = Array.from(this.cache.entries())
      .map(([id, entry]) => ({ id, lastUsed: entry.lastUsed, bytes: entry.bytes }))
      .sort((a, b) => a.lastUsed - b.lastUsed);

    let currentBytes = totalBytes;
    let removed = 0;

    for (const entry of entries) {
      if (currentBytes <= this.maxCacheBytes) {
        break;
      }
      this.cache.delete(entry.id);
      currentBytes -= entry.bytes;
      removed++;
    }

    if (removed > 0) {
      console.log(`[CacheManager] Byte limit evicted ${removed} images`);
    }

    return removed;
  }

  /**
   * Get total bytes used by cache
   */
  getTotalBytes(): number {
    let total = 0;
    for (const entry of this.cache.values()) {
      total += entry.bytes;
    }
    return total;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return {
      totalEntries: this.cache.size,
      totalBytes: this.getTotalBytes(),
      maxEntries: this.maxCacheSize,
      maxBytes: this.maxCacheBytes,
    };
  }

  /**
   * Update cache limits
   */
  updateLimits(maxCacheSize?: number, maxCacheBytes?: number, memoryPerImage?: number): void {
    if (maxCacheSize !== undefined) {
      this.maxCacheSize = maxCacheSize;
    }
    if (maxCacheBytes !== undefined) {
      this.maxCacheBytes = maxCacheBytes;
    }
    if (memoryPerImage !== undefined) {
      this.memoryPerImage = memoryPerImage;
    }

    // Enforce new limits
    this.enforceCacheLimit();
    this.enforceByteLimit();
  }
}
