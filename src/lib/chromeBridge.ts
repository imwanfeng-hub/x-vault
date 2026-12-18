import { SIMULATED_SYNC_POOL } from '../data/mockBookmarks';
import type { Bookmark, SyncMeta } from '../types/bookmark';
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

/**
 * Triggers bookmark sync:
 * - In Chrome Extension runtime: queries active tab on x.com/i/bookmarks and invokes content-script.js
 * - In Web Demo runtime: pulls fresh realistic bookmarks from SIMULATED_SYNC_POOL with dedupe
 */
export async function syncBookmarksFromX(
  currentBookmarks: Bookmark[]
): Promise<SyncResult> {
  if (isChromeExtensionRuntime()) {
    return syncViaChromeExtension(currentBookmarks);
  }
  return simulateSyncInWebDemo(currentBookmarks);
}

async function syncViaChromeExtension(
  currentBookmarks: Bookmark[]
): Promise<SyncResult> {
  try {
    const tabs = await new Promise<chrome.tabs.Tab[]>((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (result) =>
        resolve(result || [])
      );
    });

    let targetTab = tabs.find(
      (t) =>
        t.url &&
        (t.url.startsWith('https://x.com/i/bookmarks') ||
          t.url.startsWith('https://twitter.com/i/bookmarks'))
    );

    // If user opened X-Vault in a full tab, check all open tabs for x.com/i/bookmarks
    if (!targetTab) {
      const allXTabs = await new Promise<chrome.tabs.Tab[]>((resolve) => {
        chrome.tabs.query(
          { url: ['https://x.com/i/bookmarks*', 'https://twitter.com/i/bookmarks*'] },
          (result) => resolve(result || [])
        );
      });
      targetTab = allXTabs[0];
    }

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
          'Open https://x.com/i/bookmarks in a tab first, scroll through your bookmarks, then click Sync from X.',
        needsBookmarksTab: true,
      };
    }

    const response = await new Promise<{
      ok?: boolean;
      scrapedCount?: number;
      addedCount?: number;
      bookmarks?: Bookmark[];
      syncMeta?: SyncMeta;
    } | null>((resolve) => {
      chrome.tabs.sendMessage(
        targetTab!.id!,
        { type: 'X_VAULT_SCRAPE_BOOKMARKS' },
        (res) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(res || null);
        }
      );
    });

    if (!response || !response.ok || !Array.isArray(response.bookmarks)) {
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
          'Could not reach X-Vault content script. Refresh your x.com/i/bookmarks tab and click Sync again.',
      };
    }

    const meta: SyncMeta = response.syncMeta ?? {
      lastSyncedAt: new Date().toISOString(),
      lastScrapedCount: response.scrapedCount ?? 0,
      lastAddedCount: response.addedCount ?? 0,
      totalStored: response.bookmarks.length,
    };

    return {
      ok: true,
      mode: 'chrome-extension',
      scrapedCount: response.scrapedCount ?? 0,
      addedCount: response.addedCount ?? 0,
      bookmarks: response.bookmarks,
      syncMeta: meta,
      message: `Scraped ${response.scrapedCount ?? 0} visible tweets (+${
        response.addedCount ?? 0
      } new saved to chrome.storage.local).`,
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
  // Subtle realistic delay to reflect DOM scraping + local indexing
  await new Promise((r) => setTimeout(r, 650));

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
        ? `Simulated X Bookmarks sync: +${batch.length} new bookmarks indexed locally.`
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
