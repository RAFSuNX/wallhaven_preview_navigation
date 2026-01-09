# Wallhaven Fullscreen Preview - Feature Guide

## Features

### Smart Image Prefetching (On-Demand)
- **No Initial Load**: Doesn't prefetch anything until you interact with a wallpaper
- **Hover-Based Caching**: When you hover on a wallpaper, caches 5 ahead + 5 behind
- **User-Centric**: Only caches around your current position, not the entire page
- **Efficient**: Minimal bandwidth usage - only loads what you'll likely view
- **Infinite Browsing**: When you get close to the end, automatically loads more wallpapers
- **No Stuck Loading**: Images prefetch as you navigate for smooth viewing

### Progress Tracking
- **Bottom-Right Indicator**: Shows real-time cache status
  - `Pos: 12/48 | Cached: 17 | Next: 5/6`
  - Shows: Current position / Total | Total cached | Next 6 images ready
- **Toggle Visibility**: Press `P` to hide/show the progress indicator

### Keyboard Controls

#### Normal Browsing (Not in Fullscreen)
- `V` or `Enter` - Enter fullscreen preview mode (starts from hovered wallpaper!)
- `← →` or `↑ ↓` - Navigate between wallpapers (green highlight)
- `P` - Toggle progress indicator visibility
- **Hover over any wallpaper** - Highlights it with green outline and slight zoom

#### Fullscreen Mode
- `← →` or `↑ ↓` - Navigate between wallpapers
- `F` - Add current wallpaper to favorites
- `ESC` - Exit fullscreen mode

### Visual Feedback
- **Green Outline**: Current wallpaper is highlighted with green border
- **Smooth Scrolling**: Page auto-scrolls to keep current wallpaper in view
- **Notifications**: Shows status messages (loading, caching, etc.)
- **Cache Counter**: Real-time display in fullscreen showing how many images are cached

## How It Works

1. **Page Load**
   - Script detects all wallpapers on the page
   - Shows progress indicator in bottom-right (0 cached initially)
   - Adds hover detection to all wallpapers
   - **No prefetching** - waits for user interaction

2. **First Interaction**
   - **Hover over any wallpaper** - Gets highlighted with green outline + zoom effect
   - **Caching starts** - Immediately prefetches 5 ahead + 5 behind that wallpaper
   - Progress indicator updates to show cache status

3. **Navigation**
   - **Press V on hovered wallpaper** - Opens that wallpaper in fullscreen (from position 12, 17, etc.)
   - **Arrow keys** - Move between wallpapers, recaching 5+5 around new position
   - **Smart caching** - Always maintains a buffer of 5 ahead + 5 behind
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

## Installation

1. Install **Tampermonkey** or **Violentmonkey** extension
2. Create new script and paste the code from `wallhaven-fullscreen-preview.user.js`
3. Save and visit wallhaven.cc
4. Script activates automatically on all Wallhaven pages

## Tips

- **Hover + V**: Best way to view - hover over any wallpaper and press V to instantly view it fullscreen
- **No waiting**: Script only caches when you hover, so no bandwidth wasted on wallpapers you don't view
- **Jump anywhere**: Can hover on wallpaper #50 and it will cache from there, not from #1
- **Press P** if you want to hide the progress indicator
- **Arrow keys**: Use when you want to browse sequentially and have the page auto-scroll
- **Efficient browsing**: Only 5+5 images cached = ~10-50MB typically (vs 100s of MB with aggressive caching)
- **Check console** (F12) for detailed loading information
- Works on: Search, Random, Tags, Collections, User profiles - all Wallhaven pages!

## Technical Details

- **Prefetch Strategy**: 5 images ahead, 5 behind current position
- **On-Demand Loading**: Only caches when you hover or navigate
- **Auto-Trigger**: Loads more when < 10 wallpapers remain ahead
- **Memory Efficient**: Only prefetches 10 images at a time (5+5)
- **Full Resolution**: Loads full-size images, not thumbnails
- **Bandwidth Friendly**: No aggressive prefetching, only what you need

## Performance

- **Initial**: 0 images loaded (waits for user interaction)
- **After Hover/Navigate**: ~10 images cached (5 ahead + 5 behind)
- **Memory Usage**: ~10-50MB typically (10 full-res images)
- **Smooth Navigation**: Cached images load instantly
- **No Interruption**: Background loading doesn't interfere with browsing
- **Efficient**: Only downloads images you're likely to view
