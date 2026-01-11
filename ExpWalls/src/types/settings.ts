/**
 * App settings (ported from browser extension)
 */
export interface Settings {
  // Performance
  prefetchAhead: number; // Default: 15
  prefetchBehind: number; // Default: 2
  memoryPerImage: number; // MB, Default: 3.5

  // UI & Display
  uiPosition: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
  backdropBlur: number; // 0-20px, Default: 10
  autoShowIndicator: boolean; // Default: true
  showKeyboardHints: boolean; // Default: true

  // Advanced
  updateInterval: number; // ms, Default: 500
  notificationDuration: number; // ms, Default: 2000

  // Mobile-specific
  wifiOnlyMode: boolean; // Default: false
  batteryAwareMode: boolean; // Default: true
  maxCacheSize: number; // MB, Default: 500
}

/**
 * Default settings
 */
export const defaultSettings: Settings = {
  prefetchAhead: 15,
  prefetchBehind: 2,
  memoryPerImage: 3.5,
  uiPosition: 'bottom-right',
  backdropBlur: 10,
  autoShowIndicator: true,
  showKeyboardHints: true,
  updateInterval: 500,
  notificationDuration: 2000,
  wifiOnlyMode: false,
  batteryAwareMode: true,
  maxCacheSize: 500,
};
