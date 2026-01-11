/**
 * Images Slice
 * Manages wallpaper browsing state
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Wallpaper } from '../../types/wallpaper';

interface ImagesState {
  wallpapers: Wallpaper[];
  currentIndex: number;
  isLoading: boolean;
  error: string | null;
  currentPage: number;
  hasMore: boolean;
  selectedSource: string; // 'wallhaven', 'unsplash', etc.
}

const initialState: ImagesState = {
  wallpapers: [],
  currentIndex: 0,
  isLoading: false,
  error: null,
  currentPage: 1,
  hasMore: true,
  selectedSource: 'wallhaven',
};

const imagesSlice = createSlice({
  name: 'images',
  initialState,
  reducers: {
    setWallpapers: (state, action: PayloadAction<Wallpaper[]>) => {
      state.wallpapers = action.payload;
    },
    appendWallpapers: (state, action: PayloadAction<Wallpaper[]>) => {
      state.wallpapers.push(...action.payload);
    },
    setCurrentIndex: (state, action: PayloadAction<number>) => {
      state.currentIndex = action.payload;
    },
    navigateNext: (state) => {
      if (state.currentIndex < state.wallpapers.length - 1) {
        state.currentIndex++;
      }
    },
    navigatePrevious: (state) => {
      if (state.currentIndex > 0) {
        state.currentIndex--;
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    incrementPage: (state) => {
      state.currentPage++;
    },
    setHasMore: (state, action: PayloadAction<boolean>) => {
      state.hasMore = action.payload;
    },
    setSelectedSource: (state, action: PayloadAction<string>) => {
      state.selectedSource = action.payload;
    },
    clearWallpapers: (state) => {
      state.wallpapers = [];
      state.currentIndex = 0;
      state.currentPage = 1;
      state.hasMore = true;
      state.error = null;
    },
  },
});

export const {
  setWallpapers,
  appendWallpapers,
  setCurrentIndex,
  navigateNext,
  navigatePrevious,
  setLoading,
  setError,
  setCurrentPage,
  incrementPage,
  setHasMore,
  setSelectedSource,
  clearWallpapers,
} = imagesSlice.actions;

export default imagesSlice.reducer;

// Selectors
export const selectWallpapers = (state: { images: ImagesState }) => state.images.wallpapers;
export const selectCurrentIndex = (state: { images: ImagesState }) => state.images.currentIndex;
export const selectCurrentWallpaper = (state: { images: ImagesState }) =>
  state.images.wallpapers[state.images.currentIndex];
export const selectIsLoading = (state: { images: ImagesState }) => state.images.isLoading;
export const selectError = (state: { images: ImagesState }) => state.images.error;
export const selectCurrentPage = (state: { images: ImagesState }) => state.images.currentPage;
export const selectHasMore = (state: { images: ImagesState }) => state.images.hasMore;
export const selectSelectedSource = (state: { images: ImagesState }) => state.images.selectedSource;
