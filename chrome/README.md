# Wallhaven Fullscreen Preview - Chrome Extension

A Chrome extension for fullscreen wallpaper preview with smart caching and keyboard navigation on Wallhaven.

## Installation

### Option 1: Download from Releases (Recommended for Users)

1. Go to the [Releases page](../../releases)
2. Download the latest `wallhaven-fullscreen-preview-vX.X.X.zip`
3. Extract the zip file
4. Open Chrome and navigate to `chrome://extensions/`
5. Enable **Developer mode** (toggle in top-right corner)
6. Click **Load unpacked**
7. Select the extracted folder
8. The extension should now appear in your extensions list

### Option 2: Load Unpacked from Source (For Development)

1. Clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top-right corner)
4. Click **Load unpacked**
5. Select the `chrome/` folder from this repository
6. The extension should now appear in your extensions list

### Verify Installation

- Extension icon should appear in Chrome toolbar
- Click the icon to see the popup
- Visit https://wallhaven.cc to test functionality

## Features

- **Configurable Settings** - 8 customizable options via settings page
- Prefetch ahead/behind counts
- UI position (4 corners)
- Backdrop blur intensity
- Live update interval
- Notification duration
- Memory estimation
- Auto-show indicator toggle

- **Modern Options Page** - Tabbed interface with 3 sections
- Performance settings
- UI & Display settings
- Advanced settings
- Reset to defaults button

- **Quick Access Popup** - Click extension icon for:
- Status indicator (active/inactive)
- Quick link to settings
- Keyboard shortcuts reference

## Configuration

### Default Settings

```javascript
{
  prefetchAhead: 8,        // Images to cache ahead
  prefetchBehind: 2,       // Images to cache behind
  updateInterval: 500,     // Live stats update (ms)
  uiPosition: 'bottom-left', // Indicator position
  autoShowIndicator: true, // Show on page load
  backdropBlur: 10,        // Blur intensity (px)
  notificationDuration: 2000, // Toast duration (ms)
  memoryPerImage: 3.5      // RAM estimate (MB)
}
```

### Access Settings

1. **Via Popup**: Click extension icon -> "Settings" button
2. **Via Extensions**: Right-click extension icon -> "Options"
3. **Via Chrome**: chrome://extensions/ -> Extension details -> "Extension options"

## Usage

### On Wallhaven Pages

1. Visit https://wallhaven.cc/search (or any Wallhaven page)
2. Hover over any wallpaper -> Prefetching starts automatically
3. Press `V` to enter fullscreen mode from hovered wallpaper
4. Use arrow keys to navigate
5. Press `ESC` to exit fullscreen

### Keyboard Shortcuts

**Normal Browsing:**
- `V` - Enter fullscreen preview
- `<- ->` or `Up/Down` - Navigate between wallpapers
- `P` - Toggle progress indicator
- `D` - Download current wallpaper

**Fullscreen Mode:**
- `<- ->` or `Up/Down` - Navigate
- `F` - Favorite current wallpaper
- `Ctrl+F` - Toggle cover mode (image fills the screen)
- `D` - Download current wallpaper
- `ESC` - Exit fullscreen

## File Structure

```
chrome/
|-- manifest.json          # Extension configuration
|-- content.js            # Main script (converted from userscript)
|-- background.js         # Service worker (default settings)
|-- options/
|   |-- options.html     # Settings page
|   |-- options.css      # Settings styling
|   `-- options.js       # Settings logic
|-- popup/
|   |-- popup.html       # Toolbar popup
|   |-- popup.css        # Popup styling
|   `-- popup.js         # Popup logic
`-- icons/
    |-- icon16.png       # 16x16 icon
    |-- icon48.png       # 48x48 icon
    `-- icon128.png      # 128x128 icon
```

## Development

### Testing Changes

1. Make your code changes
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Reload any Wallhaven pages to test

### Debugging

- **Content Script**: F12 on Wallhaven page -> Console tab
- **Background Worker**: chrome://extensions/ -> "service worker" link
- **Popup**: Right-click extension icon -> "Inspect popup"
- **Options Page**: F12 on options page

### Storage

Settings are stored in `chrome.storage.sync`:
- Syncs across Chrome devices
- 100KB storage limit (plenty for settings)
- Persists across browser sessions

## Differences from Userscript

| Feature | Userscript | Extension |
|---------|-----------|-----------|
| Settings | Hardcoded | Configurable via UI |
| Installation | Tampermonkey required | Native Chrome |
| Updates | Manual copy-paste | Chrome auto-updates |
| Icon | None | Toolbar icon + popup |
| Sync | No | Settings sync across devices |

## Troubleshooting

### Extension Not Working

1. Check if enabled in chrome://extensions/
2. Verify you're on a wallhaven.cc page
3. Check browser console (F12) for errors
4. Try reloading the extension

### Settings Not Saving

1. Open chrome://extensions/
2. Check for error messages
3. Try clearing extension data:
   - chrome://settings/siteData
   - Search for extension ID
   - Remove data and reconfigure

### Icons Not Showing

The included icons are basic placeholders. To create better icons:
1. Use an icon generator (e.g., https://realfavicongenerator.net/)
2. Replace icon16.png, icon48.png, icon128.png
3. Reload extension

## Creating a Release

### Automatic Release via GitHub Actions

1. Update version in `manifest.json`
2. Commit and push changes
3. Create and push a version tag:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. GitHub Actions will automatically:
   - Build the extension package
   - Create a release on GitHub
   - Upload the zip file for users to download

### Manual Release via GitHub Actions

1. Go to **Actions** tab on GitHub
2. Select **Build and Release Extension**
3. Click **Run workflow**
4. Enter version number (e.g., `1.0.1`)
5. Click **Run workflow**

### Local Build

Run the build script to create a zip locally:
```bash
cd chrome
./build.sh
```

This creates `wallhaven-fullscreen-preview-vX.X.X.zip` ready for distribution.

## Publishing to Chrome Web Store (Optional)

To publish to Chrome Web Store:

1. Create better icons (current ones are placeholders)
2. Test thoroughly on different Wallhaven pages
3. Use the build script or release workflow to create zip
4. Visit https://chrome.google.com/webstore/devconsole
5. Pay $5 developer fee (one-time)
6. Upload zip and fill out listing details

## License

Same as the original userscript.

## Version History

- **v1.0.0** (2026-01-10)
  - Initial Chrome extension release
  - Converted from userscript
  - Added configurable settings
  - Modern tabbed options page
  - Quick access popup
