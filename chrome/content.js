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
        prefetchAhead: 8,
        prefetchBehind: 2,
        updateInterval: 500,
        uiPosition: 'bottom-left',
        autoShowIndicator: true,
        backdropBlur: 10,
        notificationDuration: 2000,
        memoryPerImage: 3.5
    };

    // Load settings from chrome.storage asynchronously (non-blocking)
    function loadSettings() {
        chrome.storage.sync.get({
            prefetchAhead: 8,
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

    let currentIndex = 0;
    let wallpapers = [];
    let fullscreenMode = false;
    let fullscreenOverlay = null;
    let imageCache = {};
    let progressIndicator = null;
    let prefetchInProgress = false;
    let hoveredIndex = -1;
    let fullscreenUpdateInterval = null;

    // Live stats tracking
    let downloadStats = {
        activeDownloads: 0,
        totalBytesDownloaded: 0,
        currentSpeed: 0,
        speedSamples: [],
        lastUpdateTime: Date.now()
    };

    // Initialize the script
    function init() {
        log('Initializing...');
        collectWallpapers();
        addKeyboardListeners();
        highlightCurrentWallpaper();
        showInitNotification();
        startLiveUpdates();
    }

    // Start live updates for status indicator (lightweight)
    function startLiveUpdates() {
        // Update using configured interval
        setInterval(() => {
            if (progressIndicator && progressIndicator.style.display !== 'none') {
                // Only update if there are active downloads or speed changed
                if (downloadStats.activeDownloads > 0 || downloadStats.speedSamples.length > 0) {
                    updateProgressIndicator();
                }

                // Decay speed to 0 if no recent downloads
                if (downloadStats.activeDownloads === 0 && downloadStats.speedSamples.length > 0) {
                    const timeSinceLastUpdate = Date.now() - downloadStats.lastUpdateTime;
                    if (timeSinceLastUpdate > 2000) {
                        // Fade out speed after 2 seconds of inactivity
                        downloadStats.currentSpeed *= 0.7;
                        if (downloadStats.currentSpeed < 0.1) {
                            downloadStats.speedSamples = [];
                            downloadStats.currentSpeed = 0;
                        }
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
    function collectWallpapers(triggerScroll = false) {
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
        for (const selector of selectors) {
            figures = document.querySelectorAll(selector);
            if (figures.length > 0) {
                log(` Found ${figures.length} elements with selector: ${selector}`);
                break;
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

                        const wp = {
                            id: wallpaperId,
                            thumbUrl: thumbUrl,
                            fullUrls: generatePossibleUrls(wallpaperId, thumbUrl),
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

                        const wp = {
                            id: wallpaperId,
                            thumbUrl: thumbUrl,
                            fullUrls: generatePossibleUrls(wallpaperId, thumbUrl),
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
        wallpapers = wallpapers.concat(newWallpapers);

        log(` Collected ${wallpapers.length} total wallpapers (${newWallpapers.length} new)`);

        // Add hover listeners to all wallpapers
        attachHoverListeners();

        // Show progress indicator if we have wallpapers and autoShowIndicator is true
        if (wallpapers.length > 0 && !progressIndicator && settings.autoShowIndicator) {
            showProgressIndicator();
        }

        // INSTANT PREFETCH: Aggressively prefetch first 5 wallpapers on page load
        // This ensures immediate "breakless browsing" - images ready before hover
        if (newWallpapers.length > 0 && Object.keys(imageCache).length === 0) {
            const instantPrefetchCount = Math.min(5, wallpapers.length);
            log(` INSTANT PREFETCH: Loading first ${instantPrefetchCount} wallpapers...`);
            for (let i = 0; i < instantPrefetchCount; i++) {
                const wp = wallpapers[i];
                if (wp && !imageCache[wp.id]) {
                    tryLoadImage(wp);
                }
            }
        }

        // If we need more wallpapers, trigger scroll to load more
        if (triggerScroll && newWallpapers.length === 0) {
            triggerInfiniteScroll();
        }
    }

    // Attach hover listeners to wallpaper elements
    function attachHoverListeners() {
        wallpapers.forEach((wp, index) => {
            if (wp.element) {
                // Remove existing listeners to avoid duplicates
                wp.element.removeEventListener('mouseenter', wp.hoverHandler);
                wp.element.removeEventListener('mouseleave', wp.leaveHandler);

                // Create and store hover handlers
                wp.hoverHandler = function() {
                    hoveredIndex = index;
                    if (!fullscreenMode) {
                        currentIndex = index;
                        highlightCurrentWallpaper();
                        // Add visual feedback
                        wp.element.style.transform = 'scale(1.02)';
                        wp.element.style.transition = 'transform 0.2s ease';
                        // Start prefetching from this position
                        prefetchImages();
                    }
                };

                wp.leaveHandler = function() {
                    if (hoveredIndex === index) {
                        hoveredIndex = -1;
                    }
                    // Remove visual feedback
                    wp.element.style.transform = '';
                };

                wp.element.addEventListener('mouseenter', wp.hoverHandler);
                wp.element.addEventListener('mouseleave', wp.leaveHandler);
            }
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
    function generatePossibleUrls(wallpaperId, thumbUrl) {
        const prefix = wallpaperId.substring(0, 2);

        // Try to detect file extension from thumb URL
        let extensions = ['jpg', 'png'];
        if (thumbUrl && thumbUrl.includes('.png')) {
            extensions = ['png', 'jpg'];
        }

        const urls = [];
        extensions.forEach(ext => {
            urls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${wallpaperId}.${ext}`);
        });

        return urls;
    }

    // Prefetch images based on user position
    function prefetchImages() {
        if (prefetchInProgress) return;
        prefetchInProgress = true;

        const indices = [];
        const prefetchAhead = settings.prefetchAhead;
        const prefetchBehind = settings.prefetchBehind;

        // Current image (highest priority)
        indices.push(currentIndex);

        // Next images (prefetch ahead) - priority order
        for (let i = 1; i <= prefetchAhead; i++) {
            if (currentIndex + i < wallpapers.length) {
                indices.push(currentIndex + i);
            }
        }

        // Previous images (in case user goes back)
        for (let i = 1; i <= prefetchBehind; i++) {
            if (currentIndex - i >= 0) {
                indices.push(currentIndex - i);
            }
        }

        let newFetches = 0;
        indices.forEach(idx => {
            const wp = wallpapers[idx];
            if (wp && !imageCache[wp.id]) {
                tryLoadImage(wp);
                newFetches++;
            }
        });

        log(` Prefetching ${newFetches} new images around index ${currentIndex + 1}, cache size: ${Object.keys(imageCache).length}/${wallpapers.length}`);

        // Evict images from cache that are outside the prefetch window to save memory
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
        for (const id in imageCache) {
            if (!idsToKeep.has(id)) {
                delete imageCache[id];
                evictedCount++;
            }
        }
        if (evictedCount > 0) {
            log(` Evicted ${evictedCount} images from cache.`);
        }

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

    // Try to load image with fallback URLs (preloads actual image into memory)
    function tryLoadImage(wallpaper, urlIndex = 0) {
        if (urlIndex >= wallpaper.fullUrls.length) {
            log(` All URLs failed for ${wallpaper.id}, using thumb`);
            // Preload thumbnail as fallback
            const thumbImg = new Image();
            const startTime = Date.now();
            downloadStats.activeDownloads++;

            thumbImg.onload = function() {
                downloadStats.activeDownloads--;
                trackDownloadComplete(startTime, thumbImg);
                imageCache[wallpaper.id] = { url: wallpaper.thumbUrl, image: thumbImg };
                updateProgressIndicator();
            };
            thumbImg.onerror = function() {
                downloadStats.activeDownloads--;
            };
            thumbImg.src = wallpaper.thumbUrl;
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
            // Store both URL and the actual Image object in memory
            imageCache[wallpaper.id] = { url: url, image: img };
            updateProgressIndicator();
        };

        img.onerror = function() {
            downloadStats.activeDownloads--;
            log(` Failed to load ${url}, trying next...`);
            tryLoadImage(wallpaper, urlIndex + 1);
        };

        // Actually download and cache the full-resolution image
        img.src = url;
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

    // Show progress indicator
    function showProgressIndicator() {
        if (progressIndicator) return;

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
        progressIndicator.innerHTML = '<div style="opacity: 0.7; color: #fff;">INIT...</div>';
        document.body.appendChild(progressIndicator);
    }

    // Update progress indicator
    function updateProgressIndicator() {
        if (!progressIndicator) {
            showProgressIndicator();
        }
        if (!progressIndicator) return;

        const cached = Object.keys(imageCache).length;
        const total = wallpapers.length;

        // Calculate how many images ahead of current position are cached
        let aheadCached = 0;
        let behindCached = 0;

        // Count ahead (next images including current)
        for (let i = currentIndex; i < Math.min(currentIndex + settings.prefetchAhead + 1, wallpapers.length); i++) {
            if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                aheadCached++;
            }
        }

        // Count behind
        for (let i = Math.max(0, currentIndex - settings.prefetchBehind); i < currentIndex; i++) {
            if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                behindCached++;
            }
        }

        const currentCached = wallpapers[currentIndex] && imageCache[wallpapers[currentIndex].id] ? '✓' : '○';

        // Calculate approximate memory usage using configured value
        const estimatedMemoryMB = Math.round(cached * settings.memoryPerImage);

        // Format download speed
        const speedDisplay = downloadStats.activeDownloads > 0
            ? `<span style="font-weight: bold;">↓${downloadStats.currentSpeed.toFixed(1)}</span>`
            : `<span style="opacity: 0.3;">0.0</span>`;

        // Format total downloaded
        const totalMB = (downloadStats.totalBytesDownloaded / (1024 * 1024)).toFixed(1);

        // Show active downloads indicator (green pulse when active)
        const downloadingIndicator = downloadStats.activeDownloads > 0
            ? `<span style="color: #00ff88; animation: techPulse 1s infinite;">▸</span>`
            : '';

        progressIndicator.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                <span style="color: #fff; font-weight: bold; letter-spacing: 0.5px;">${currentIndex + 1}<span style="opacity: 0.5;">/${total}</span></span>
                <span style="font-size: 14px; color: ${currentCached === '✓' ? '#fff' : '#888'};">${currentCached}</span>
                ${downloadingIndicator}
            </div>
            <div style="display: flex; gap: 8px; font-size: 10px; opacity: 0.8; margin-bottom: 2px;">
                <span style="color: #ddd;">C:${cached}</span>
                <span style="color: #ddd;">↑${aheadCached}</span>
                <span style="color: #ddd;">↓${behindCached}</span>
                <span style="color: #ddd;">RAM:${estimatedMemoryMB}MB</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 10px; padding: 2px 0; border-top: 1px solid rgba(255,255,255,0.2); border-bottom: 1px solid rgba(255,255,255,0.2);">
                <span style="color: #fff;">${speedDisplay} MB/s</span>
                <span style="color: #888; opacity: 0.7;">DL:${totalMB}MB</span>
            </div>
            <div style="font-size: 9px; opacity: 0.4; margin-top: 3px; color: #ccc; text-align: center; letter-spacing: 0.3px;">
                V: View | ← → Navigate | P: Hide
            </div>
            <style>
                @keyframes techPulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.2); }
                }
            </style>
        `;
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

        if (!fullscreenMode) {
            // Enter fullscreen with 'V' key or Enter
            if (e.key === 'v' || e.key === 'V' || e.key === 'Enter') {
                log(' V key pressed, entering fullscreen...');
                e.preventDefault();
                enterFullscreen();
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
            else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                favoriteCurrentWallpaper();
            }
        }
    }

    // Navigate to next wallpaper
    function navigateNext() {
        if (wallpapers.length === 0) return;
        currentIndex = currentIndex + 1;

        // Don't wrap around, stop at the end
        if (currentIndex >= wallpapers.length) {
            currentIndex = wallpapers.length - 1;
            showNotification('End of wallpapers. Loading more...', 1500);
            collectWallpapers(true); // Trigger scroll to load more
            return;
        }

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
        currentIndex = Math.max(0, currentIndex - 1);
        highlightCurrentWallpaper(true); // Force scroll into view for arrow key navigation
        prefetchImages(); // Prefetch surrounding images
    }

    // Highlight current wallpaper on the page
    function highlightCurrentWallpaper(forceScroll = false) {
        wallpapers.forEach((wp, index) => {
            if (wp.element) {
                if (index === currentIndex) {
                    wp.element.style.outline = '1px solid #fff';
                    wp.element.style.outlineOffset = '2px';

                    // Only scroll into view when using arrow keys, not on hover
                    if (forceScroll) {
                        wp.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                } else {
                    wp.element.style.outline = '';
                    wp.element.style.outlineOffset = '';
                }
            }
        });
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
        updateFullscreenImage();

        // Start live updates for fullscreen controls using configured interval
        if (fullscreenUpdateInterval) {
            clearInterval(fullscreenUpdateInterval);
        }
        fullscreenUpdateInterval = setInterval(() => {
            if (fullscreenMode) {
                updateFullscreenImage(); // This will update the controls with live stats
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
            background: rgba(0, 0, 0, 0.9);
            padding: 8px 22px;
            border-radius: 4px;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            line-height: 1.4;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            min-width: 200px;
            backdrop-filter: blur(${settings.backdropBlur}px);
        `;

        const cached = Object.keys(imageCache).length;
        const total = wallpapers.length;

        // Calculate ahead and behind cached
        let aheadCached = 0;
        let behindCached = 0;

        // Count ahead (next images including current)
        for (let i = currentIndex; i < Math.min(currentIndex + settings.prefetchAhead + 1, wallpapers.length); i++) {
            if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                aheadCached++;
            }
        }

        // Count behind
        for (let i = Math.max(0, currentIndex - settings.prefetchBehind); i < currentIndex; i++) {
            if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                behindCached++;
            }
        }

        const currentCached = wallpapers[currentIndex] && imageCache[wallpapers[currentIndex].id] ? '✓' : '○';

        // Calculate approximate memory usage using configured value
        const estimatedMemoryMB = Math.round(cached * settings.memoryPerImage);

        // Format download speed
        const speedDisplay = downloadStats.activeDownloads > 0
            ? `<span style="font-weight: bold;">↓${downloadStats.currentSpeed.toFixed(1)}</span>`
            : `<span style="opacity: 0.3;">0.0</span>`;

        // Format total downloaded
        const totalMB = (downloadStats.totalBytesDownloaded / (1024 * 1024)).toFixed(1);

        // Show active downloads indicator (green pulse when active)
        const downloadingIndicator = downloadStats.activeDownloads > 0
            ? `<span style="color: #00ff88; animation: techPulse 1s infinite;">▸</span>`
            : '';

        controls.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                <span style="color: #fff; font-weight: bold; letter-spacing: 0.5px;">${currentIndex + 1}<span style="opacity: 0.5;">/${wallpapers.length}</span></span>
                <span style="font-size: 14px; color: ${currentCached === '✓' ? '#fff' : '#888'};">${currentCached}</span>
                ${downloadingIndicator}
            </div>
            <div style="display: flex; gap: 8px; font-size: 10px; opacity: 0.8; margin-bottom: 2px;">
                <span style="color: #ddd;">C:${cached}</span>
                <span style="color: #ddd;">↑${aheadCached}</span>
                <span style="color: #ddd;">↓${behindCached}</span>
                <span style="color: #ddd;">RAM:${estimatedMemoryMB}MB</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 10px; padding: 2px 0; border-top: 1px solid rgba(255,255,255,0.2); border-bottom: 1px solid rgba(255,255,255,0.2);">
                <span style="color: #fff;">${speedDisplay} MB/s</span>
                <span style="color: #888; opacity: 0.7;">DL:${totalMB}MB</span>
            </div>
            <div style="font-size: 9px; opacity: 0.4; margin-top: 3px; color: #ccc; text-align: center; letter-spacing: 0.3px;">
                ← → Navigate | F: Fav | ESC: Exit
            </div>
        `;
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

    // Update fullscreen image
    function updateFullscreenImage() {
        if (!fullscreenOverlay || wallpapers.length === 0) return;

        const img = document.getElementById('fullscreen-preview-img');
        const bgImg = document.getElementById('fullscreen-bg-img');
        const loader = document.getElementById('fullscreen-loader');
        const controls = document.getElementById('fullscreen-controls');

        if (img && loader) {
            const currentWallpaper = wallpapers[currentIndex];

            // Check if image is already cached
            if (imageCache[currentWallpaper.id]) {
                log(` Loading ${currentWallpaper.id} from cache (instant!)`);
                // Use the preloaded image - instant display!
                img.src = imageCache[currentWallpaper.id].url;
                if (bgImg) bgImg.src = imageCache[currentWallpaper.id].url;
                loader.style.display = 'none';
                img.style.display = 'block';
            } else {
                // Not cached yet, show loader and try to load
                img.style.display = 'none';
                loader.style.display = 'block';
                loader.textContent = 'Loading...';

                let urlIndex = 0;
                const tryNextUrl = () => {
                    if (urlIndex >= currentWallpaper.fullUrls.length) {
                        // All URLs failed, use thumb
                        log(` All URLs failed, using thumb`);
                        const thumbImg = new Image();
                        thumbImg.onload = function() {
                            loader.style.display = 'none';
                            img.src = currentWallpaper.thumbUrl;
                            if (bgImg) bgImg.src = currentWallpaper.thumbUrl;
                            img.style.display = 'block';
                            imageCache[currentWallpaper.id] = { url: currentWallpaper.thumbUrl, image: thumbImg };
                            updateProgressIndicator();
                        };
                        thumbImg.src = currentWallpaper.thumbUrl;
                        return;
                    }

                    const url = currentWallpaper.fullUrls[urlIndex];
                    log(` Trying ${url}`);

                    const preloadImg = new Image();

                    preloadImg.onload = function() {
                        log(` Successfully loaded ${url}`);
                        loader.style.display = 'none';
                        img.src = url;
                        if (bgImg) bgImg.src = url;
                        img.style.display = 'block';
                        // Cache the loaded image for future instant access
                        imageCache[currentWallpaper.id] = { url: url, image: preloadImg };
                        updateProgressIndicator();
                    };

                    preloadImg.onerror = function() {
                        log(` Failed to load ${url}`);
                        urlIndex++;
                        tryNextUrl();
                    };

                    preloadImg.src = url;
                };

                tryNextUrl();
            }
        }

        if (controls) {
            const cached = Object.keys(imageCache).length;
            const total = wallpapers.length;

            // Calculate ahead and behind cached
            let aheadCached = 0;
            let behindCached = 0;

            // Count ahead (next images including current)
            for (let i = currentIndex; i < Math.min(currentIndex + settings.prefetchAhead + 1, wallpapers.length); i++) {
                if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                    aheadCached++;
                }
            }

            // Count behind
            for (let i = Math.max(0, currentIndex - settings.prefetchBehind); i < currentIndex; i++) {
                if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                    behindCached++;
                }
            }

            const currentCached = wallpapers[currentIndex] && imageCache[wallpapers[currentIndex].id] ? '✓' : '○';

            // Calculate approximate memory usage
            const estimatedMemoryMB = Math.round(cached * settings.memoryPerImage);

            // Format download speed
            const speedDisplay = downloadStats.activeDownloads > 0
                ? `<span style="font-weight: bold;">↓${downloadStats.currentSpeed.toFixed(1)}</span>`
                : `<span style="opacity: 0.3;">0.0</span>`;

            // Format total downloaded
            const totalMB = (downloadStats.totalBytesDownloaded / (1024 * 1024)).toFixed(1);

            // Show active downloads indicator (green pulse when active)
            const downloadingIndicator = downloadStats.activeDownloads > 0
                ? `<span style="color: #00ff88; animation: techPulse 1s infinite;">▸</span>`
                : '';

            controls.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                    <span style="color: #fff; font-weight: bold; letter-spacing: 0.5px;">${currentIndex + 1}<span style="opacity: 0.5;">/${wallpapers.length}</span></span>
                    <span style="font-size: 14px; color: ${currentCached === '✓' ? '#fff' : '#888'};">${currentCached}</span>
                    ${downloadingIndicator}
                </div>
                <div style="display: flex; gap: 8px; font-size: 10px; opacity: 0.8; margin-bottom: 2px;">
                    <span style="color: #ddd;">C:${cached}</span>
                    <span style="color: #ddd;">↑${aheadCached}</span>
                    <span style="color: #ddd;">↓${behindCached}</span>
                    <span style="color: #ddd;">RAM:${estimatedMemoryMB}MB</span>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 10px; padding: 2px 0; border-top: 1px solid rgba(255,255,255,0.2); border-bottom: 1px solid rgba(255,255,255,0.2);">
                    <span style="color: #fff;">${speedDisplay} MB/s</span>
                    <span style="color: #888; opacity: 0.7;">DL:${totalMB}MB</span>
                </div>
                <div style="font-size: 9px; opacity: 0.4; margin-top: 3px; color: #ccc; text-align: center; letter-spacing: 0.3px;">
                    ← → Navigate | F: Fav | ESC: Exit
                </div>
            `;
        }
    }

    // Exit fullscreen mode
    function exitFullscreen() {
        fullscreenMode = false;
        if (fullscreenOverlay) {
            fullscreenOverlay.remove();
            fullscreenOverlay = null;
        }

        // Clear fullscreen update interval
        if (fullscreenUpdateInterval) {
            clearInterval(fullscreenUpdateInterval);
            fullscreenUpdateInterval = null;
        }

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

    // Show notification
    function showNotification(message, duration = null) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 15px 25px;
            border-radius: 5px;
            z-index: 9999999;
            font-family: Arial, sans-serif;
            font-size: 16px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
            transition: opacity 0.3s;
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
    const debouncedCollectWallpapers = debounce(collectWallpapers, 300);
    const observer = new MutationObserver(() => {
        debouncedCollectWallpapers();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
