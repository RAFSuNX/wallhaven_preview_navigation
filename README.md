# Exp Walls
### Explorer Walls - Explore wallpapers, everywhere

A unified wallpaper browsing experience across desktop and mobile, powered by intelligent prefetching technology for breakless browsing.

---

## What is Exp Walls?

**Exp Walls** is a multi-platform project that brings high-performance wallpaper browsing to your devices:

- **Browser Extension** (Chrome/Edge) - Keyboard-driven desktop experience for Wallhaven
- **Mobile App** (iOS/Android) - Gesture-driven mobile app with multi-source support (Coming Soon)

Both platforms share the same core innovation: **smart prefetching** that makes images load instantly as you browse.

---

## Quick Start

### Browser Extension (Available Now)

Transform Wallhaven.cc into a fullscreen wallpaper browser with instant navigation:

1. [Download from Releases](../../releases) → Extract ZIP
2. Chrome → `chrome://extensions/` → Enable "Developer mode"
3. "Load unpacked" → Select extracted folder
4. Visit [Wallhaven.cc](https://wallhaven.cc) and start exploring!

### Mobile App (In Development)

A standalone iOS/Android app with:
- Multi-source wallpaper browsing (Wallhaven, Unsplash, Pexels, Reddit)
- Offline collections and favorites
- One-tap wallpaper setting
- Gesture-based navigation

**Status**: Phase 1 (MVP) - React Native development started

---

## Browser Extension Features

### Smart Image Prefetching (Full-Resolution in RAM)
- **No Initial Load**: Doesn't prefetch anything until you interact with a wallpaper
- **Hover-Based Caching**: When you hover on a wallpaper, preloads **actual full-res images** 8 ahead + 2 behind
- **Forward-Optimized**: More images ahead since you browse forward more often than backward
- **Real Preloading**: Downloads and stores full-resolution images in browser memory for instant viewing
- **Instant Navigation**: Cached images display immediately - no loading screens
- **User-Centric**: Only caches around your current position, not the entire page
- **Memory Display**: Shows real-time RAM usage (typically ~39MB for 11 images)
- **Infinite Browsing**: When you get close to the end, automatically loads more wallpapers

### Live Status Indicator (Bottom-Left)

**Example Display:**
```
17/48 Y >
C:11 F8 B2 RAM:39MB
DL 4.2 MB/s    DL:42.5MB
V: View | <- -> Navigate | P: Hide | D: Download | Ctrl+F: Cover
```

**What it shows:**
- **Position**: `17/48 Y` - Current position + cache status (Y = cached)
- **Active Downloads**: `>` - Pulsing green indicator when downloading
- **Cache Stats**: `C:11 F8 B2` - Total cached, 8 ahead, 2 behind
- **Live Speed**: `DL 4.2 MB/s` - Real download speed while active
- **RAM Usage**: `RAM:39MB` - Live memory estimate
- **Total Downloaded**: `DL:42.5MB` - Session total bandwidth used
- **Keyboard Hints**: Quick reference for controls

**Features:**
- **Live Updates**: Refreshes twice per second (500ms) - super smooth!
- **Intelligent**: Only updates when downloads active or stats change
- **Toggle Visibility**: Press `P` to hide/show the indicator
- **Works Everywhere**: Same live stats in normal browsing and fullscreen mode
- **Clean Design**: Black and white with uniform backdrop blur for minimal distraction

### Keyboard Controls

#### Normal Browsing (Not in Fullscreen)
- `V` or `Enter` - Enter fullscreen preview mode (starts from hovered wallpaper!)
- `<- ->` or `Up/Down` - Navigate between wallpapers (green highlight)
- `P` - Toggle progress indicator visibility
- `D` - Download the current wallpaper
- **Hover over any wallpaper** - Highlights it with green outline and slight zoom

#### Fullscreen Mode
- `<- ->` or `Up/Down` - Navigate between wallpapers
- `F` - Add current wallpaper to favorites
- `Ctrl+F` - Toggle cover mode (image fills the screen)
- `D` - Download the current wallpaper
- `ESC` - Exit fullscreen mode

### Visual Feedback
- **White Outline**: Current wallpaper is highlighted with clean 1px white border
- **Blurred Background**: Empty space in fullscreen filled with blurred wallpaper (40px blur, 30% opacity)
- **Smooth Scrolling**: Page auto-scrolls to keep current wallpaper in view
- **Pulsing Dot**: Green animated dot (*) when downloads are active
- **Live Speed Meter**: Shows exact download speed in MB/s (e.g., DL 4.2 MB/s)
- **Speed Decay**: Speed smoothly fades to "Idle" after downloads complete
- **Notifications**: Shows status messages (loading, caching, etc.)
- **Real-time Stats**: Everything updates live - see downloads happen in real-time!

## How It Works

1. **Page Load**
   - Script detects all wallpapers on the page
   - Shows progress indicator in bottom-right (0 cached initially)
   - Adds hover detection to all wallpapers
   - **No prefetching** - waits for user interaction

2. **First Interaction**
   - **Hover over any wallpaper** - Gets highlighted with green outline + zoom effect
   - **Preloading starts** - Immediately downloads full-res images 8 ahead + 2 behind
   - **Into Memory**: Images stored in RAM for instant access
   - Status indicator updates showing cache progress and memory usage

3. **Navigation**
   - **Press V on hovered wallpaper** - Opens that wallpaper in fullscreen (from position 12, 17, etc.)
   - **Arrow keys** - Move between wallpapers, recaching 8+2 around new position
   - **Smart caching** - Always maintains a buffer of 8 ahead + 2 behind
   - When approaching the end (< 10 remaining), automatically loads more wallpapers

4. **Infinite Scroll Integration**
   - Monitors your position in the gallery
   - When you have < 10 wallpapers remaining, triggers page scroll
   - Wallhaven loads more content via infinite scroll
   - New wallpapers are automatically detected and added to the queue

5. **Smart Caching**
   - Tries both `.jpg` and `.png` formats automatically
   - Falls back to thumbnail if full-res fails
   - Keeps all loaded images in memory for instant access
   - Cache persists for the entire session

## Project Structure

```
exp-walls/
├── chrome/                    # Browser extension (Manifest V3)
│   ├── manifest.json
│   ├── content.js            # Core logic (1,634 lines)
│   ├── background.js
│   ├── popup/                # Extension popup UI
│   └── options/              # Settings page
│
├── Exp Walls/                # Mobile app (React Native) - Coming Soon
│   ├── src/
│   │   ├── core/            # Business logic
│   │   ├── screens/         # UI screens
│   │   └── state/           # Redux state
│   ├── android/
│   └── ios/
│
└── README.md                 # This file
```

---

## Installation

### Browser Extension

**Option 1: Chrome Extension (Recommended)**

1. Go to the [Releases page](../../releases)
2. Download the latest `exp-walls-extension-vX.X.X.zip`
3. Extract the zip file
4. Open Chrome → `chrome://extensions/`
5. Enable "Developer mode"
6. Click "Load unpacked" → Select the `chrome/` folder
7. Visit [Wallhaven.cc](https://wallhaven.cc) to start using!

**Features:**
- Configurable settings (9 options)
- Modern tabbed options page
- Quick access popup
- One-click installation

**Option 2: Userscript (Tampermonkey/Violentmonkey)**

1. Install **Tampermonkey** or **Violentmonkey** extension
2. Create new script and paste the code from `wallhaven-fullscreen-preview.user.js`
3. Save and visit wallhaven.cc
4. Script activates automatically on all Wallhaven pages

### Mobile App

**Status:** In development (Phase 1 - MVP)

The mobile app will be available on App Store and Google Play once development is complete. Follow this repository for updates!

## Tips

- **Hover + V**: Best way to view - hover over any wallpaper and press V to instantly view it fullscreen
- **Instant Navigation**: Once cached, images load **instantly** with arrow keys - zero delay!
- **No waiting**: Script only preloads when you hover, so no bandwidth wasted
- **Jump anywhere**: Can hover on wallpaper #50 and it will preload from there, not from #1
- **Memory Aware**: Watch the RAM indicator - typically ~39MB for smooth browsing
- **Press P**: Hide/show the status indicator anytime
- **Arrow keys**: Navigate forward seamlessly - 8 images preloaded ahead!
- **Efficient**: Only 8+2 images = ~39MB RAM (vs 100s of MB with aggressive caching)
- **Check console** (F12) for detailed preloading information
- Works on: Search, Random, Tags, Collections, User profiles - all Wallhaven pages!

## Technical Details

- **Prefetch Strategy**: 8 images ahead, 2 behind current position (forward-optimized)
- **On-Demand Loading**: Only caches when you hover or navigate
- **Auto-Trigger**: Loads more when < 10 wallpapers remain ahead
- **Memory Efficient**: Only prefetches 11 images at a time (1 current + 8 ahead + 2 behind)
- **Full Resolution**: Loads full-size images, not thumbnails
- **Bandwidth Friendly**: No aggressive prefetching, only what you need
- **Actual Preloading**: Images stored in memory as Image objects, not just URLs

## Performance

- **Initial**: 0 images loaded (waits for user interaction)
- **After Hover/Navigate**: ~11 full-resolution images preloaded (8 ahead + 2 behind + current)
- **Memory Usage**: ~39MB in RAM (11 images x 3.5MB average)
  - 1920x1080: ~2-4MB per image = ~22-44MB total
  - 2560x1440: ~3-5MB per image = ~33-55MB total
  - 3840x2160 (4K): ~5-8MB per image = ~55-88MB total
- **Navigation Speed**: **INSTANT** - preloaded images display with zero delay
- **No Loading Screens**: Images already in memory when you navigate
- **Background Loading**: Downloads happen silently, no interruption
- **Efficient**: Only preloads images you're likely to view (8 forward, 2 back)
- **Live Updates**: Status refreshes at 500ms intervals - minimal CPU impact
- **Smart Updates**: Only updates when downloads active or stats change
- **Lightweight**: ~0.1% CPU usage for live monitoring, negligible impact

---

## Contributing

Contributions are welcome! Whether you want to:
- Report bugs or suggest features for the browser extension
- Help develop the mobile app
- Improve documentation

Feel free to open an issue or submit a pull request.

---

## License

MIT License - feel free to use and modify

---

## Roadmap

### Browser Extension (Current)
- ✅ Smart prefetching system
- ✅ Fullscreen viewer
- ✅ Keyboard controls
- ✅ Live stats overlay
- ✅ Configurable settings

### Mobile App (Phase 1 - MVP)
- [ ] Wallhaven API integration
- [ ] Grid view with thumbnails
- [ ] Fullscreen viewer with gestures
- [ ] Basic prefetching
- [ ] Set device wallpaper (Android/iOS)

### Mobile App (Future Phases)
- [ ] Smart prefetch system (ported from extension)
- [ ] Offline collections and favorites
- [ ] Multi-source support (Unsplash, Pexels, Reddit)
- [ ] Advanced gestures and animations
- [ ] Cloud sync across devices

---

**Exp Walls** - Making wallpaper exploration effortless across all your devices.
