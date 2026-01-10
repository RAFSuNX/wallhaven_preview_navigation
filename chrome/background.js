// Background service worker for Wallhaven Fullscreen Preview extension

// Set default settings on extension install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(null, (existingSettings) => {
    const defaults = {
      prefetchAhead: 8,
      prefetchBehind: 2,
      updateInterval: 500,
      uiPosition: 'bottom-left',
      autoShowIndicator: true,
      backdropBlur: 10,
      notificationDuration: 2000,
      memoryPerImage: 3.5
    };

    // Only set defaults for missing keys (don't overwrite existing settings)
    const settingsToSet = {};
    for (const [key, value] of Object.entries(defaults)) {
      if (!(key in existingSettings)) {
        settingsToSet[key] = value;
      }
    }

    if (Object.keys(settingsToSet).length > 0) {
      chrome.storage.sync.set(settingsToSet, () => {
        console.log('[Wallhaven Extension] Default settings initialized:', settingsToSet);
      });
    }
  });
});
