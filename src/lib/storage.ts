import { INITIAL_DEMO_BOOKMARKS } from '../data/mockBookmarks';
import type {
  AiSettings,
  Bookmark,
  BookmarkFolder,
  LicenseState,
  SyncMeta,
} from '../types/bookmark';

export const STORAGE_KEYS = {
  BOOKMARKS: 'x_vault_bookmarks_v1',
  SYNC_META: 'x_vault_sync_meta_v1',
  AI_SETTINGS: 'x_vault_ai_settings_v1',
  LICENSE: 'x_vault_license_v1',
} as const;

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
};

export const DEFAULT_LICENSE_STATE: LicenseState = {
  isPro: false,
  licenseKey: null,
  activatedAt: null,
  planName: 'Free',
  provider: null,
};

export const DEFAULT_SYNC_META: SyncMeta = {
  lastSyncedAt: null,
  lastScrapedCount: 0,
  lastAddedCount: 0,
  totalStored: 0,
};

export function isChromeExtensionRuntime(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.runtime !== 'undefined' &&
    Boolean(chrome.runtime.id) &&
    typeof chrome.storage !== 'undefined' &&
    Boolean(chrome.storage.local)
  );
}

async function readStore<T>(key: string): Promise<T | null> {
  if (isChromeExtensionRuntime()) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        resolve((result[key] as T) ?? null);
      });
    });
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeStore<T>(key: string, value: T): Promise<void> {
  if (isChromeExtensionRuntime()) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('[X-Vault] localStorage write failed:', err);
  }
}

export function autoCategorizeText(text: string): BookmarkFolder {
  const lower = text.toLowerCase();
  if (
    /\b(ai|llm|agent|agents|gpt|claude|deepseek|openai|anthropic|rag|prompt|mcp|cursor|model|transformer|inference|byok)\b/.test(
      lower
    )
  ) {
    return 'ai-agents';
  }
  if (
    /\b(mrr|arr|saas|indie|startup|bootstrapped|stripe|creem|revenue|shipped|mvp|pricing|side project|founder|micro-saas|solopreneur|license|paywall|freemium)\b/.test(
      lower
    )
  ) {
    return 'indie-hacking';
  }
  if (
    /\b(design|ui|ux|figma|tailwind|css|typography|animation|framer|shadcn|linear|raycast|component|aesthetic|interface|craft|dark-mode)\b/.test(
      lower
    )
  ) {
    return 'design-ui';
  }
  if (
    /\b(growth|distribution|seo|viral|newsletter|audience|copywriting|landing page|hook|thread|algorithm|conversion|marketing|launch|zero-click)\b/.test(
      lower
    )
  ) {
    return 'growth-x';
  }
  return 'uncategorized';
}

export async function loadBookmarks(): Promise<Bookmark[]> {
  const stored = await readStore<Bookmark[]>(STORAGE_KEYS.BOOKMARKS);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  // Seed 18 curated demo bookmarks on first run so both Web Demo & fresh Extension feel alive immediately
  const seeded = INITIAL_DEMO_BOOKMARKS.map((b) => ({ ...b }));
  await saveBookmarks(seeded);
  await saveSyncMeta({
    lastSyncedAt: new Date().toISOString(),
    lastScrapedCount: seeded.length,
    lastAddedCount: seeded.length,
    totalStored: seeded.length,
  });
  return seeded;
}

export async function saveBookmarks(bookmarks: Bookmark[]): Promise<void> {
  await writeStore(STORAGE_KEYS.BOOKMARKS, bookmarks);
}

export async function resetDemoBookmarks(): Promise<Bookmark[]> {
  const seeded = INITIAL_DEMO_BOOKMARKS.map((b) => ({ ...b }));
  await saveBookmarks(seeded);
  await saveSyncMeta({
    lastSyncedAt: new Date().toISOString(),
    lastScrapedCount: seeded.length,
    lastAddedCount: seeded.length,
    totalStored: seeded.length,
  });
  return seeded;
}

export async function loadSyncMeta(): Promise<SyncMeta> {
  const stored = await readStore<SyncMeta>(STORAGE_KEYS.SYNC_META);
  return stored ?? DEFAULT_SYNC_META;
}

export async function saveSyncMeta(meta: SyncMeta): Promise<void> {
  await writeStore(STORAGE_KEYS.SYNC_META, meta);
}

export async function loadAiSettings(): Promise<AiSettings> {
  // Always keep BYOK API keys strictly in local browser storage
  const stored = await readStore<AiSettings>(STORAGE_KEYS.AI_SETTINGS);
  return stored ? { ...DEFAULT_AI_SETTINGS, ...stored } : DEFAULT_AI_SETTINGS;
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  await writeStore(STORAGE_KEYS.AI_SETTINGS, settings);
}

export async function loadLicenseState(): Promise<LicenseState> {
  const stored = await readStore<LicenseState>(STORAGE_KEYS.LICENSE);
  return stored ? { ...DEFAULT_LICENSE_STATE, ...stored } : DEFAULT_LICENSE_STATE;
}

export async function saveLicenseState(state: LicenseState): Promise<void> {
  await writeStore(STORAGE_KEYS.LICENSE, state);
}
