#!/bin/bash
# Build script for Wallhaven Fullscreen Preview Chrome Extension

echo "🔨 Building Wallhaven Fullscreen Preview Extension..."

# Get version from manifest
VERSION=$(grep '"version"' manifest.json | sed 's/.*"version": "\(.*\)".*/\1/')
OUTPUT_NAME="wallhaven-fullscreen-preview-v${VERSION}.zip"

# Use Python to create zip file
echo "📦 Creating extension package..."
python3 << EOF
import zipfile
import os

output_file = '$OUTPUT_NAME'

# Files and folders to include
files_to_zip = [
    'manifest.json',
    'content.js',
    'background.js',
    'options/options.html',
    'options/options.css',
    'options/options.js',
    'popup/popup.html',
    'popup/popup.css',
    'popup/popup.js',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png'
]

# Create zip file
with zipfile.ZipFile(output_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for file in files_to_zip:
        if os.path.exists(file):
            zipf.write(file)
            print(f'  ✓ Added {file}')
        else:
            print(f'  ✗ Missing {file}')

# Get file size
size_bytes = os.path.getsize(output_file)
size_kb = size_bytes / 1024
print(f'\n✅ Build complete!')
print(f'📁 Output: {output_file} ({size_kb:.1f} KB)')
EOF

echo ""
echo "📋 Installation instructions:"
echo "1. Extract the zip file"
echo "2. Open Chrome and go to chrome://extensions/"
echo "3. Enable 'Developer mode' (top-right toggle)"
echo "4. Click 'Load unpacked'"
echo "5. Select the extracted folder"
