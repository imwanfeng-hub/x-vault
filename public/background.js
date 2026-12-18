// X-Vault Manifest V3 Background Service Worker
// Handles side panel toggle and lightweight badge sync updates.

const STORAGE_BOOKMARKS_KEY = 'x_vault_bookmarks_v1';

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    // Allow users to open the popup normally, or open Side Panel on demand
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
  }
  updateBadgeCount();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_BOOKMARKS_KEY]) {
    updateBadgeCount();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'X_VAULT_OPEN_SIDEPANEL') {
    const windowId = message.windowId ?? sender.tab?.windowId;
    if (chrome.sidePanel && chrome.sidePanel.open && windowId !== undefined) {
      chrome.sidePanel
        .open({ windowId })
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: String(err) }));
      return true;
    }
    sendResponse({ ok: false, error: 'Side Panel API unavailable in this Chrome version.' });
    return false;
  }

  if (message.type === 'X_VAULT_OPEN_FULL_TAB') {
    chrome.tabs
      .create({ url: chrome.runtime.getURL('index.html') })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  return false;
});

function updateBadgeCount() {
  chrome.storage.local.get([STORAGE_BOOKMARKS_KEY], (result) => {
    const list = Array.isArray(result[STORAGE_BOOKMARKS_KEY])
      ? result[STORAGE_BOOKMARKS_KEY]
      : [];
    const text = list.length > 0 ? String(list.length > 999 ? '999+' : list.length) : '';
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color: '#4f46e5' });
  });
}
