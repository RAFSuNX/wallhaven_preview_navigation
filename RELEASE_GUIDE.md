# Release Guide - Wallhaven Fullscreen Preview

## Quick Release Steps

### Automated Release (Recommended)

1. **Update Version**
   ```bash
   # Edit chrome/manifest.json
   # Change "version": "1.0.0" to "version": "1.0.1"
   ```

2. **Commit Changes**
   ```bash
   git add chrome/manifest.json
   git commit -m "Bump version to 1.0.1"
   git push origin master
   ```

3. **Create and Push Tag**
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

4. **Wait for GitHub Actions**
   - Go to **Actions** tab on GitHub
   - Watch the **Build and Release Extension** workflow
   - Once complete, check **Releases** tab

5. **Done!**
   - Users can now download from the Releases page
   - Extension zip is automatically created and uploaded

### Manual Release (Alternative)

1. **Go to GitHub Actions**
   - Navigate to repository → **Actions** tab
   - Select **Build and Release Extension**

2. **Run Workflow**
   - Click **Run workflow** button
   - Enter version (e.g., `1.0.1`)
   - Click green **Run workflow** button

3. **Wait for Completion**
   - Workflow builds extension
   - Creates release
   - Uploads zip file

## What the Workflow Does

The GitHub Actions workflow (`.github/workflows/release.yml`) automatically:

1. ✅ Checks out code
2. ✅ Sets up Python environment
3. ✅ Builds extension zip with all required files
4. ✅ Creates GitHub release with:
   - Version tag (e.g., v1.0.1)
   - Release title and description
   - Installation instructions
   - Feature list
   - Keyboard shortcuts
   - Changelog
5. ✅ Uploads zip file as downloadable asset
6. ✅ Provides direct download link

## Release Package Contents

The zip file includes:
```
wallhaven-fullscreen-preview-v1.0.1.zip
├── manifest.json
├── content.js
├── background.js
├── options/
│   ├── options.html
│   ├── options.css
│   └── options.js
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## User Download Experience

1. User goes to [Releases page](../../releases)
2. Sees latest release with description
3. Downloads `wallhaven-fullscreen-preview-vX.X.X.zip`
4. Extracts and loads in Chrome
5. Done! No manual building required

## Local Build (For Testing)

```bash
cd chrome
./build.sh
```

Creates zip file locally without GitHub Actions.

## Version Numbering

Follow semantic versioning:

- **Major** (v2.0.0): Breaking changes
- **Minor** (v1.1.0): New features, backwards compatible
- **Patch** (v1.0.1): Bug fixes, small improvements

## Checklist Before Release

- [ ] Test all features on wallhaven.cc
- [ ] Update version in `chrome/manifest.json`
- [ ] Update changelog if needed
- [ ] Commit all changes
- [ ] Create and push tag
- [ ] Verify GitHub Actions workflow succeeds
- [ ] Check release page and download link
- [ ] Test downloaded zip on clean Chrome profile

## Troubleshooting

### Workflow Fails

1. Check **Actions** tab for error logs
2. Verify `manifest.json` has valid version
3. Ensure all required files exist in `chrome/` folder
4. Check repository permissions (needs `contents: write`)

### Wrong Version in Release

1. Delete the tag: `git tag -d v1.0.1` and `git push origin :refs/tags/v1.0.1`
2. Fix version in manifest.json
3. Commit and push
4. Create tag again

### Zip File Missing Files

1. Check `build.sh` includes all necessary files
2. Verify files exist in `chrome/` folder
3. Update workflow if new files were added

## Future Improvements

- Add automated testing before release
- Generate changelog automatically
- Create Chrome Web Store package
- Add screenshots to releases
- Automated version bump script
