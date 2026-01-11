# Exp Walls - Development Guide

## Running the App

### Prerequisites
- Node.js installed
- For iOS: macOS with Xcode
- For Android: Android Studio with emulator or physical device

### Start Development Server

```bash
cd ExpWalls
npm start
```

This will start the Expo development server and show you a QR code with options.

### Running on Different Platforms

Once the development server is running, you'll see a menu. Press:

#### Android
```
Press 'a' - Open on Android emulator/device
```
**Requirements:**
- Android Studio installed
- Android emulator running OR
- Physical Android device with USB debugging enabled

#### iOS (macOS only)
```
Press 'i' - Open on iOS simulator
```
**Requirements:**
- macOS
- Xcode installed
- iOS Simulator

#### Web Browser
```
Press 'w' - Open in web browser
```
This opens the app in your default browser (good for quick testing).

### Live Reload

The app automatically reloads when you save changes to files. You'll see:
- **Fast Refresh**: Preserves component state while updating code
- **Full Reload**: If Fast Refresh fails, the app fully reloads

### Development Commands

```bash
# Start development server
npm start

# Start with cache cleared
npm start -- --clear

# Run on Android directly
npm run android

# Run on iOS directly (macOS only)
npm run ios

# Run on web
npm run web
```

### Debugging

#### Console Logs
- All console.log() output appears in the terminal where you ran `npm start`
- Also visible in browser devtools (if running on web)

#### React DevTools
```bash
# Install React DevTools (one time)
npm install -g react-devtools

# Run in a separate terminal
react-devtools
```

#### Viewing Network Requests
- Open browser DevTools (F12) if running on web
- For mobile: Use React Native Debugger or Flipper

### Troubleshoads

#### Metro bundler issues
```bash
# Clear cache and restart
npm start -- --clear
```

#### Module not found errors
```bash
# Reinstall dependencies
rm -rf node_modules
npm install
```

#### Port already in use
```bash
# Kill process on port 8081
lsof -ti:8081 | xargs kill -9

# Or use a different port
npm start -- --port 8082
```

## Project Structure

```
ExpWalls/
├── App.tsx                 # Entry point
├── src/
│   ├── core/              # Business logic (prefetch, sources)
│   ├── state/             # Redux store and slices
│   ├── screens/           # UI screens
│   ├── navigation/        # Navigation setup
│   ├── services/          # API clients
│   └── types/             # TypeScript types
└── package.json
```

## Current Features

### Implemented
- [x] Browse screen with grid layout
- [x] Wallhaven API integration
- [x] Infinite scroll
- [x] Pull to refresh
- [x] Image loading with Fast Image
- [x] Loading and error states
- [x] Redux state management
- [x] Smart prefetch engine (ported from extension)

### In Progress
- [ ] Fullscreen viewer with gestures
- [ ] Prefetch integration with UI
- [ ] Cache statistics display

### Planned
- [ ] Swipe navigation in viewer
- [ ] Wallpaper setting (native modules)
- [ ] Offline collections
- [ ] Multi-source support

## Making Changes

### Adding a New Screen
1. Create file in `src/screens/`
2. Add to `src/navigation/AppNavigator.tsx`
3. Add TypeScript types for navigation params

### Adding API Integration
1. Create service in `src/services/api/`
2. Use in screens with useEffect
3. Update Redux slices as needed

### Updating State
1. Modify slice in `src/state/slices/`
2. Use `useAppDispatch` and `useAppSelector` in components
3. Dispatch actions to update state

## Testing

### Quick Test
1. Run `npm start`
2. Press 'w' for web browser
3. Check if wallpapers load in grid
4. Try scrolling to load more
5. Pull down to refresh

### Mobile Test
1. Run `npm start`
2. Press 'a' or 'i' for Android/iOS
3. Test touch interactions
4. Verify image loading performance

## Build for Production

### Development Build
```bash
# Android
npx expo run:android

# iOS (macOS only)
npx expo run:ios
```

### Production Build (later)
```bash
# Android APK
eas build --platform android

# iOS IPA
eas build --platform ios
```

## Next Development Tasks

1. Implement fullscreen viewer with gestures
2. Wire prefetch engine to navigation
3. Add cache status indicator
4. Implement native wallpaper setting modules
5. Add settings UI controls

---

**Current Status:** Browse screen functional with API integration. Grid view loads real wallpapers from Wallhaven with infinite scroll and pull-to-refresh.
