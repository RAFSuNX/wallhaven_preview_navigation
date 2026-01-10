// Popup logic for Wallhaven Fullscreen Preview

// Check if current tab is on wallhaven.cc
function checkCurrentTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const currentTab = tabs[0];
        const statusText = document.getElementById('statusText');
        const statusIndicator = document.getElementById('statusIndicator');

        if (currentTab && currentTab.url && currentTab.url.includes('wallhaven.cc')) {
            statusText.textContent = 'Active on this page';
            statusIndicator.style.background = '#4CAF50';
        } else {
            statusText.textContent = 'Not on Wallhaven';
            statusIndicator.style.background = '#999';
            statusIndicator.style.boxShadow = 'none';
        }
    });
}

// Open options page
function openOptions() {
    chrome.runtime.openOptionsPage();
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkCurrentTab();

    // Options button
    document.getElementById('optionsButton').addEventListener('click', openOptions);
});
