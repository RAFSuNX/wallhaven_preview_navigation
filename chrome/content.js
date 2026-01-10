// Wallhaven Fullscreen Preview - Content Script
// Converted from userscript for Chrome Extension

(function() {
    'use strict';

    // Debug flag - set to false to disable console spam
    const DEBUG = false;
    const log = (...args) => DEBUG && console.log('[Wallhaven Extension]', ...args);
    const logError = (...args) => console.error('[Wallhaven Extension]', ...args);

    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Default settings - used immediately for instant startup
    let settings = {
        prefetchAhead: 15,
        prefetchBehind: 2,
        updateInterval: 500,
        uiPosition: 'bottom-left',
        autoShowIndicator: true,
        backdropBlur: 10,
        notificationDuration: 2000,
        memoryPerImage: 3.5,
        maxCacheSize: 50, // Maximum images to cache
        adaptiveDownloads: true, // Adjust concurrent downloads based on speed
        hoverPrefetch: true, // Prefetch on hover
        rapidNavigationBoost: true // Boost downloads during rapid navigation
    };

    // Load settings from chrome.storage asynchronously (non-blocking)
    function loadSettings() {
        chrome.storage.sync.get({
            prefetchAhead: 15,
            prefetchBehind: 2,
            updateInterval: 500,
            uiPosition: 'bottom-left',
            autoShowIndicator: true,
            backdropBlur: 10,
            notificationDuration: 2000,
            memoryPerImage: 3.5
        }, (loadedSettings) => {
            settings = loadedSettings;
            log('Settings loaded:', settings);
        });
    }

    // Get position styles from setting
    function getPositionStyles(position) {
        const positions = {
            'bottom-left': { bottom: '20px', left: '20px', top: 'auto', right: 'auto' },
            'bottom-right': { bottom: '20px', right: '20px', top: 'auto', left: 'auto' },
            'top-left': { top: '20px', left: '20px', bottom: 'auto', right: 'auto' },
            'top-right': { top: '20px', right: '20px', bottom: 'auto', left: 'auto' }
        };
        return positions[position] || positions['bottom-left'];
    }

    // Load settings in background (non-blocking)
    loadSettings();

    const MAX_CONCURRENT_DOWNLOADS = 6;
    const MAX_CONCURRENT_DOWNLOADS_BOOST = 10;
    const MIN_CONCURRENT_DOWNLOADS = 6;
    const FAST_CONNECTION_THRESHOLD = 5; // MB/s

    let currentIndex = 0;
    let lastHighlightedIndex = -1;
    let lastDisplayedIndex = -1;
    let pendingPrimaryId = null;
    let displayOverrideIndex = -1;
    let wallpapers = [];

    // Navigation tracking for adaptive prefetching
    let navigationDirection = 0; // 1 = forward, -1 = backward, 0 = unknown
    let navigationHistory = [];
    let lastNavigationTime = 0;
    let rapidNavigationActive = false;
    let rapidNavigationTimeout = null;
    let currentMaxDownloads = MAX_CONCURRENT_DOWNLOADS;
    let fullscreenMode = false;
    let coverMode = false;
    let fullscreenOverlay = null;
    let fullscreenElements = null;
    let imageCache = new Map();
    let inFlight = new Set();
    let inFlightPromises = new Map();
    let updateWaiters = new Set();
    let queuedPrefetch = new Set();
    let prefetchQueue = [];
    let activePrefetches = 0;
    let priorityDownloadId = null;
    let progressIndicator = null;
    let progressElements = null;
    let prefetchInProgress = false;
    let hoveredIndex = -1;
    let lastHoverIndex = -1;
    let fullscreenUpdateInterval = null;
    let loaderCheckTimeout = null;
    let thumbnailCheckInterval = null;

    // Live stats tracking
    let downloadStats = {
        activeDownloads: 0,
        totalBytesDownloaded: 0,
        currentSpeed: 0,
        speedSamples: [],
        lastUpdateTime: Date.now()
    };

    function setupNetworkHints() {
        const head = document.head || document.documentElement;
        if (!head || document.getElementById('wh-network-hints')) return;
        const fragment = document.createDocumentFragment();
        const hints = [
            { rel: 'dns-prefetch', href: 'https://w.wallhaven.cc' },
            { rel: 'preconnect', href: 'https://w.wallhaven.cc', crossOrigin: '' }
        ];
        hints.forEach((hint) => {
            const link = document.createElement('link');
            link.rel = hint.rel;
            link.href = hint.href;
            if (Object.prototype.hasOwnProperty.call(hint, 'crossOrigin')) {
                link.crossOrigin = hint.crossOrigin;
            }
            fragment.appendChild(link);
        });
        const marker = document.createElement('meta');
        marker.id = 'wh-network-hints';
        fragment.appendChild(marker);
        head.appendChild(fragment);
    }

    // Initialize the script
    function init() {
        log('Initializing...');
        setupNetworkHints();
        collectWallpapers();
        addKeyboardListeners();
        setupHoverDelegation();
        highlightCurrentWallpaper();
        showInitNotification();
        startLiveUpdates();
    }

    // Start live updates for status indicator (lightweight)
    function startLiveUpdates() {
        // Update using configured interval
        setInterval(() => {
            if (progressIndicator && progressIndicator.style.display !== 'none') {
                if (downloadStats.activeDownloads > 0 || downloadStats.speedSamples.length > 0) {
                    updateProgressIndicator();
                }
            }

            if (fullscreenMode) {
                updateFullscreenControls();
            }

            if (downloadStats.activeDownloads === 0 && downloadStats.speedSamples.length > 0) {
                const timeSinceLastUpdate = Date.now() - downloadStats.lastUpdateTime;
                if (timeSinceLastUpdate > 2000) {
                    downloadStats.currentSpeed *= 0.7;
                    if (downloadStats.currentSpeed < 0.1) {
                        downloadStats.speedSamples = [];
                        downloadStats.currentSpeed = 0;
                    }
                }
            }
        }, settings.updateInterval);
    }

    // Show initialization notification
    function showInitNotification() {
        if (wallpapers.length > 0) {
            showNotification(`Found ${wallpapers.length} wallpapers. Hover any wallpaper + press V!`, 3000);
        } else {
            showNotification('Wallhaven Fullscreen loaded. Waiting for wallpapers...', settings.notificationDuration);
        }
    }

    // Collect all wallpaper elements from the page
    function collectWallpapers(triggerScroll = false, roots = null) {
        const existingIds = new Set(wallpapers.map(wp => wp.id));
        let newWallpapers = [];

        // Try multiple possible selectors for Wallhaven's structure
        const selectors = [
            'figure.thumb',
            'figure',
            '.thumb-listing-page ul li',
            '.thumb-listing-page figure',
            '[class*="thumb"]'
        ];

        let figures = [];
        if (roots && roots.length > 0) {
            const matched = new Set();
            roots.forEach(root => {
                if (!root || root.nodeType !== 1) return;
                selectors.forEach(selector => {
                    if (root.matches && root.matches(selector)) {
                        matched.add(root);
                    }
                    root.querySelectorAll?.(selector).forEach(el => matched.add(el));
                });
            });
            figures = Array.from(matched);
        }

        if (figures.length === 0) {
            for (const selector of selectors) {
                figures = document.querySelectorAll(selector);
                if (figures.length > 0) {
                    log(` Found ${figures.length} elements with selector: ${selector}`);
                    break;
                }
            }
        }

        if (figures.length === 0) {
            log(' No wallpaper elements found, trying alternative method...');
            // Alternative: find all links to wallhaven.cc/w/
            const allLinks = document.querySelectorAll('a[href*="/w/"]');
            allLinks.forEach(link => {
                const wallpaperId = link.href.match(/wallhaven\.cc\/w\/(\w+)/)?.[1];
                if (wallpaperId && !existingIds.has(wallpaperId)) {
                    const img = link.querySelector('img') || link.parentElement?.querySelector('img');
                    if (img) {
                        const thumbUrl = img.dataset.src || img.src;

                        const isPng = !!link.closest('figure')?.querySelector('.png');
                        const wp = {
                            id: wallpaperId,
                            thumbUrl: thumbUrl,
                            fullUrls: generatePossibleUrls(wallpaperId, thumbUrl, isPng),
                            pageUrl: link.href,
                            element: link.closest('figure') || link.closest('li') || link.parentElement
                        };

                        newWallpapers.push(wp);
                        existingIds.add(wallpaperId);
                    }
                }
            });
        } else {
            figures.forEach((figure, index) => {
                const link = figure.querySelector('a[href*="/w/"]') || figure.closest('a[href*="/w/"]');
                const img = figure.querySelector('img');

                if (link && img) {
                    const wallpaperId = link.href.match(/wallhaven\.cc\/w\/(\w+)/)?.[1];
                    if (wallpaperId && !existingIds.has(wallpaperId)) {
                        const thumbUrl = img.dataset.src || img.src;

                        const isPng = !!figure.querySelector('.png');
                        const wp = {
                            id: wallpaperId,
                            thumbUrl: thumbUrl,
                            fullUrls: generatePossibleUrls(wallpaperId, thumbUrl, isPng),
                            pageUrl: link.href,
                            element: figure
                        };

                        newWallpapers.push(wp);
                        existingIds.add(wallpaperId);
                    }
                }
            });
        }

        // Add new wallpapers to the list
        const startIndex = wallpapers.length;
        newWallpapers.forEach((wp, offset) => {
            const index = startIndex + offset;
            wp.index = index;
            if (wp.element) {
                wp.element.dataset.wallhavenIndex = String(index);
            }
        });
        wallpapers = wallpapers.concat(newWallpapers);

        log(` Collected ${wallpapers.length} total wallpapers (${newWallpapers.length} new)`);

        // Show progress indicator if we have wallpapers and autoShowIndicator is true
        if (wallpapers.length > 0 && !progressIndicator && settings.autoShowIndicator) {
            showProgressIndicator();
        }

        // INSTANT PREFETCH: Aggressively prefetch first 5 wallpapers on page load
        // This ensures immediate "breakless browsing" - images ready before hover
        if (newWallpapers.length > 0 && imageCache.size === 0) {
            const instantPrefetchCount = Math.min(5, wallpapers.length);
            log(` INSTANT PREFETCH: Loading first ${instantPrefetchCount} wallpapers...`);
            for (let i = 0; i < instantPrefetchCount; i++) {
                const wp = wallpapers[i];
                if (wp && !imageCache.has(wp.id)) {
                    enqueuePrefetch(wp);
                }
            }
        }

        // If we need more wallpapers, trigger scroll to load more
        if (triggerScroll && newWallpapers.length === 0) {
            triggerInfiniteScroll();
        }
    }

    function getWallpaperIndexFromElement(el) {
        if (!el || !el.dataset || !el.dataset.wallhavenIndex) return -1;
        const index = parseInt(el.dataset.wallhavenIndex, 10);
        return Number.isNaN(index) ? -1 : index;
    }

    function setHoverIndex(index) {
        if (lastHoverIndex === index) return;
        if (lastHoverIndex >= 0 && wallpapers[lastHoverIndex]?.element) {
            wallpapers[lastHoverIndex].element.style.transform = '';
        }
        lastHoverIndex = index;
        if (index >= 0 && wallpapers[index]?.element) {
            const el = wallpapers[index].element;
            el.style.transform = 'scale(1.02)';
            el.style.transition = 'transform 0.2s ease';
        }
    }

    function handleHoverEnter(index) {
        hoveredIndex = index;
        setHoverIndex(index);
        if (!fullscreenMode) {
            currentIndex = index;
            highlightCurrentWallpaper();
        }

        // Hover prefetch: start downloading full image when user hovers
        if (settings.hoverPrefetch && index >= 0 && index < wallpapers.length) {
            const wp = wallpapers[index];
            if (wp && !imageCache.has(wp.id) && !inFlight.has(wp.id) && !queuedPrefetch.has(wp.id)) {
                enqueuePrefetch(wp);
            }
        }
    }

    function handleHoverLeave(index) {
        if (hoveredIndex === index) {
            hoveredIndex = -1;
        }
        setHoverIndex(-1);
    }

    function setupHoverDelegation() {
        document.addEventListener('mouseover', (e) => {
            const target = e.target.closest('[data-wallhaven-index]');
            const index = getWallpaperIndexFromElement(target);
            if (index < 0) return;
            if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-wallhaven-index]') === target) {
                return;
            }
            handleHoverEnter(index);
        });

        document.addEventListener('mouseout', (e) => {
            const target = e.target.closest('[data-wallhaven-index]');
            const index = getWallpaperIndexFromElement(target);
            if (index < 0) return;
            if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-wallhaven-index]') === target) {
                return;
            }
            handleHoverLeave(index);
        });
    }

    // Trigger Wallhaven's infinite scroll to load more wallpapers
    function triggerInfiniteScroll() {
        log(' Triggering infinite scroll...');

        // Scroll to bottom to trigger lazy loading
        const scrollHeight = document.documentElement.scrollHeight;
        const targetScroll = scrollHeight - window.innerHeight - 500;

        window.scrollTo({
            top: targetScroll,
            behavior: 'smooth'
        });

        // Wait a bit and check for new wallpapers
        setTimeout(() => {
            collectWallpapers();
        }, 2000);
    }

    // Generate possible URLs for the wallpaper
    function generatePossibleUrls(wallpaperId, thumbUrl, preferPng) {
        const prefix = wallpaperId.substring(0, 2);

        // Try to detect file extension from thumb URL
        let extensions = ['jpg', 'png'];
        if (preferPng) {
            extensions = ['png'];
        } else if (thumbUrl && thumbUrl.includes('.png')) {
            extensions = ['png', 'jpg'];
        }

        const urls = [];
        extensions.forEach(ext => {
            urls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${wallpaperId}.${ext}`);
        });

        return urls;
    }

    // Prefetch images based on user position (direction-aware)
    function prefetchImages() {
        if (prefetchInProgress) return;
        prefetchInProgress = true;

        const indices = [];
        let prefetchAhead = settings.prefetchAhead;
        let prefetchBehind = settings.prefetchBehind;

        // Direction-aware prefetching: boost in direction of travel
        if (rapidNavigationActive && navigationDirection === 1) {
            prefetchAhead = 25; // Boost forward
            prefetchBehind = 1; // Reduce backward
        } else if (rapidNavigationActive && navigationDirection === -1) {
            prefetchAhead = 1; // Reduce forward
            prefetchBehind = 10; // Boost backward
        } else if (navigationDirection === 1) {
            prefetchAhead = 20; // Slight boost forward
        } else if (navigationDirection === -1) {
            prefetchBehind = 5; // Slight boost backward
        }

        indices.push(currentIndex);

        for (let i = 1; i <= prefetchAhead; i++) {
            if (currentIndex + i < wallpapers.length) {
                indices.push(currentIndex + i);
            }
        }

        for (let i = 1; i <= prefetchBehind; i++) {
            if (currentIndex - i >= 0) {
                indices.push(currentIndex - i);
            }
        }

        let newFetches = 0;
        indices.forEach(idx => {
            const wp = wallpapers[idx];
        if (wp && !imageCache.has(wp.id) && !inFlight.has(wp.id) && !queuedPrefetch.has(wp.id)) {
            enqueuePrefetch(wp);
            newFetches++;
        }
        });

        log(` Prefetching ${newFetches} new images around index ${currentIndex + 1}, cache size: ${imageCache.size}/${wallpapers.length}`);

        enforceCacheLimit();
        evictOutsideRange(prefetchAhead, prefetchBehind);

        // Check if we need to load more wallpapers from the page (when getting close to the end)
        const remainingWallpapers = wallpapers.length - currentIndex;
        if (remainingWallpapers < 10) {
            log(` Running low on wallpapers (${remainingWallpapers} remaining), collecting more...`);
            setTimeout(() => {
                const beforeCount = wallpapers.length;
                collectWallpapers(true);
                const afterCount = wallpapers.length;
                if (afterCount > beforeCount) {
                    log(` Found ${afterCount - beforeCount} new wallpapers!`);
                }
            }, 100);
        }

        prefetchInProgress = false;
    }

    function enqueuePrefetch(wallpaper) {
        if (!wallpaper || inFlight.has(wallpaper.id) || queuedPrefetch.has(wallpaper.id) || imageCache.has(wallpaper.id)) return;
        prefetchQueue.push(wallpaper);
        queuedPrefetch.add(wallpaper.id);
        processPrefetchQueue();
    }

    function getCurrentMaxDownloads() {
        if (settings.adaptiveDownloads && downloadStats.currentSpeed > FAST_CONNECTION_THRESHOLD) {
            return Math.min(MAX_CONCURRENT_DOWNLOADS_BOOST, currentMaxDownloads);
        }
        if (rapidNavigationActive && settings.rapidNavigationBoost) {
            return MAX_CONCURRENT_DOWNLOADS_BOOST;
        }
        return currentMaxDownloads;
    }

    function updateNavigationDirection(newIndex, oldIndex) {
        const direction = newIndex > oldIndex ? 1 : (newIndex < oldIndex ? -1 : 0);
        const now = Date.now();

        navigationHistory.push({ direction, time: now });
        if (navigationHistory.length > 5) {
            navigationHistory.shift();
        }

        // Detect navigation direction from recent history
        const recentDirections = navigationHistory.slice(-3).map(h => h.direction);
        if (recentDirections.every(d => d === 1)) {
            navigationDirection = 1; // Moving forward
        } else if (recentDirections.every(d => d === -1)) {
            navigationDirection = -1; // Moving backward
        } else {
            navigationDirection = 0; // Mixed/unknown
        }

        // Detect rapid navigation (3+ moves within 2 seconds)
        const recentMoves = navigationHistory.filter(h => now - h.time < 2000);
        if (recentMoves.length >= 3 && settings.rapidNavigationBoost) {
            if (!rapidNavigationActive) {
                rapidNavigationActive = true;
                currentMaxDownloads = MAX_CONCURRENT_DOWNLOADS_BOOST;
            }
            clearTimeout(rapidNavigationTimeout);
            rapidNavigationTimeout = setTimeout(() => {
                rapidNavigationActive = false;
                currentMaxDownloads = MAX_CONCURRENT_DOWNLOADS;
            }, 3000);
        }

        lastNavigationTime = now;
    }

    function processPrefetchQueue() {
        // AGGRESSIVE priority: When viewing an image, drastically reduce background downloads
        const maxDownloads = getCurrentMaxDownloads();
        const reservedSlots = priorityDownloadId !== null ? Math.max(maxDownloads - 1, 5) : 0;
        const availableSlots = maxDownloads - reservedSlots;

        while (activePrefetches < availableSlots && prefetchQueue.length > 0) {
            const wallpaper = prefetchQueue.shift();
            queuedPrefetch.delete(wallpaper.id);
            inFlight.add(wallpaper.id);
            activePrefetches++;
            const downloadPromise = loadWallpaperImage(wallpaper);
            inFlightPromises.set(wallpaper.id, downloadPromise);
            downloadPromise.then((entry) => {
                if (entry) {
                    setCacheEntry(wallpaper.id, entry);
                    updateProgressIndicator();
                    if (fullscreenMode && wallpapers[currentIndex]?.id === wallpaper.id) {
                        updateFullscreenImage(true);
                    }
                }
            }).finally(() => {
                activePrefetches--;
                inFlight.delete(wallpaper.id);
                inFlightPromises.delete(wallpaper.id);
                processPrefetchQueue();
            });
        }
    }

    function removeFromPrefetchQueue(id) {
        if (!queuedPrefetch.has(id)) return;
        prefetchQueue = prefetchQueue.filter((wp) => wp.id !== id);
        queuedPrefetch.delete(id);
    }

    function estimateBytesFromImage(img) {
        if (img && img.naturalWidth && img.naturalHeight) {
            const pixels = img.naturalWidth * img.naturalHeight;
            return pixels * 3;
        }
        return settings.memoryPerImage * 1024 * 1024;
    }

    function setCacheEntry(id, entry) {
        const bytes = entry.bytes || estimateBytesFromImage(entry.image);
        imageCache.set(id, { ...entry, bytes, lastUsed: Date.now() });
    }

    function touchCacheEntry(id) {
        const entry = imageCache.get(id);
        if (entry) {
            entry.lastUsed = Date.now();
        }
    }

    function enforceCacheLimit() {
        if (imageCache.size <= settings.maxCacheSize) return;

        // LRU eviction: remove least recently used entries
        const entries = Array.from(imageCache.entries())
            .map(([id, entry]) => ({ id, lastUsed: entry.lastUsed }))
            .sort((a, b) => a.lastUsed - b.lastUsed);

        const toRemove = imageCache.size - settings.maxCacheSize;
        for (let i = 0; i < toRemove; i++) {
            imageCache.delete(entries[i].id);
        }
    }

    function evictOutsideRange(prefetchAhead, prefetchBehind) {
        const keepRange = {
            start: Math.max(0, currentIndex - (prefetchBehind * 2)),
            end: Math.min(wallpapers.length - 1, currentIndex + (prefetchAhead * 2))
        };
        const idsToKeep = new Set();
        for (let i = keepRange.start; i <= keepRange.end; i++) {
            if (wallpapers[i]) {
                idsToKeep.add(wallpapers[i].id);
            }
        }
        let evictedCount = 0;
        for (const id of imageCache.keys()) {
            if (!idsToKeep.has(id)) {
                imageCache.delete(id);
                evictedCount++;
            }
        }
        if (evictedCount > 0) {
            log(` Evicted ${evictedCount} images from cache.`);
        }
    }

    // Try to load image with fallback URLs (preloads actual image into memory)
    function resolveFullUrlFromPage(wallpaper) {
        if (wallpaper.resolvedFullUrl !== undefined) {
            return Promise.resolve(wallpaper.resolvedFullUrl);
        }
        if (!wallpaper.pageUrl) {
            wallpaper.resolvedFullUrl = null;
            return Promise.resolve(null);
        }
        return fetch(wallpaper.pageUrl, { credentials: 'same-origin' })
            .then((res) => (res.ok ? res.text() : null))
            .then((html) => {
                if (!html) {
                    wallpaper.resolvedFullUrl = null;
                    return null;
                }
                const match =
                    html.match(/id="wallpaper"[^>]*src="([^"]+)"/i) ||
                    html.match(/property="og:image" content="([^"]+)"/i);
                const url = match ? match[1] : null;
                wallpaper.resolvedFullUrl = url;
                return url;
            })
            .catch(() => {
                wallpaper.resolvedFullUrl = null;
                return null;
            });
    }

    function loadWallpaperImage(wallpaper) {
        return new Promise((resolve) => {
            const estimateBytes = (img) => {
                if (img.naturalWidth && img.naturalHeight) {
                    const pixels = img.naturalWidth * img.naturalHeight;
                    return pixels * 3;
                }
                return settings.memoryPerImage * 1024 * 1024;
            };
            const loadResolvedUrl = (url) => {
                const img = new Image();
                const startTime = Date.now();
                downloadStats.activeDownloads++;
                img.onload = function() {
                    const finalize = () => {
                        downloadStats.activeDownloads--;
                        trackDownloadComplete(startTime, img);
                        resolve({ url: url, image: img, isThumb: false, bytes: estimateBytes(img) });
                    };
                    if (typeof img.decode === 'function') {
                        img.decode().then(finalize).catch(finalize);
                    } else {
                        finalize();
                    }
                };
                img.onerror = function() {
                    downloadStats.activeDownloads--;
                    resolve(null);
                };
                img.src = url;
            };

            const tryUrl = (urlIndex) => {
                if (urlIndex >= wallpaper.fullUrls.length) {
                    resolveFullUrlFromPage(wallpaper).then((resolvedUrl) => {
                        if (resolvedUrl) {
                            loadResolvedUrl(resolvedUrl);
                        } else {
                            log(` All URLs failed for ${wallpaper.id}`);
                            resolve(null);
                        }
                    });
                    return;
                }

                const url = wallpaper.fullUrls[urlIndex];
                const img = new Image();
                const startTime = Date.now();
                downloadStats.activeDownloads++;

                img.onload = function() {
                    downloadStats.activeDownloads--;
                    trackDownloadComplete(startTime, img);
                    log(` Successfully preloaded full-res ${wallpaper.id} from ${url}`);
                    resolve({ url: url, image: img });
                };

                img.onerror = function() {
                    downloadStats.activeDownloads--;
                    log(` Failed to load ${url}, trying next...`);
                    tryUrl(urlIndex + 1);
                };

                img.src = url;
            };

            tryUrl(0);
        });
    }


    // Track download completion and calculate speed
    function trackDownloadComplete(startTime, img) {
        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000; // seconds

        // Estimate image size (rough calculation based on dimensions)
        let estimatedBytes = 0;
        if (img.naturalWidth && img.naturalHeight) {
            const pixels = img.naturalWidth * img.naturalHeight;
            // Rough estimate: JPEG compression ~3 bytes per pixel
            estimatedBytes = pixels * 3;
        } else {
            // Fallback estimate: Use configured memory per image
            estimatedBytes = settings.memoryPerImage * 1024 * 1024;
        }

        downloadStats.totalBytesDownloaded += estimatedBytes;

        // Calculate speed for this download
        const speedMBps = (estimatedBytes / (1024 * 1024)) / duration;

        // Keep last 5 samples for smoothing
        downloadStats.speedSamples.push(speedMBps);
        if (downloadStats.speedSamples.length > 5) {
            downloadStats.speedSamples.shift();
        }

        // Calculate average speed
        const avgSpeed = downloadStats.speedSamples.reduce((a, b) => a + b, 0) / downloadStats.speedSamples.length;
        downloadStats.currentSpeed = avgSpeed;
        downloadStats.lastUpdateTime = Date.now();
    }

    function ensurePulseStyles() {
        if (document.getElementById('wh-extension-pulse-style')) return;
        const style = document.createElement('style');
        style.id = 'wh-extension-pulse-style';
        style.textContent = `
            @keyframes whTechPulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.2; }
            }
        `;
        document.head.appendChild(style);
    }

    function buildIndicatorElements(container, footerText) {
        container.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                <span style="color: #fff; font-weight: bold; letter-spacing: 0.5px;">
                    <span class="wh-cur-value">0</span><span style="opacity: 0.5;">/</span><span class="wh-cur-total">0</span>
                </span>
                <span style="font-size: 14px; color: #fff;">
                    <span class="wh-dl-pulse" style="animation: whTechPulse 0.8s steps(2, end) infinite; display: none;">--</span><span class="wh-cur-state" style="color: #888;">-</span>
                </span>
            </div>
            <div style="display: flex; gap: 8px; font-size: 10px; opacity: 0.8; margin-bottom: 2px;">
                <span style="color: #ddd;">C:<span class="wh-cached">0</span></span>
                <span style="color: #ddd;">F:<span class="wh-ahead">0</span></span>
                <span style="color: #ddd;">B:<span class="wh-behind">0</span></span>
                <span style="color: #ddd;">RAM:<span class="wh-ram">0</span>MB</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 10px; padding: 2px 0; border-top: 1px solid rgba(255,255,255,0.2); border-bottom: 1px solid rgba(255,255,255,0.2);">
                <span class="wh-speed" style="color: #fff;">DL 0.0 MB/s</span>
                <span class="wh-dl-total" style="color: #888; opacity: 0.7;">DL:0.0MB</span>
            </div>
            <div style="font-size: 9px; opacity: 0.4; margin-top: 3px; color: #ccc; text-align: center; letter-spacing: 0.3px;">
                ${footerText}
            </div>
        `;
        return {
            currentValue: container.querySelector('.wh-cur-value'),
            totalValue: container.querySelector('.wh-cur-total'),
            currentState: container.querySelector('.wh-cur-state'),
            pulse: container.querySelector('.wh-dl-pulse'),
            cached: container.querySelector('.wh-cached'),
            ahead: container.querySelector('.wh-ahead'),
            behind: container.querySelector('.wh-behind'),
            ram: container.querySelector('.wh-ram'),
            speed: container.querySelector('.wh-speed'),
            dlTotal: container.querySelector('.wh-dl-total')
        };
    }

    // Show progress indicator
    function showProgressIndicator() {
        if (progressIndicator) return;

        ensurePulseStyles();
        const pos = getPositionStyles(settings.uiPosition);

        progressIndicator = document.createElement('div');
        progressIndicator.style.cssText = `
            position: fixed;
            ${pos.top ? `top: ${pos.top};` : ''}
            ${pos.bottom ? `bottom: ${pos.bottom};` : ''}
            ${pos.left ? `left: ${pos.left};` : ''}
            ${pos.right ? `right: ${pos.right};` : ''}
            background: rgba(0, 0, 0, 0.9);
            color: #fff;
            padding: 8px 22px;
            border-radius: 4px;
            z-index: 9999998;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            font-size: 11px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.1);
            line-height: 1.4;
            border: 1px solid rgba(255, 255, 255, 0.2);
            min-width: 200px;
            backdrop-filter: blur(${settings.backdropBlur}px);
        `;
        progressElements = buildIndicatorElements(progressIndicator, 'V: View | <- -> Navigate | P: Hide');
        document.body.appendChild(progressIndicator);
    }

    // Update progress indicator
    function updateProgressIndicator() {
        if (!progressIndicator) {
            showProgressIndicator();
        }
        if (!progressIndicator) return;

        const cached = imageCache.size;
        const total = wallpapers.length;

        // Calculate how many images ahead of current position are cached
        let aheadCached = 0;
        let behindCached = 0;

        // Count ahead (next images including current)
        for (let i = currentIndex; i < Math.min(currentIndex + settings.prefetchAhead + 1, wallpapers.length); i++) {
            if (wallpapers[i] && imageCache.has(wallpapers[i].id)) {
                aheadCached++;
            }
        }

        // Count behind
        for (let i = Math.max(0, currentIndex - settings.prefetchBehind); i < currentIndex; i++) {
            if (wallpapers[i] && imageCache.has(wallpapers[i].id)) {
                behindCached++;
            }
        }

        const currentCached = wallpapers[currentIndex] && imageCache.has(wallpapers[currentIndex].id) ? '*' : '-';

        // Calculate approximate memory usage using configured value
        const estimatedMemoryMB = Math.round(cached * settings.memoryPerImage);

        // Format download speed
        const speedValue = downloadStats.activeDownloads > 0
            ? `DL ${downloadStats.currentSpeed.toFixed(1)} MB/s`
            : 'DL 0.0 MB/s';

        const totalMB = (downloadStats.totalBytesDownloaded / (1024 * 1024)).toFixed(1);

        if (!progressElements) {
            progressElements = buildIndicatorElements(progressIndicator, 'V: View | <- -> Navigate | P: Hide');
        }

        progressElements.currentValue.textContent = currentIndex + 1;
        progressElements.totalValue.textContent = total;
        progressElements.currentState.textContent = currentCached;
        progressElements.currentState.style.color = currentCached === '*' ? '#fff' : '#888';
        progressElements.pulse.style.display = downloadStats.activeDownloads > 0 ? 'inline' : 'none';
        progressElements.cached.textContent = cached;
        progressElements.ahead.textContent = aheadCached;
        progressElements.behind.textContent = behindCached;
        progressElements.ram.textContent = estimatedMemoryMB;
        progressElements.speed.textContent = speedValue;
        progressElements.dlTotal.textContent = `DL:${totalMB}MB`;
    }

    function updateFullscreenControls() {
        if (!fullscreenElements) return;

        const cached = imageCache.size;
        const total = wallpapers.length;

        let aheadCached = 0;
        let behindCached = 0;

        for (let i = currentIndex; i < Math.min(currentIndex + settings.prefetchAhead + 1, wallpapers.length); i++) {
            if (wallpapers[i] && imageCache.has(wallpapers[i].id)) {
                aheadCached++;
            }
        }

        for (let i = Math.max(0, currentIndex - settings.prefetchBehind); i < currentIndex; i++) {
            if (wallpapers[i] && imageCache.has(wallpapers[i].id)) {
                behindCached++;
            }
        }

        const currentCached = wallpapers[currentIndex] && imageCache.has(wallpapers[currentIndex].id) ? '*' : '-';
        const estimatedMemoryMB = Math.round(cached * settings.memoryPerImage);
        const speedValue = downloadStats.activeDownloads > 0
            ? `DL ${downloadStats.currentSpeed.toFixed(1)} MB/s`
            : 'DL 0.0 MB/s';
        const totalMB = (downloadStats.totalBytesDownloaded / (1024 * 1024)).toFixed(1);

        fullscreenElements.currentValue.textContent = currentIndex + 1;
        fullscreenElements.totalValue.textContent = total;
        fullscreenElements.currentState.textContent = currentCached;
        fullscreenElements.currentState.style.color = currentCached === '*' ? '#fff' : '#888';
        fullscreenElements.pulse.style.display = downloadStats.activeDownloads > 0 ? 'inline' : 'none';
        fullscreenElements.cached.textContent = cached;
        fullscreenElements.ahead.textContent = aheadCached;
        fullscreenElements.behind.textContent = behindCached;
        fullscreenElements.ram.textContent = estimatedMemoryMB;
        fullscreenElements.speed.textContent = speedValue;
        fullscreenElements.dlTotal.textContent = `DL:${totalMB}MB`;

    }

    // Toggle progress indicator visibility
    function toggleProgressIndicator() {
        if (!progressIndicator) {
            showProgressIndicator();
            updateProgressIndicator();
            showNotification('Status indicator shown (Press P to toggle)', 1500);
        } else if (progressIndicator.style.display === 'none') {
            progressIndicator.style.display = 'block';
            updateProgressIndicator();
            showNotification('Status indicator shown (Press P to toggle)', 1500);
        } else {
            progressIndicator.style.display = 'none';
            showNotification('Status indicator hidden (Press P to toggle)', 1500);
        }
    }

    // Add keyboard event listeners
    function addKeyboardListeners() {
        document.addEventListener('keydown', handleKeyPress);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
    }

    function handleFullscreenChange() {
        if (!fullscreenOverlay) return;
        if (coverMode && !document.fullscreenElement) {
            coverMode = false;
            applyCoverModeStyles();
            showNotification('Cover mode disabled (Ctrl+F to toggle)', 1500);
        }
    }

    // Handle keyboard shortcuts
    function handleKeyPress(e) {
        // Ignore if user is typing in an input field
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        // Toggle progress indicator with 'P' key
        if (e.key === 'p' || e.key === 'P') {
            if (!fullscreenMode) {
                e.preventDefault();
                toggleProgressIndicator();
                return;
            }
        }

        // Toggle fullscreen with 'V' key
        if (e.key === 'v' || e.key === 'V') {
            e.preventDefault();
            if (fullscreenMode) {
                log(' V key pressed, exiting fullscreen...');
                exitFullscreen();
            } else {
                log(' V key pressed, entering fullscreen...');
                enterFullscreen();
            }
            return;
        }

        if (!fullscreenMode) {
            // Enter fullscreen with Enter key
            if (e.key === 'Enter') {
                e.preventDefault();
                enterFullscreen();
            }
            // Download current wallpaper with 'D' key
            else if (e.key === 'd' || e.key === 'D') {
                e.preventDefault();
                downloadCurrentWallpaper();
            }
            // Navigate without fullscreen
            else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                navigateNext();
            }
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                navigatePrev();
            }
        } else {
            // Fullscreen mode controls
            if (e.key === 'Escape') {
                e.preventDefault();
                exitFullscreen();
            }
            else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                navigateNext();
                updateFullscreenImage();
            }
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                navigatePrev();
                updateFullscreenImage();
            }
            else if ((e.key === 'f' || e.key === 'F') && e.ctrlKey) {
                e.preventDefault();
                toggleCoverMode();
            }
            else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                favoriteCurrentWallpaper();
            }
            else if (e.key === 'd' || e.key === 'D') {
                e.preventDefault();
                downloadCurrentWallpaper();
            }
        }
    }

    // Navigate to next wallpaper
    function navigateNext() {
        if (wallpapers.length === 0) return;
        const oldIndex = currentIndex;
        currentIndex = currentIndex + 1;

        // Don't wrap around, stop at the end
        if (currentIndex >= wallpapers.length) {
            currentIndex = wallpapers.length - 1;
            showNotification('End of wallpapers. Loading more...', 1500);
            collectWallpapers(true); // Trigger scroll to load more
            return;
        }

        updateNavigationDirection(currentIndex, oldIndex);
        highlightCurrentWallpaper(true); // Force scroll into view for arrow key navigation
        prefetchImages(); // Prefetch next images

        // Check if we're getting close to the end
        const remainingAhead = wallpapers.length - currentIndex;
        if (remainingAhead < 15) {
            log(` Approaching end (${remainingAhead} remaining), loading more wallpapers...`);
            collectWallpapers(true);
        }
    }

    // Navigate to previous wallpaper
    function navigatePrev() {
        if (wallpapers.length === 0) return;
        const oldIndex = currentIndex;
        currentIndex = Math.max(0, currentIndex - 1);
        updateNavigationDirection(currentIndex, oldIndex);
        highlightCurrentWallpaper(true); // Force scroll into view for arrow key navigation
        prefetchImages(); // Prefetch surrounding images
    }

    // Highlight current wallpaper on the page
    function highlightCurrentWallpaper(forceScroll = false) {
        const previous = wallpapers[lastHighlightedIndex];
        if (previous && previous.element) {
            previous.element.style.outline = '';
            previous.element.style.outlineOffset = '';
        }

        const current = wallpapers[currentIndex];
        if (current && current.element) {
            current.element.style.outline = '1px solid #fff';
            current.element.style.outlineOffset = '2px';
            if (forceScroll) {
                current.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }

        lastHighlightedIndex = currentIndex;
    }

    // Enter fullscreen mode
    function enterFullscreen() {
        log(' enterFullscreen called');
        if (wallpapers.length === 0) {
            log(' No wallpapers found, attempting to collect...');
            collectWallpapers();
            if (wallpapers.length === 0) {
                log(' Still no wallpapers found!');
                showNotification('No wallpapers found on this page!');
                return;
            }
        }

        // Use hovered wallpaper if available, otherwise use current index
        if (hoveredIndex >= 0 && hoveredIndex < wallpapers.length) {
            currentIndex = hoveredIndex;
            log(` Starting from hovered wallpaper #${currentIndex + 1}`);
        } else {
            log(` Starting from current index #${currentIndex + 1}`);
        }

        log(` Entering fullscreen with ${wallpapers.length} wallpapers`);
        fullscreenMode = true;

        // Hide progress indicator when entering fullscreen
        if (progressIndicator) {
            progressIndicator.style.display = 'none';
        }

        createFullscreenOverlay();
        updateFullscreenImage(true);
        prefetchImages();

        // Start live updates for fullscreen controls using configured interval
        if (fullscreenUpdateInterval) {
            clearInterval(fullscreenUpdateInterval);
        }
        fullscreenUpdateInterval = setInterval(() => {
            if (fullscreenMode) {
                updateFullscreenControls();
            }
        }, settings.updateInterval);
    }

    // Create fullscreen overlay
    function createFullscreenOverlay() {
        fullscreenOverlay = document.createElement('div');
        fullscreenOverlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0, 0, 0, 0.95);
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-direction: column;
        `;
        fullscreenOverlay.setAttribute('tabindex', '-1');

        ensurePulseStyles();

        // Blurred background image (fills empty space)
        const bgImg = document.createElement('img');
        bgImg.id = 'fullscreen-bg-img';
        bgImg.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            filter: blur(40px);
            opacity: 0.3;
            z-index: 1;
        `;

        const img = document.createElement('img');
        img.id = 'fullscreen-preview-img';
        img.style.cssText = `
            max-width: 95vw;
            max-height: 90vh;
            object-fit: contain;
            position: relative;
            z-index: 2;
        `;

        const pos = getPositionStyles(settings.uiPosition);

        const controls = document.createElement('div');
        controls.style.cssText = `
            position: absolute;
            ${pos.top ? `top: ${pos.top};` : ''}
            ${pos.bottom ? `bottom: ${pos.bottom};` : ''}
            ${pos.left ? `left: ${pos.left};` : ''}
            ${pos.right ? `right: ${pos.right};` : ''}
            color: #fff;
            font-size: 11px;
            text-align: left;
            background: rgba(0, 0, 0, 0.55);
            padding: 8px 22px;
            border-radius: 4px;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            line-height: 1.4;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            min-width: 200px;
            backdrop-filter: blur(${settings.backdropBlur}px);
            -webkit-backdrop-filter: blur(${settings.backdropBlur}px);
            z-index: 3;
        `;

        fullscreenElements = buildIndicatorElements(controls, '<- -> Navigate | F: Fav | ESC: Exit');
        controls.id = 'fullscreen-controls';

        const loader = document.createElement('div');
        loader.id = 'fullscreen-loader';
        loader.style.cssText = `
            position: absolute;
            color: white;
            font-size: 24px;
        `;
        loader.textContent = 'Loading...';

        fullscreenOverlay.appendChild(bgImg);
        fullscreenOverlay.appendChild(loader);
        fullscreenOverlay.appendChild(img);
        fullscreenOverlay.appendChild(controls);
        document.body.appendChild(fullscreenOverlay);
    }

    function applyCoverModeStyles() {
        if (!fullscreenOverlay) return;
        const img = document.getElementById('fullscreen-preview-img');
        const bgImg = document.getElementById('fullscreen-bg-img');
        if (!img || !bgImg) return;

        if (coverMode) {
            img.style.cssText = `
                position: absolute;
                top: 0;
                left: 50%;
                height: 100%;
                max-height: 100%;
                width: auto;
                max-width: 100%;
                object-fit: contain;
                transform: translateX(-50%);
                z-index: 2;
            `;
            bgImg.style.display = 'block';
        } else {
            img.style.cssText = `
                max-width: 95vw;
                max-height: 90vh;
                object-fit: contain;
                position: relative;
                z-index: 2;
            `;
            bgImg.style.display = 'block';
        }
    }

    function toggleCoverMode() {
        coverMode = !coverMode;
        applyCoverModeStyles();
        setBrowserFullscreen(coverMode);
        showNotification(coverMode ? 'Cover mode enabled (Ctrl+F to toggle)' : 'Cover mode disabled (Ctrl+F to toggle)', 1500);
    }

    function setBrowserFullscreen(enabled) {
        if (!document.fullscreenEnabled || !fullscreenOverlay) return;
        if (enabled) {
            if (!document.fullscreenElement) {
                fullscreenOverlay.requestFullscreen().catch(() => {});
            }
        } else if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    }

    function findNextCachedIndex(startIndex) {
        for (let i = startIndex + 1; i < wallpapers.length; i++) {
            const wp = wallpapers[i];
            if (wp && imageCache.has(wp.id)) {
                return i;
            }
        }
        for (let i = startIndex - 1; i >= 0; i--) {
            const wp = wallpapers[i];
            if (wp && imageCache.has(wp.id)) {
                return i;
            }
        }
        return -1;
    }

    // Update fullscreen image
    function updateFullscreenImage(forceReload = false) {
        if (!fullscreenOverlay || wallpapers.length === 0) return;

        const img = document.getElementById('fullscreen-preview-img');
        const bgImg = document.getElementById('fullscreen-bg-img');
        const loader = document.getElementById('fullscreen-loader');

        updateFullscreenControls();

        if (!img || !loader) return;
        applyCoverModeStyles();

        const currentWallpaper = wallpapers[currentIndex];
        const cachedEntry = imageCache.get(currentWallpaper.id);

        if (
            !forceReload &&
            currentIndex === lastDisplayedIndex &&
            cachedEntry &&
            loader &&
            loader.style.display === 'none'
        ) {
            touchCacheEntry(currentWallpaper.id);
            return;
        }

        if (cachedEntry) {
            log(` Loading ${currentWallpaper.id} from cache (instant!)`);
            img.src = cachedEntry.url;
            if (bgImg) bgImg.src = cachedEntry.url;
            loader.style.display = 'none';
            img.style.display = 'block';
            lastDisplayedIndex = currentIndex;
            touchCacheEntry(currentWallpaper.id);
            pendingPrimaryId = null;
            displayOverrideIndex = -1;
            stopThumbnailCheck(); // Stop checking since we have the full image
            return;
        }

        // Image not cached - set pending and show fallback
        pendingPrimaryId = currentWallpaper.id;

        // Priority 1: Show thumbnail of current image (instant!)
        if (currentWallpaper.thumbUrl) {
            img.src = currentWallpaper.thumbUrl;
            if (bgImg) bgImg.src = currentWallpaper.thumbUrl;
            loader.style.display = 'none';
            img.style.display = 'block';
            displayOverrideIndex = -2; // -2 means showing thumbnail
            startThumbnailCheck(); // Start checking for full image availability
        } else {
            // Priority 2: Find nearest cached full-res image
            const overrideIndex = findNextCachedIndex(currentIndex);
            if (overrideIndex >= 0) {
                displayOverrideIndex = overrideIndex;
                const overrideEntry = imageCache.get(wallpapers[overrideIndex].id);
                if (overrideEntry) {
                    img.src = overrideEntry.url;
                    if (bgImg) bgImg.src = overrideEntry.url;
                    loader.style.display = 'none';
                    img.style.display = 'block';
                    lastDisplayedIndex = overrideIndex;
                    touchCacheEntry(wallpapers[overrideIndex].id);
                }
            } else {
                // Priority 3: Show loader (no fallback available)
                displayOverrideIndex = -1;
                img.style.display = 'none';
                loader.style.display = 'block';
                loader.textContent = 'Loading...';
                scheduleLoaderCheck();
            }
        }

        if (priorityDownloadId !== null && priorityDownloadId !== currentWallpaper.id) {
            priorityDownloadId = currentWallpaper.id;
        }

        if (inFlight.has(currentWallpaper.id)) {
            const waitId = currentWallpaper.id;
            if (!updateWaiters.has(waitId) && inFlightPromises.has(waitId)) {
                updateWaiters.add(waitId);
                inFlightPromises.get(waitId).finally(() => {
                    updateWaiters.delete(waitId);
                    if (fullscreenMode && wallpapers[currentIndex]?.id === waitId) {
                        updateFullscreenImage(true);
                    }
                });
            }
            return;
        }

        removeFromPrefetchQueue(currentWallpaper.id);
        priorityDownloadId = currentWallpaper.id;
        inFlight.add(currentWallpaper.id);
        const downloadPromise = loadWallpaperImage(currentWallpaper);
        inFlightPromises.set(currentWallpaper.id, downloadPromise);
        downloadPromise.then((entry) => {
            if (!entry) return;
            setCacheEntry(currentWallpaper.id, entry);
            if (
                pendingPrimaryId === currentWallpaper.id &&
                wallpapers[currentIndex]?.id === currentWallpaper.id
            ) {
                img.src = entry.url;
                if (bgImg) bgImg.src = entry.url;
                loader.style.display = 'none';
                img.style.display = 'block';
                lastDisplayedIndex = currentIndex;
                updateProgressIndicator();
                displayOverrideIndex = -1;
                pendingPrimaryId = null;
            }
        }).finally(() => {
            inFlight.delete(currentWallpaper.id);
            inFlightPromises.delete(currentWallpaper.id);
            if (priorityDownloadId === currentWallpaper.id) {
                priorityDownloadId = null;
            }
            processPrefetchQueue();
        });
    }


    function scheduleLoaderCheck() {
        if (loaderCheckTimeout) return;
        loaderCheckTimeout = setTimeout(() => {
            loaderCheckTimeout = null;
            if (!fullscreenOverlay) return;
            const loader = document.getElementById('fullscreen-loader');
            if (!loader || loader.style.display === 'none') return;
            const currentWallpaper = wallpapers[currentIndex];
            if (!currentWallpaper) return;
            const entry = imageCache.get(currentWallpaper.id);
            if (!entry) return;
            const img = document.getElementById('fullscreen-preview-img');
            const bgImg = document.getElementById('fullscreen-bg-img');
            if (!img) return;
            img.src = entry.url;
            if (bgImg) bgImg.src = entry.url;
            loader.style.display = 'none';
            img.style.display = 'block';
            lastDisplayedIndex = currentIndex;
            touchCacheEntry(currentWallpaper.id);
        }, 120);
    }

    // Check if full image is ready while showing thumbnail
    function startThumbnailCheck() {
        if (thumbnailCheckInterval) return;
        thumbnailCheckInterval = setInterval(() => {
            if (!fullscreenOverlay || displayOverrideIndex !== -2) {
                stopThumbnailCheck();
                return;
            }
            const currentWallpaper = wallpapers[currentIndex];
            if (!currentWallpaper) return;
            const entry = imageCache.get(currentWallpaper.id);
            if (entry && pendingPrimaryId === currentWallpaper.id) {
                // Full image is ready! Upgrade from thumbnail immediately
                const img = document.getElementById('fullscreen-preview-img');
                const bgImg = document.getElementById('fullscreen-bg-img');
                if (img) {
                    img.src = entry.url;
                    if (bgImg) bgImg.src = entry.url;
                    lastDisplayedIndex = currentIndex;
                    displayOverrideIndex = -1;
                    pendingPrimaryId = null;
                    touchCacheEntry(currentWallpaper.id);
                    stopThumbnailCheck();
                }
            }
        }, 100); // Check every 100ms for fast upgrade
    }

    function stopThumbnailCheck() {
        if (thumbnailCheckInterval) {
            clearInterval(thumbnailCheckInterval);
            thumbnailCheckInterval = null;
        }
    }

    // Exit fullscreen mode
    function exitFullscreen() {
        fullscreenMode = false;
        coverMode = false;
        setBrowserFullscreen(false);
        if (fullscreenOverlay) {
            fullscreenOverlay.remove();
            fullscreenOverlay = null;
        }
        fullscreenElements = null;
        lastDisplayedIndex = -1;
        pendingPrimaryId = null;
        displayOverrideIndex = -1;

        // Clear all intervals and timeouts
        if (fullscreenUpdateInterval) {
            clearInterval(fullscreenUpdateInterval);
            fullscreenUpdateInterval = null;
        }
        stopThumbnailCheck();

        // Show progress indicator again when exiting fullscreen
        if (progressIndicator) {
            progressIndicator.style.display = 'block';
            updateProgressIndicator();
        }
    }

    // Favorite current wallpaper
    function favoriteCurrentWallpaper() {
        if (wallpapers.length === 0) return;

        const currentWallpaper = wallpapers[currentIndex];

        // Open the wallpaper page in a new tab and simulate favorite click
        // Or directly make API call if logged in

        // Method 1: Try to find and click the favorite button on current page
        const favoriteBtn = currentWallpaper.element?.querySelector('.btn-fav, .fav-btn, button[data-action="favorite"]');

        if (favoriteBtn) {
            favoriteBtn.click();
            showNotification('Added to favorites!');
        } else {
            // Method 2: Open wallpaper page to favorite
            window.open(currentWallpaper.pageUrl, '_blank');
            showNotification('Opening wallpaper page...');
        }
    }

    function getDownloadUrl(currentWallpaper) {
        const cachedEntry = imageCache.get(currentWallpaper.id);
        if (cachedEntry && cachedEntry.url) {
            return cachedEntry.url;
        }
        if (currentWallpaper.fullUrls && currentWallpaper.fullUrls.length > 0) {
            return currentWallpaper.fullUrls[0];
        }
        return currentWallpaper.thumbUrl;
    }

    function downloadCurrentWallpaper() {
        if (wallpapers.length === 0) return;
        const currentWallpaper = wallpapers[currentIndex];
        if (!currentWallpaper) return;

        const url = getDownloadUrl(currentWallpaper);
        const extMatch = url.match(/\.(jpg|jpeg|png|webp)(\?|$)/i);
        const extension = extMatch ? extMatch[1] : 'jpg';
        const filename = `wallhaven-${currentWallpaper.id}.${extension}`;

        chrome.runtime.sendMessage(
            { type: 'download-wallpaper', url, filename },
            (response) => {
                if (chrome.runtime.lastError || !response || !response.ok) {
                    showNotification('Download failed. Check permissions.', 2000);
                    return;
                }
                showNotification(`Downloading ${filename}`, 1500);
            }
        );
    }

    // Show notification
    function showNotification(message, duration = null) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.9);
            color: #fff;
            padding: 10px 18px;
            border-radius: 4px;
            z-index: 9999999;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            font-size: 12px;
            letter-spacing: 0.2px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            backdrop-filter: blur(${settings.backdropBlur}px);
            transition: opacity 0.25s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        const displayDuration = duration || settings.notificationDuration;

        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, displayDuration);
    }

    // Re-collect wallpapers when page content changes (for infinite scroll)
    const pendingNodes = [];
    const debouncedCollectWallpapers = debounce((nodes) => {
        collectWallpapers(false, nodes);
    }, 300);
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
                pendingNodes.push(node);
            });
        });
        if (pendingNodes.length > 0) {
            const nodes = pendingNodes.splice(0, pendingNodes.length);
            debouncedCollectWallpapers(nodes);
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Cleanup when tab is closed or navigated away
    function cleanup() {
        // Clear all cached images to free memory
        imageCache.clear();
        inFlight.clear();
        inFlightPromises.clear();
        updateWaiters.clear();
        queuedPrefetch.clear();
        prefetchQueue = [];

        // Clear all intervals and timeouts
        if (fullscreenUpdateInterval) {
            clearInterval(fullscreenUpdateInterval);
        }
        if (thumbnailCheckInterval) {
            clearInterval(thumbnailCheckInterval);
        }
        if (loaderCheckTimeout) {
            clearTimeout(loaderCheckTimeout);
        }
        if (rapidNavigationTimeout) {
            clearTimeout(rapidNavigationTimeout);
        }

        // Disconnect observer
        observer.disconnect();

        log(' Cleanup complete - all cached images cleared');
    }

    // Attach cleanup to page unload events
    window.addEventListener('beforeunload', cleanup);
    window.addEventListener('pagehide', cleanup);

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
