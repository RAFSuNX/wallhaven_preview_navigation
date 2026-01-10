// Options page logic for Wallhaven Fullscreen Preview

const defaults = {
    prefetchAhead: 15,
    prefetchBehind: 2,
    updateInterval: 500,
    uiPosition: 'bottom-left',
    autoShowIndicator: true,
    backdropBlur: 10,
    notificationDuration: 2000,
    memoryPerImage: 3.5,
    showKeyboardHints: true
};

// Load settings and populate form
function loadSettings() {
    chrome.storage.sync.get(defaults, (settings) => {
        // Performance tab
        document.getElementById('prefetchAhead').value = settings.prefetchAhead;
        document.getElementById('prefetchAhead-value').textContent = settings.prefetchAhead;

        document.getElementById('prefetchBehind').value = settings.prefetchBehind;
        document.getElementById('prefetchBehind-value').textContent = settings.prefetchBehind;

        document.getElementById('memoryPerImage').value = settings.memoryPerImage;
        document.getElementById('memoryPerImage-value').textContent = settings.memoryPerImage;

        // UI tab
        document.getElementById('uiPosition').value = settings.uiPosition;
        document.getElementById('backdropBlur').value = settings.backdropBlur;
        document.getElementById('backdropBlur-value').textContent = settings.backdropBlur;
        document.getElementById('autoShowIndicator').checked = settings.autoShowIndicator;
        document.getElementById('showKeyboardHints').checked = settings.showKeyboardHints;

        // Advanced tab
        document.getElementById('updateInterval').value = settings.updateInterval;
        document.getElementById('updateInterval-value').textContent = settings.updateInterval;
        document.getElementById('notificationDuration').value = settings.notificationDuration;
        document.getElementById('notificationDuration-value').textContent = settings.notificationDuration;

        console.log('[Options] Settings loaded:', settings);
    });
}

// Save settings
function saveSettings() {
    const settings = {
        prefetchAhead: parseInt(document.getElementById('prefetchAhead').value),
        prefetchBehind: parseInt(document.getElementById('prefetchBehind').value),
        memoryPerImage: parseFloat(document.getElementById('memoryPerImage').value),
        uiPosition: document.getElementById('uiPosition').value,
        backdropBlur: parseInt(document.getElementById('backdropBlur').value),
        autoShowIndicator: document.getElementById('autoShowIndicator').checked,
        showKeyboardHints: document.getElementById('showKeyboardHints').checked,
        updateInterval: parseInt(document.getElementById('updateInterval').value),
        notificationDuration: parseInt(document.getElementById('notificationDuration').value)
    };

    chrome.storage.sync.set(settings, () => {
        console.log('[Options] Settings saved:', settings);
        showSaveIndicator();
    });
}

// Show save confirmation
function showSaveIndicator() {
    const indicator = document.getElementById('saveIndicator');
    indicator.classList.add('show');
    setTimeout(() => {
        indicator.classList.remove('show');
    }, 2000);
}

// Reset to defaults
function resetToDefaults() {
    if (confirm('Are you sure you want to reset all settings to their defaults?')) {
        chrome.storage.sync.set(defaults, () => {
            loadSettings();
            showSaveIndicator();
            console.log('[Options] Settings reset to defaults');
        });
    }
}

// Tab switching
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabId = button.dataset.tab;

            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));

            // Add active class to clicked button and corresponding content
            button.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
}

// Update value displays for range inputs
function setupRangeInputs() {
    const rangeInputs = document.querySelectorAll('input[type="range"]');

    rangeInputs.forEach(input => {
        input.addEventListener('input', (e) => {
            const valueDisplay = document.getElementById(`${e.target.id}-value`);
            valueDisplay.textContent = e.target.value;
            saveSettings();
        });
    });
}

// Setup listeners for other inputs
function setupOtherInputs() {
    // Select dropdown
    document.getElementById('uiPosition').addEventListener('change', saveSettings);

    // Checkboxes
    document.getElementById('autoShowIndicator').addEventListener('change', saveSettings);
    document.getElementById('showKeyboardHints').addEventListener('change', saveSettings);

    // Reset button
    document.getElementById('resetButton').addEventListener('click', resetToDefaults);
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    setupTabs();
    setupRangeInputs();
    setupOtherInputs();
});
