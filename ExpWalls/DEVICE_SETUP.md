# Running on Physical Device

## Quick Start (Recommended)

### Using Expo Go App

1. **Install Expo Go on your Android phone**
   - Open Play Store
   - Search "Expo Go"
   - Install the app

2. **Ensure same WiFi network**
   - Your computer and phone must be on the same WiFi network
   - Check WiFi settings on both devices

3. **Start development server**
   ```bash
   cd ExpWalls
   npm start
   ```

4. **Scan QR code**
   - Terminal will show a QR code
   - Open Expo Go app
   - Tap "Scan QR Code"
   - Point camera at the QR code in terminal
   - App loads on your device

5. **Alternative: Manual connection**
   - Note the URL shown in terminal (e.g., exp://192.168.1.100:8081)
   - Open Expo Go app
   - Tap "Enter URL manually"
   - Type the URL
   - App loads

## USB Connection Setup (Advanced)

### Prerequisites

1. **Enable USB Debugging on phone**
   - Go to Settings > About Phone
   - Tap "Build Number" 7 times (enables Developer Mode)
   - Go back to Settings > Developer Options
   - Enable "USB Debugging"
   - Connect phone via USB
   - Accept the debugging prompt on phone

2. **Install Android Platform Tools**

   **Option A: Install ADB standalone**
   ```bash
   # Ubuntu/Debian
   sudo apt-get install android-tools-adb android-tools-fastboot

   # Fedora
   sudo dnf install android-tools
   ```

   **Option B: Install full Android SDK**
   - Download Android Studio from https://developer.android.com/studio
   - Install Android SDK through Android Studio
   - Add to PATH:
   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

3. **Verify device connection**
   ```bash
   adb devices
   ```
   Should show:
   ```
   List of devices attached
   XXXXXXXXX    device
   ```

4. **Run on device**
   ```bash
   cd ExpWalls
   npm start
   # Then press 'a' for Android
   ```

## Troubleshooting

### Expo Go shows "Unable to connect"

**Solution 1: Check WiFi**
- Both devices on same network
- Firewall not blocking port 8081
- Try running: `npm start -- --tunnel`

**Solution 2: Use USB with port forwarding**
```bash
adb reverse tcp:8081 tcp:8081
npm start
```

### "Device not found" when pressing 'a'

**Check connection:**
```bash
adb devices
```

**If showing "unauthorized":**
- Check phone screen for authorization prompt
- Accept "Allow USB debugging"

**If device not listed:**
```bash
# Restart ADB server
adb kill-server
adb start-server
adb devices
```

### App loads but wallpapers don't appear

**Network issue:**
- Phone needs internet to fetch wallpapers from Wallhaven API
- Check phone has WiFi/mobile data
- Try opening https://wallhaven.cc in phone browser

### Slow loading on device

**Expected behavior:**
- First load: Downloads wallpaper thumbnails (takes a few seconds)
- Scroll down: Loads more wallpapers
- Network speed affects loading time

## Live Reload on Device

When you save changes to code:
1. App automatically reloads on device
2. See changes instantly
3. Fast Refresh preserves state when possible

## Recommended: Use Expo Go First

The Expo Go method is:
- Faster to set up (no ADB needed)
- More reliable
- Easier to debug
- Good for development

USB connection is better for:
- Testing native modules
- Production builds
- When WiFi is unavailable

## Current App Features on Device

When you run the app, you'll see:
- Grid of wallpapers from Wallhaven
- Touch to scroll
- Pull down to refresh
- Loads more as you scroll down
- Fast image loading

## Next Steps After Running

1. Test scrolling performance
2. Check image loading speed
3. Try pull-to-refresh
4. Verify infinite scroll works
5. Report any issues you see
