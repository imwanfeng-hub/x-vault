import { SIMULATED_SYNC_POOL } from '../data/mockBookmarks';
import type { AutoSyncProgress, Bookmark, SyncMeta } from '../types/bookmark';
import {
  isChromeExtensionRuntime,
  saveBookmarks,
  saveSyncMeta,
} from './storage';

export interface SyncResult {
  ok: boolean;
  mode: 'chrome-extension' | 'web-demo';
  scrapedCount: number;
  addedCount: number;
  bookmarks: Bookmark[];
  syncMeta: SyncMeta;
  message: string;
  needsBookmarksTab?: boolean;
}

let webDemoStopFlag = false;

async function findBookmarksTab(): Promise<chrome.tabs.Tab | undefined> {
  const activeTabs = await new Promise<chrome.tabs.Tab[]>((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (result) =>
      resolve(result || [])
    );
  });

  const activeMatch = activeTabs.find(
    (t) =>
      t.url &&
      (t.url.startsWith('https://x.com/i/bookmarks') ||
        t.url.startsWith('https://twitter.com/i/bookmarks'))
  );
  if (activeMatch) return activeMatch;

  const allXTabs = await new Promise<chrome.tabs.Tab[]>((resolve) => {
    chrome.tabs.query(
      { url: ['https://x.com/i/bookmarks*', 'https://twitter.com/i/bookmarks*'] },
      (result) => resolve(result || [])
    );
  });
  return allXTabs[0];
}

/**
 * Single-pass Quick Sync:
 * - Chrome Extension: scrapes currently rendered bookmarks on x.com/i/bookmarks
 * - Web Demo: pulls 2 unseen realistic bookmarks from SIMULATED_SYNC_POOL
 */
export async function syncBookmarksFromX(
  currentBookmarks: Bookmark[]
): Promise<SyncResult> {
  if (isChromeExtensionRuntime()) {
    return syncViaChromeExtension(currentBookmarks, 'X_VAULT_SCRAPE_BOOKMARKS');
  }
  return simulateSyncInWebDemo(currentBookmarks);
}

/**
 * Auto-Scroll Full Collector (v1.0):
 * - Chrome Extension: smoothly scrolls x.com/i/bookmarks, expands "Show more", dedupes & persists incrementally
 * - Web Demo: runs a live multi-pass progress simulation so evaluators can experience pause/stop & live counts
 */
export async function startAutoScrollSync(
  currentBookmarks: Bookmark[],
  maxItems: number,
  onProgress: (progress: AutoSyncProgress) => void
): Promise<SyncResult> {
  if (isChromeExtensionRuntime()) {
    onProgress({
      running: true,
      mode: 'chrome-extension',
      scannedCount: 0,
      addedCount: 0,
      totalCount: currentBookmarks.length,
      scrollCycles: 0,
      maxItems,
      statusText: 'Connecting to x.com/i/bookmarks tab...',
    });
    return syncViaChromeExtension(currentBookmarks, 'X_VAULT_START_AUTO_SYNC', maxItems);
  }

  webDemoStopFlag = false;
  let working = [...currentBookmarks];
  let totalAdded = 0;
  let scanned = 0;

  const existingIds = new Set(working.map((b) => b.id));
  const unseen = SIMULATED_SYNC_POOL.filter((item) => !existingIds.has(item.id));
  const totalPasses = Math.max(3, Math.ceil(unseen.length / 2));

  for (let pass = 0; pass < totalPasses; pass++) {
    if (webDemoStopFlag) break;

    const batch = unseen.slice(pass * 2, pass * 2 + 2).map((item, idx) => ({
      ...item,
      bookmarkedAt: new Date(Date.now() - (pass * 2 + idx) * 1000).toISOString(),
    }));

    scanned += 6 + batch.length;
    if (batch.length > 0) {
      working = [...batch, ...working];
      totalAdded += batch.length;
      await saveBookmarks(working);
    }

    onProgress({
      running: true,
      mode: 'web-demo',
      scannedCount: scanned,
      addedCount: totalAdded,
      totalCount: working.length,
      scrollCycles: pass + 1,
      maxItems,
      statusText: `Auto-scrolling virtual timeline (pass ${pass + 1}/${totalPasses})...`,
    });

    await new Promise((r) => setTimeout(r, 700));
  }

  const syncMeta: SyncMeta = {
    lastSyncedAt: new Date().toISOString(),
    lastScrapedCount: scanned,
    lastAddedCount: totalAdded,
    totalStored: working.length,
  };
  await saveSyncMeta(syncMeta);

  const stopped = webDemoStopFlag;
  webDemoStopFlag = false;

  onProgress({
    running: false,
    mode: 'web-demo',
    scannedCount: scanned,
    addedCount: totalAdded,
    totalCount: working.length,
    scrollCycles: totalPasses,
    maxItems,
    statusText: stopped ? 'Stopped by user' : 'Completed',
  });

  return {
    ok: true,
    mode: 'web-demo',
    scrapedCount: scanned,
    addedCount: totalAdded,
    bookmarks: working,
    syncMeta,
    message: stopped
      ? `Auto-scroll paused: scanned ${scanned} tweets (+${totalAdded} new saved locally).`
      : totalAdded > 0
        ? `Auto-scroll complete: scanned ${scanned} timeline tweets (+${totalAdded} new indexed locally).`
        : `Auto-scroll verified ${scanned} tweets — all simulated bookmarks are already in your vault.`,
  };
}

export async function stopAutoScrollSync(): Promise<void> {
  if (!isChromeExtensionRuntime()) {
    webDemoStopFlag = true;
    return;
  }

  const targetTab = await findBookmarksTab();
  if (!targetTab?.id) return;

  chrome.tabs.sendMessage(targetTab.id, { type: 'X_VAULT_STOP_AUTO_SYNC' }, () => {
    void chrome.runtime.lastError;
  });
}

async function syncViaChromeExtension(
  currentBookmarks: Bookmark[],
  messageType: 'X_VAULT_SCRAPE_BOOKMARKS' | 'X_VAULT_START_AUTO_SYNC',
  maxItems = 500
): Promise<SyncResult> {
  try {
    const targetTab = await findBookmarksTab();

    if (!targetTab || targetTab.id === undefined) {
      return {
        ok: false,
        mode: 'chrome-extension',
        scrapedCount: 0,
        addedCount: 0,
        bookmarks: currentBookmarks,
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          lastScrapedCount: 0,
          lastAddedCount: 0,
          totalStored: currentBookmarks.length,
        },
        message:
          'Open https://x.com/i/bookmarks in a tab first, then click Quick Sync or Auto-Scroll Sync.',
        needsBookmarksTab: true,
      };
    }

    const response = await new Promise<{
      ok?: boolean;
      scrapedCount?: number;
      addedCount?: number;
      bookmarks?: Bookmark[];
      syncMeta?: SyncMeta;
      reason?: string;
    } | null>((resolve) => {
      chrome.tabs.sendMessage(
        targetTab.id!,
        { type: messageType, maxItems },
        (res) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(res || null);
        }
      );
    });

    if (!response || !response.ok) {
      return {
        ok: false,
        mode: 'chrome-extension',
        scrapedCount: 0,
        addedCount: 0,
        bookmarks: currentBookmarks,
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          lastScrapedCount: 0,
          lastAddedCount: 0,
          totalStored: currentBookmarks.length,
        },
        message:
          'Could not reach X-Vault content script. Refresh your x.com/i/bookmarks tab and try again.',
      };
    }

    const nextBookmarks =
      Array.isArray(response.bookmarks) && response.bookmarks.length > 0
        ? response.bookmarks
        : currentBookmarks;

    const meta: SyncMeta = response.syncMeta ?? {
      lastSyncedAt: new Date().toISOString(),
      lastScrapedCount: response.scrapedCount ?? 0,
      lastAddedCount: response.addedCount ?? 0,
      totalStored: nextBookmarks.length,
    };

    const suffix = response.reason ? ` (${response.reason})` : '';
    return {
      ok: true,
      mode: 'chrome-extension',
      scrapedCount: response.scrapedCount ?? 0,
      addedCount: response.addedCount ?? 0,
      bookmarks: nextBookmarks,
      syncMeta: meta,
      message: `Scanned ${response.scrapedCount ?? 0} tweets (+${
        response.addedCount ?? 0
      } new saved locally)${suffix}.`,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'chrome-extension',
      scrapedCount: 0,
      addedCount: 0,
      bookmarks: currentBookmarks,
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        lastScrapedCount: 0,
        lastAddedCount: 0,
        totalStored: currentBookmarks.length,
      },
      message: `Sync error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function simulateSyncInWebDemo(
  currentBookmarks: Bookmark[]
): Promise<SyncResult> {
  await new Promise((r) => setTimeout(r, 550));

  const existingIds = new Set(currentBookmarks.map((b) => b.id));
  const unseen = SIMULATED_SYNC_POOL.filter((item) => !existingIds.has(item.id));
  const batch = unseen.slice(0, 2).map((item, idx) => ({
    ...item,
    bookmarkedAt: new Date(Date.now() - idx * 1000).toISOString(),
  }));

  const merged = [...batch, ...currentBookmarks];
  const syncMeta: SyncMeta = {
    lastSyncedAt: new Date().toISOString(),
    lastScrapedCount: batch.length > 0 ? batch.length + 6 : currentBookmarks.length,
    lastAddedCount: batch.length,
    totalStored: merged.length,
  };

  await saveBookmarks(merged);
  await saveSyncMeta(syncMeta);

  return {
    ok: true,
    mode: 'web-demo',
    scrapedCount: syncMeta.lastScrapedCount,
    addedCount: batch.length,
    bookmarks: merged,
    syncMeta,
    message:
      batch.length > 0
        ? `Quick Sync complete: +${batch.length} new bookmarks indexed locally.`
        : 'All simulated X bookmarks are already synced in your local vault (0 duplicates added).',
  };
}

export function openXBookmarksPage(): void {
  const url = 'https://x.com/i/bookmarks';
  if (isChromeExtensionRuntime()) {
    chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function openExtensionFullTab(): void {
  if (isChromeExtensionRuntime()) {
    chrome.runtime.sendMessage({ type: 'X_VAULT_OPEN_FULL_TAB' });
  }
}

export function openExtensionSidePanel(): void {
  if (isChromeExtensionRuntime()) {
    chrome.windows.getCurrent((win) => {
      chrome.runtime.sendMessage({
        type: 'X_VAULT_OPEN_SIDEPANEL',
        windowId: win?.id,
      });
    });
  }
}
