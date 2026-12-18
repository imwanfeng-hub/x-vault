import { useEffect, useRef } from 'react';
import {
  ArrowDownWideNarrow,
  Layers,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { ExportFormat, SortOption } from '../types/bookmark';
import { ExportMenu } from './ExportMenu';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  isSyncing: boolean;
  isAutoSyncing: boolean;
  isExtensionMode: boolean;
  isPro: boolean;
  visibleCount: number;
  selectedCount: number;
  onSync: () => void;
  onStartAutoSync: () => void;
  onStopAutoSync: () => void;
  onExport: (format: ExportFormat) => void;
  onOpenAiDigest: () => void;
  onOpenProModal: () => void;
  onOpenSettings: () => void;
  onOpenMobileSidebar: () => void;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  isSyncing,
  isAutoSyncing,
  isExtensionMode,
  isPro,
  visibleCount,
  selectedCount,
  onSync,
  onStartAutoSync,
  onStopAutoSync,
  onExport,
  onOpenAiDigest,
  onOpenProModal,
  onOpenSettings,
  onOpenMobileSidebar,
}: TopBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((event.key === '/' && !isTypingField) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-white/[0.08] bg-[#09090b]/90 px-4 py-2.5 backdrop-blur-md">
      {/* Mobile Sidebar Trigger */}
      <button
        type="button"
        onClick={onOpenMobileSidebar}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#131317] text-zinc-300 hover:bg-[#1c1c24] md:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Instant Full-Text Search Input */}
      <div className="relative min-w-[200px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Instant full-text search: content, @handle, tags, notes..."
          className="h-8 w-full rounded-lg border border-white/10 bg-[#131317] pl-8 pr-14 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-indigo-400/60 focus:bg-[#16161d] focus:ring-1 focus:ring-indigo-500/30"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline-block">
            /
          </kbd>
        )}
      </div>

      {/* Controls Group */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Sort Switch */}
        <div className="inline-flex h-8 items-center rounded-lg border border-white/10 bg-[#131317] p-0.5">
          <button
            type="button"
            onClick={() => onSortChange('newest')}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
              sortBy === 'newest'
                ? 'bg-white/10 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Newest
          </button>
          <button
            type="button"
            onClick={() => onSortChange('engagement')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              sortBy === 'engagement'
                ? 'bg-white/10 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ArrowDownWideNarrow className="h-3 w-3" />
            Top Engaged
          </button>
        </div>

        {/* Quick Sync from X Button */}
        <button
          type="button"
          onClick={onSync}
          disabled={isSyncing || isAutoSyncing}
          title={
            isExtensionMode
              ? 'Quick Sync: scrape currently visible bookmarks on x.com/i/bookmarks'
              : 'Web Demo Mode: simulate quick scraping 2 new bookmarks'
          }
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#131317] px-2.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-[#1a1a22] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span className="hidden xl:inline">
            {isSyncing ? 'Syncing...' : 'Quick Sync'}
          </span>
        </button>

        {/* Auto-Scroll Full Collector Button */}
        {isAutoSyncing ? (
          <button
            type="button"
            onClick={onStopAutoSync}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop Sync</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartAutoSync}
            disabled={isSyncing}
            title={
              isExtensionMode
                ? 'Auto-Scroll Collector: smoothly scroll x.com/i/bookmarks & capture up to 500 bookmarks with dedupe'
                : 'Web Demo Mode: simulate multi-pass Auto-Scroll collection'
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-2.5 text-xs font-medium text-indigo-200 transition hover:border-indigo-400/55 hover:bg-indigo-500/25 disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Auto-Scroll Sync</span>
            <span className="sm:hidden">Auto</span>
          </button>
        )}

        {/* Export Dropdown */}
        <ExportMenu
          targetCount={visibleCount}
          selectedCount={selectedCount}
          isPro={isPro}
          onExport={onExport}
          onOpenProModal={onOpenProModal}
        />

        {/* AI Digest (BYOK) */}
        <button
          type="button"
          onClick={onOpenAiDigest}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-3 text-xs font-semibold text-white shadow-glow transition hover:brightness-110"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">AI Digest (BYOK)</span>
          <span className="lg:hidden">AI Digest</span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#131317] text-zinc-400 transition hover:border-white/20 hover:text-zinc-100"
          title="BYOK Settings & Local Vault Controls"
          aria-label="Open Settings"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
