export type FolderId =
  | 'all'
  | 'ai-agents'
  | 'indie-hacking'
  | 'design-ui'
  | 'growth-x'
  | 'uncategorized';

export type BookmarkFolder = Exclude<FolderId, 'all'>;

export interface TweetMetrics {
  replies: number;
  retweets: number;
  likes: number;
  bookmarks: number;
}

export interface QuotedTweet {
  authorName: string;
  authorHandle: string;
  text: string;
  url?: string;
}

export interface Bookmark {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
  bookmarkedAt: string;
  url: string;
  metrics: TweetMetrics;
  mediaUrls: string[];
  hasVideo?: boolean;
  externalLinks?: string[];
  quotedTweet?: QuotedTweet;
  folder: BookmarkFolder;
  tags: string[];
  note: string;
  source?: 'demo' | 'chrome-sync' | 'simulated-sync';
}

export interface AutoSyncProgress {
  running: boolean;
  mode: 'chrome-extension' | 'web-demo';
  scannedCount: number;
  addedCount: number;
  totalCount: number;
  scrollCycles: number;
  maxItems: number;
  statusText: string;
}

export type SortOption = 'newest' | 'engagement';

export type ExportFormat = 'markdown' | 'obsidian' | 'notion-csv' | 'json';

export type AiProviderPreset = 'openai' | 'deepseek' | 'openrouter' | 'custom';

export interface AiSettings {
  provider: AiProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface SyncMeta {
  lastSyncedAt: string | null;
  lastScrapedCount: number;
  lastAddedCount: number;
  totalStored: number;
}

export interface LicenseState {
  isPro: boolean;
  licenseKey: string | null;
  activatedAt: string | null;
  planName: 'Free' | 'Pro Lifetime';
  provider: 'creem' | 'demo-key' | null;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'warning' | 'error';
}

export interface FolderMeta {
  id: FolderId;
  label: string;
  shortLabel: string;
  colorClass: string;
  dotClass: string;
}

export const FOLDER_LIST: FolderMeta[] = [
  {
    id: 'all',
    label: 'All Bookmarks',
    shortLabel: 'All',
    colorClass: 'text-zinc-200',
    dotClass: 'bg-zinc-400',
  },
  {
    id: 'ai-agents',
    label: 'AI & Agents',
    shortLabel: 'AI & Agents',
    colorClass: 'text-indigo-300',
    dotClass: 'bg-indigo-400',
  },
  {
    id: 'indie-hacking',
    label: 'Indie Hacking',
    shortLabel: 'Indie Hacking',
    colorClass: 'text-emerald-300',
    dotClass: 'bg-emerald-400',
  },
  {
    id: 'design-ui',
    label: 'Design & UI',
    shortLabel: 'Design & UI',
    colorClass: 'text-pink-300',
    dotClass: 'bg-pink-400',
  },
  {
    id: 'growth-x',
    label: 'Growth & X',
    shortLabel: 'Growth & X',
    colorClass: 'text-amber-300',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'uncategorized',
    label: 'Uncategorized',
    shortLabel: 'Uncategorized',
    colorClass: 'text-zinc-400',
    dotClass: 'bg-zinc-500',
  },
];
