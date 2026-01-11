/**
 * Cache Slice
 * Manages cache statistics and status
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DownloadStats } from '../../core/prefetch';

interface CacheState {
  // Cache statistics
  totalEntries: number;
  totalBytes: number;
  maxEntries: number;
  maxBytes: number;

  // Download statistics
  downloadStats: DownloadStats;

  // Cached wallpaper IDs
  cachedIds: Set<string>;
}

const initialState: CacheState = {
  totalEntries: 0,
  totalBytes: 0,
  maxEntries: 50,
  maxBytes: 500 * 1024 * 1024, // 500MB

  downloadStats: {
    activeDownloads: 0,
    totalBytesDownloaded: 0,
    currentSpeed: 0,
    speedSamples: [],
    lastUpdateTime: Date.now(),
  },

  cachedIds: new Set<string>(),
};

const cacheSlice = createSlice({
  name: 'cache',
  initialState,
  reducers: {
    updateCacheStats: (
      state,
      action: PayloadAction<{
        totalEntries: number;
        totalBytes: number;
        maxEntries: number;
        maxBytes: number;
      }>
    ) => {
      state.totalEntries = action.payload.totalEntries;
      state.totalBytes = action.payload.totalBytes;
      state.maxEntries = action.payload.maxEntries;
      state.maxBytes = action.payload.maxBytes;
    },
    updateDownloadStats: (state, action: PayloadAction<DownloadStats>) => {
      state.downloadStats = action.payload;
    },
    addCachedId: (state, action: PayloadAction<string>) => {
      state.cachedIds.add(action.payload);
    },
    removeCachedId: (state, action: PayloadAction<string>) => {
      state.cachedIds.delete(action.payload);
    },
    setCachedIds: (state, action: PayloadAction<string[]>) => {
      state.cachedIds = new Set(action.payload);
    },
    clearCache: (state) => {
      state.totalEntries = 0;
      state.totalBytes = 0;
      state.cachedIds.clear();
      state.downloadStats = {
        activeDownloads: 0,
        totalBytesDownloaded: state.downloadStats.totalBytesDownloaded, // Keep total downloaded
        currentSpeed: 0,
        speedSamples: [],
        lastUpdateTime: Date.now(),
      };
    },
  },
});

export const {
  updateCacheStats,
  updateDownloadStats,
  addCachedId,
  removeCachedId,
  setCachedIds,
  clearCache,
} = cacheSlice.actions;

export default cacheSlice.reducer;

// Selectors
export const selectCacheStats = (state: { cache: CacheState }) => ({
  totalEntries: state.cache.totalEntries,
  totalBytes: state.cache.totalBytes,
  maxEntries: state.cache.maxEntries,
  maxBytes: state.cache.maxBytes,
});

export const selectDownloadStats = (state: { cache: CacheState }) => state.cache.downloadStats;
export const selectCachedIds = (state: { cache: CacheState }) => state.cache.cachedIds;
export const selectIsCached = (id: string) => (state: { cache: CacheState }) =>
  state.cache.cachedIds.has(id);
