/**
 * Redux Store Configuration
 */

import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from './slices/settingsSlice';
import imagesReducer from './slices/imagesSlice';
import cacheReducer from './slices/cacheSlice';

export const store = configureStore({
  reducer: {
    settings: settingsReducer,
    images: imagesReducer,
    cache: cacheReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore Set objects in cache slice
        ignoredPaths: ['cache.cachedIds'],
        ignoredActions: ['cache/setCachedIds', 'cache/addCachedId'],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
