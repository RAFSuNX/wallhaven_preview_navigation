// Background service worker for Wallhaven Fullscreen Preview extension

// Set default settings on extension install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(null, (existingSettings) => {
    const defaults = {
      prefetchAhead: 15,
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

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'download-wallpaper') return;
  const url = message.url;
  const filename = message.filename;
  if (!url || !filename) {
    sendResponse({ ok: false, error: 'missing-params' });
    return;
  }
  chrome.downloads.download({ url, filename, saveAs: false }, (downloadId) => {
    if (chrome.runtime.lastError || !downloadId) {
      sendResponse({ ok: false, error: chrome.runtime.lastError?.message || 'download-failed' });
      return;
    }
    sendResponse({ ok: true, downloadId });
  });
  return true;
});
