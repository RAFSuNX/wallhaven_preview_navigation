/**
 * Settings Slice
 * Manages app settings (ported from chrome extension)
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Settings, defaultSettings } from '../../types/settings';

interface SettingsState {
  settings: Settings;
  isLoaded: boolean;
}

const initialState: SettingsState = {
  settings: defaultSettings,
  isLoaded: false,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setSettings: (state, action: PayloadAction<Partial<Settings>>) => {
      state.settings = { ...state.settings, ...action.payload };
    },
    resetSettings: (state) => {
      state.settings = defaultSettings;
    },
    setSettingsLoaded: (state, action: PayloadAction<boolean>) => {
      state.isLoaded = action.payload;
    },
    // Individual setting updates
    setPrefetchAhead: (state, action: PayloadAction<number>) => {
      state.settings.prefetchAhead = action.payload;
    },
    setPrefetchBehind: (state, action: PayloadAction<number>) => {
      state.settings.prefetchBehind = action.payload;
    },
    setMemoryPerImage: (state, action: PayloadAction<number>) => {
      state.settings.memoryPerImage = action.payload;
    },
    setUiPosition: (state, action: PayloadAction<Settings['uiPosition']>) => {
      state.settings.uiPosition = action.payload;
    },
    setBackdropBlur: (state, action: PayloadAction<number>) => {
      state.settings.backdropBlur = action.payload;
    },
    setAutoShowIndicator: (state, action: PayloadAction<boolean>) => {
      state.settings.autoShowIndicator = action.payload;
    },
    setShowKeyboardHints: (state, action: PayloadAction<boolean>) => {
      state.settings.showKeyboardHints = action.payload;
    },
    setUpdateInterval: (state, action: PayloadAction<number>) => {
      state.settings.updateInterval = action.payload;
    },
    setNotificationDuration: (state, action: PayloadAction<number>) => {
      state.settings.notificationDuration = action.payload;
    },
    // Mobile-specific
    setWifiOnlyMode: (state, action: PayloadAction<boolean>) => {
      state.settings.wifiOnlyMode = action.payload;
    },
    setBatteryAwareMode: (state, action: PayloadAction<boolean>) => {
      state.settings.batteryAwareMode = action.payload;
    },
    setMaxCacheSize: (state, action: PayloadAction<number>) => {
      state.settings.maxCacheSize = action.payload;
    },
  },
});

export const {
  setSettings,
  resetSettings,
  setSettingsLoaded,
  setPrefetchAhead,
  setPrefetchBehind,
  setMemoryPerImage,
  setUiPosition,
  setBackdropBlur,
  setAutoShowIndicator,
  setShowKeyboardHints,
  setUpdateInterval,
  setNotificationDuration,
  setWifiOnlyMode,
  setBatteryAwareMode,
  setMaxCacheSize,
} = settingsSlice.actions;

export default settingsSlice.reducer;

// Selectors
export const selectSettings = (state: { settings: SettingsState }) => state.settings.settings;
export const selectIsSettingsLoaded = (state: { settings: SettingsState }) => state.settings.isLoaded;
export const selectPrefetchAhead = (state: { settings: SettingsState }) => state.settings.settings.prefetchAhead;
export const selectPrefetchBehind = (state: { settings: SettingsState }) => state.settings.settings.prefetchBehind;
export const selectWifiOnlyMode = (state: { settings: SettingsState }) => state.settings.settings.wifiOnlyMode;
export const selectBatteryAwareMode = (state: { settings: SettingsState }) => state.settings.settings.batteryAwareMode;
