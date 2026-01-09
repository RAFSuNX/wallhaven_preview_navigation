// ==UserScript==
// @name         Wallhaven Fullscreen Preview
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Fullscreen wallpaper preview with arrow key navigation and favorite hotkey for all Wallhaven pages
// @author       You
// @match        https://wallhaven.cc/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    let currentIndex = 0;
    let wallpapers = [];
    let fullscreenMode = false;
    let fullscreenOverlay = null;
    let imageCache = {};
    let progressIndicator = null;
    let prefetchInProgress = false;
    let hoveredIndex = -1;

    // Initialize the script
    function init() {
        console.log('[Wallhaven Fullscreen] Initializing...');
        collectWallpapers();
        addKeyboardListeners();
        highlightCurrentWallpaper();
        showInitNotification();
    }

    // Show initialization notification
    function showInitNotification() {
        if (wallpapers.length > 0) {
            showNotification(`Found ${wallpapers.length} wallpapers. Hover any wallpaper + press V!`, 3000);
        } else {
            showNotification('Wallhaven Fullscreen loaded. Waiting for wallpapers...', 2000);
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
                console.log(`[Wallhaven Fullscreen] Found ${figures.length} elements with selector: ${selector}`);
                break;
            }
        }

        if (figures.length === 0) {
            console.log('[Wallhaven Fullscreen] No wallpaper elements found, trying alternative method...');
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

        console.log(`[Wallhaven Fullscreen] Collected ${wallpapers.length} total wallpapers (${newWallpapers.length} new)`);

        // Add hover listeners to all wallpapers
        attachHoverListeners();

        // Show progress indicator if we have wallpapers
        if (wallpapers.length > 0 && !progressIndicator) {
            showProgressIndicator();
        }

        // Don't prefetch on page load - wait for user to hover/select
        // Prefetching will start when user hovers or enters fullscreen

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
        console.log('[Wallhaven Fullscreen] Triggering infinite scroll...');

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
        const prefetchAhead = 5;  // Only cache 5 images ahead
        const prefetchBehind = 5; // Only cache 5 images behind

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

        console.log(`[Wallhaven Fullscreen] Prefetching ${newFetches} new images around index ${currentIndex + 1}, cache size: ${Object.keys(imageCache).length}/${wallpapers.length}`);

        // Check if we need to load more wallpapers from the page (when getting close to the end)
        const remainingWallpapers = wallpapers.length - currentIndex;
        if (remainingWallpapers < 10) {
            console.log(`[Wallhaven Fullscreen] Running low on wallpapers (${remainingWallpapers} remaining), collecting more...`);
            setTimeout(() => {
                const beforeCount = wallpapers.length;
                collectWallpapers(true);
                const afterCount = wallpapers.length;
                if (afterCount > beforeCount) {
                    console.log(`[Wallhaven Fullscreen] Found ${afterCount - beforeCount} new wallpapers!`);
                }
            }, 100);
        }

        prefetchInProgress = false;
    }

    // Try to load image with fallback URLs
    function tryLoadImage(wallpaper, urlIndex = 0) {
        if (urlIndex >= wallpaper.fullUrls.length) {
            console.log(`[Wallhaven Fullscreen] All URLs failed for ${wallpaper.id}, using thumb`);
            imageCache[wallpaper.id] = wallpaper.thumbUrl;
            updateProgressIndicator();
            return;
        }

        const url = wallpaper.fullUrls[urlIndex];
        const img = new Image();

        img.onload = function() {
            console.log(`[Wallhaven Fullscreen] Successfully loaded ${wallpaper.id} from ${url}`);
            imageCache[wallpaper.id] = url;
            updateProgressIndicator();
        };

        img.onerror = function() {
            console.log(`[Wallhaven Fullscreen] Failed to load ${url}, trying next...`);
            tryLoadImage(wallpaper, urlIndex + 1);
        };

        img.src = url;
    }

    // Show progress indicator
    function showProgressIndicator() {
        if (progressIndicator) return;

        progressIndicator = document.createElement('div');
        progressIndicator.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 10px 20px;
            border-radius: 5px;
            z-index: 9999998;
            font-family: Arial, sans-serif;
            font-size: 14px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        `;
        progressIndicator.textContent = 'Prefetching images: 0%';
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
        const percentage = total > 0 ? Math.round((cached / total) * 100) : 0;

        // Calculate how many images ahead of current position are cached (next 5)
        const aheadCached = [];
        for (let i = currentIndex; i < Math.min(currentIndex + 6, wallpapers.length); i++) {
            if (wallpapers[i] && imageCache[wallpapers[i].id]) {
                aheadCached.push(i);
            }
        }

        const aheadTotal = Math.min(6, wallpapers.length - currentIndex);
        progressIndicator.textContent = `Pos: ${currentIndex + 1}/${total} | Cached: ${cached} | Next: ${aheadCached.length}/${aheadTotal}`;

        // Don't auto-hide anymore since we're continuously loading
        // Only hide if user manually requests it or explicitly clicks
    }

    // Toggle progress indicator visibility
    function toggleProgressIndicator() {
        if (!progressIndicator) {
            showProgressIndicator();
            updateProgressIndicator();
            showNotification('Progress indicator shown (Press P to toggle)', 1500);
        } else {
            progressIndicator.remove();
            progressIndicator = null;
            showNotification('Progress indicator hidden (Press P to toggle)', 1500);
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
                console.log('[Wallhaven Fullscreen] V key pressed, entering fullscreen...');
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
            console.log(`[Wallhaven Fullscreen] Approaching end (${remainingAhead} remaining), loading more wallpapers...`);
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
                    wp.element.style.outline = '3px solid #4CAF50';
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
        console.log('[Wallhaven Fullscreen] enterFullscreen called');
        if (wallpapers.length === 0) {
            console.log('[Wallhaven Fullscreen] No wallpapers found, attempting to collect...');
            collectWallpapers();
            if (wallpapers.length === 0) {
                console.log('[Wallhaven Fullscreen] Still no wallpapers found!');
                showNotification('No wallpapers found on this page!');
                return;
            }
        }

        // Use hovered wallpaper if available, otherwise use current index
        if (hoveredIndex >= 0 && hoveredIndex < wallpapers.length) {
            currentIndex = hoveredIndex;
            console.log(`[Wallhaven Fullscreen] Starting from hovered wallpaper #${currentIndex + 1}`);
        } else {
            console.log(`[Wallhaven Fullscreen] Starting from current index #${currentIndex + 1}`);
        }

        console.log(`[Wallhaven Fullscreen] Entering fullscreen with ${wallpapers.length} wallpapers`);
        fullscreenMode = true;
        createFullscreenOverlay();
        updateFullscreenImage();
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

        const img = document.createElement('img');
        img.id = 'fullscreen-preview-img';
        img.style.cssText = `
            max-width: 95vw;
            max-height: 90vh;
            object-fit: contain;
        `;

        const controls = document.createElement('div');
        controls.style.cssText = `
            position: absolute;
            bottom: 20px;
            left: 20px;
            color: white;
            font-size: 13px;
            text-align: left;
            background: rgba(0, 0, 0, 0.75);
            padding: 10px 15px;
            border-radius: 4px;
            font-family: Arial, sans-serif;
            line-height: 1.4;
        `;
        const cached = Object.keys(imageCache).length;
        const total = wallpapers.length;
        controls.innerHTML = `
            <div style="margin-bottom: 5px;">
                <strong>${currentIndex + 1}/${wallpapers.length}</strong> | Cached: ${cached}/${total}
            </div>
            <div style="font-size: 11px; opacity: 0.85;">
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

        fullscreenOverlay.appendChild(loader);
        fullscreenOverlay.appendChild(img);
        fullscreenOverlay.appendChild(controls);
        document.body.appendChild(fullscreenOverlay);
    }

    // Update fullscreen image
    function updateFullscreenImage() {
        if (!fullscreenOverlay || wallpapers.length === 0) return;

        const img = document.getElementById('fullscreen-preview-img');
        const loader = document.getElementById('fullscreen-loader');
        const controls = document.getElementById('fullscreen-controls');

        if (img && loader) {
            const currentWallpaper = wallpapers[currentIndex];

            // Check if image is already cached
            if (imageCache[currentWallpaper.id]) {
                console.log(`[Wallhaven Fullscreen] Loading ${currentWallpaper.id} from cache`);
                img.src = imageCache[currentWallpaper.id];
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
                        console.log(`[Wallhaven Fullscreen] All URLs failed, using thumb`);
                        img.src = currentWallpaper.thumbUrl;
                        imageCache[currentWallpaper.id] = currentWallpaper.thumbUrl;
                        return;
                    }

                    const url = currentWallpaper.fullUrls[urlIndex];
                    console.log(`[Wallhaven Fullscreen] Trying ${url}`);

                    img.onload = function() {
                        console.log(`[Wallhaven Fullscreen] Successfully loaded ${url}`);
                        loader.style.display = 'none';
                        img.style.display = 'block';
                        imageCache[currentWallpaper.id] = url;
                    };

                    img.onerror = function() {
                        console.log(`[Wallhaven Fullscreen] Failed to load ${url}`);
                        urlIndex++;
                        tryNextUrl();
                    };

                    img.src = url;
                };

                tryNextUrl();
            }
        }

        if (controls) {
            const cached = Object.keys(imageCache).length;
            const total = wallpapers.length;
            controls.innerHTML = `
                <div style="margin-bottom: 5px;">
                    <strong>${currentIndex + 1}/${wallpapers.length}</strong> | Cached: ${cached}/${total}
                </div>
                <div style="font-size: 11px; opacity: 0.85;">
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
    function showNotification(message, duration = 2000) {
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

        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, duration);
    }

    // Re-collect wallpapers when page content changes (for infinite scroll)
    const observer = new MutationObserver(() => {
        collectWallpapers();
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
