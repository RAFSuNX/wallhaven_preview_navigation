# GitHub Actions Workflows

## Release Workflow

The `release.yml` workflow automatically builds and releases the Chrome extension.

### How to Use

#### Method 1: Automatic Release on Tag Push

```bash
# Create a new version tag
git tag v1.0.0

# Push the tag to GitHub
git push origin v1.0.0
```

The workflow will automatically:
1. Build the extension zip
2. Create a GitHub release
3. Upload the zip file as a downloadable asset

#### Method 2: Manual Release

1. Go to **Actions** tab in GitHub
2. Select **Build and Release Extension** workflow
3. Click **Run workflow**
4. Enter the version number (e.g., `1.0.0`)
5. Click **Run workflow** button

### What Gets Released

The workflow creates a release package containing:
- Extension manifest and scripts
- Options page (HTML, CSS, JS)
- Popup files
- Extension icons
- All required assets

### Release Notes

Release notes are automatically generated with:
- Version number
- Installation instructions
- Feature list
- Keyboard shortcuts
- Changelog

### Requirements

- Repository must have GitHub Actions enabled
- Workflow needs `contents: write` permission (default for public repos)
- Python 3.x is used for building (automatically installed by workflow)

### Versioning

Follow semantic versioning:
- `v1.0.0` - Major release
- `v1.0.1` - Patch release
- `v1.1.0` - Minor release

Version in `chrome/manifest.json` should match the release tag.
