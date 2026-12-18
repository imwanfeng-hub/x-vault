import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CheckSquare,
  ExternalLink,
  Filter,
  Inbox,
  Loader2,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { AiDigestModal } from './components/AiDigestModal';
import { BookmarkCard } from './components/BookmarkCard';
import { ProModal } from './components/ProModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/Toast';
import { TopBar } from './components/TopBar';
import type { AutoTagSuggestion } from './lib/aiDigest';
import {
  openExtensionFullTab,
  openExtensionSidePanel,
  openXBookmarksPage,
  startAutoScrollSync,
  stopAutoScrollSync,
  syncBookmarksFromX,
} from './lib/chromeBridge';
import {
  exportBookmarksToFile,
  FREE_EXPORT_LIMIT,
  parseImportedBackupJson,
  PRODUCTION_FREE_EXPORT_LIMIT,
} from './lib/exporter';
import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_LICENSE_STATE,
  DEFAULT_SYNC_META,
  isChromeExtensionRuntime,
  loadAiSettings,
  loadBookmarks,
  loadLicenseState,
  loadSyncMeta,
  resetDemoBookmarks,
  saveAiSettings,
  saveBookmarks,
  STORAGE_KEYS,
} from './lib/storage';
import {
  FOLDER_LIST,
  type AiSettings,
  type AutoSyncProgress,
  type Bookmark,
  type BookmarkFolder,
  type ExportFormat,
  type FolderId,
  type LicenseState,
  type SortOption,
  type SyncMeta,
  type ToastItem,
} from './types/bookmark';

export default function App() {
  const isExtensionMode = useMemo(() => isChromeExtensionRuntime(), []);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(DEFAULT_SYNC_META);
  const [aiSettings, setAiSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [license, setLicense] = useState<LicenseState>(DEFAULT_LICENSE_STATE);

  // Filter & Sort State
  const [activeFolder, setActiveFolder] = useState<FolderId>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // UI / Modals State
  const [isSyncing, setIsSyncing] = useState(false);
  const [autoSyncProgress, setAutoSyncProgress] = useState<AutoSyncProgress | null>(null);
  const [needsBookmarksTabBanner, setNeedsBookmarksTabBanner] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      variant: ToastItem['variant'] = 'default'
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Initial Hydrate
  useEffect(() => {
    let active = true;
    Promise.all([
      loadBookmarks(),
      loadSyncMeta(),
      loadAiSettings(),
      loadLicenseState(),
    ]).then(([loadedBookmarks, loadedSync, loadedAi, loadedLicense]) => {
      if (!active) return;
      setBookmarks(loadedBookmarks);
      setSyncMeta(loadedSync);
      setAiSettings(loadedAi);
      setLicense(loadedLicense);
      setLoading(false);
    });

    // Reactive sync if content-script writes directly to chrome.storage.local
    if (isExtensionMode && chrome.storage?.onChanged) {
      const listener = (
        changes: { [key: string]: chrome.storage.StorageChange },
        areaName: string
      ) => {
        if (areaName !== 'local') return;
        if (changes[STORAGE_KEYS.BOOKMARKS]?.newValue) {
          setBookmarks(changes[STORAGE_KEYS.BOOKMARKS].newValue as Bookmark[]);
        }
        if (changes[STORAGE_KEYS.SYNC_META]?.newValue) {
          setSyncMeta(changes[STORAGE_KEYS.SYNC_META].newValue as SyncMeta);
        }
      };
      chrome.storage.onChanged.addListener(listener);

      const messageListener = (msg: { type?: string; payload?: AutoSyncProgress }) => {
        if (msg?.type === 'X_VAULT_AUTO_SYNC_PROGRESS' && msg.payload) {
          setAutoSyncProgress(msg.payload.running ? msg.payload : null);
        }
      };
      chrome.runtime?.onMessage?.addListener(messageListener);

      return () => {
        active = false;
        chrome.storage.onChanged.removeListener(listener);
        chrome.runtime?.onMessage?.removeListener(messageListener);
      };
    }

    return () => {
      active = false;
    };
  }, [isExtensionMode]);

  // Folder counts
  const folderCounts = useMemo(() => {
    const counts: Record<FolderId, number> = {
      all: bookmarks.length,
      'ai-agents': 0,
      'indie-hacking': 0,
      'design-ui': 0,
      'growth-x': 0,
      uncategorized: 0,
    };
    for (const b of bookmarks) {
      counts[b.folder] = (counts[b.folder] ?? 0) + 1;
    }
    return counts;
  }, [bookmarks]);

  // Tag cloud sorted by frequency
  const topTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bookmarks) {
      for (const tag of b.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, 18);
  }, [bookmarks]);

  // Instant full-text search + folder/tag filter + sort
  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookmarks.filter((b) => {
      if (activeFolder !== 'all' && b.folder !== activeFolder) return false;
      if (activeTag && !b.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        b.text.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q) ||
        b.authorHandle.toLowerCase().includes(q) ||
        b.note.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'engagement') {
      return [...list].sort((a, b) => {
        const scoreA =
          a.metrics.likes + a.metrics.retweets * 2 + a.metrics.bookmarks * 3;
        const scoreB =
          b.metrics.likes + b.metrics.retweets * 2 + b.metrics.bookmarks * 3;
        return scoreB - scoreA;
      });
    }

    return [...list].sort(
      (a, b) =>
        new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime()
    );
  }, [bookmarks, activeFolder, activeTag, searchQuery, sortBy]);

  // Target set for Export / AI Digest (selected if any, otherwise filtered)
  const actionTargetBookmarks = useMemo(() => {
    if (selectedIds.size > 0) {
      return bookmarks.filter((b) => selectedIds.has(b.id));
    }
    return filteredBookmarks;
  }, [bookmarks, filteredBookmarks, selectedIds]);

  const updateAndPersistBookmarks = useCallback(
    (updater: (prev: Bookmark[]) => Bookmark[]) => {
      setBookmarks((prev) => {
        const next = updater(prev);
        void saveBookmarks(next);
        return next;
      });
    },
    []
  );

  // Sync Handler (Dual-Mode)
  const handleSync = async () => {
    setIsSyncing(true);
    setNeedsBookmarksTabBanner(false);
    const result = await syncBookmarksFromX(bookmarks);
    setIsSyncing(false);

    if (result.ok) {
      setBookmarks(result.bookmarks);
      setSyncMeta(result.syncMeta);
      pushToast(
        result.mode === 'chrome-extension'
          ? 'Quick Sync Complete'
          : 'Simulated Quick Sync',
        result.message,
        'success'
      );
    } else {
      if (result.needsBookmarksTab) {
        setNeedsBookmarksTabBanner(true);
      }
      pushToast('Sync Paused', result.message, 'warning');
    }
  };

  // Auto-Scroll Collector Handler (v1.0)
  const handleStartAutoSync = async () => {
    setNeedsBookmarksTabBanner(false);
    const maxItems = license.isPro ? 2000 : 200;
    const result = await startAutoScrollSync(bookmarks, maxItems, (progress) => {
      setAutoSyncProgress(progress.running ? progress : null);
    });
    setAutoSyncProgress(null);

    if (result.ok) {
      setBookmarks(result.bookmarks);
      setSyncMeta(result.syncMeta);
      pushToast('Auto-Scroll Sync Complete', result.message, 'success');
    } else {
      if (result.needsBookmarksTab) {
        setNeedsBookmarksTabBanner(true);
      }
      pushToast('Auto-Scroll Paused', result.message, 'warning');
    }
  };

  const handleStopAutoSync = async () => {
    await stopAutoScrollSync();
    pushToast('Stopping Auto-Scroll', 'Finishing current pass and saving collected items...');
  };

  const handleImportJsonBackup = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedBackupJson(String(reader.result || ''));
      if (!parsed.ok) {
        pushToast('Import Failed', parsed.error || 'Unsupported file format.', 'error');
        return;
      }

      let added = 0;
      updateAndPersistBookmarks((prev) => {
        const map = new Map(prev.map((b) => [b.id, b]));
        for (const item of parsed.bookmarks) {
          if (!map.has(item.id)) {
            map.set(item.id, item);
            added += 1;
          }
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime()
        );
      });

      pushToast(
        'Backup Imported',
        `Loaded ${parsed.bookmarks.length} items (+${added} new merged into your local vault).`,
        'success'
      );
    };
    reader.readAsText(file);
  };

  // Export Handler
  const handleExport = (format: ExportFormat) => {
    if (actionTargetBookmarks.length === 0) {
      pushToast('Nothing to export', 'Adjust your filters or sync bookmarks first.', 'warning');
      return;
    }

    const res = exportBookmarksToFile(
      actionTargetBookmarks,
      format,
      license.isPro
    );

    if (res.truncatedByFreeTier) {
      pushToast(
        `Exported ${res.exportedCount} of ${res.totalRequested} bookmarks (Free Cap)`,
        `Demo Free limit is ${FREE_EXPORT_LIMIT} items (Prod: ${PRODUCTION_FREE_EXPORT_LIMIT}). Unlock Pro ($15) for unlimited export.`,
        'warning'
      );
      setProModalOpen(true);
    } else {
      pushToast(
        `Exported ${res.exportedCount} bookmarks`,
        `Downloaded ${res.filename}`,
        'success'
      );
    }
  };

  // Bookmark Mutations
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    filteredBookmarks.length > 0 &&
    filteredBookmarks.every((b) => selectedIds.has(b.id));

  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredBookmarks.map((b) => b.id)));
    }
  };

  const handleAddTag = (id: string, tag: string) => {
    updateAndPersistBookmarks((prev) =>
      prev.map((b) =>
        b.id === id && !b.tags.includes(tag)
          ? { ...b, tags: [...b.tags, tag] }
          : b
      )
    );
  };

  const handleRemoveTag = (id: string, tag: string) => {
    updateAndPersistBookmarks((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, tags: b.tags.filter((t) => t !== tag) } : b
      )
    );
  };

  const handleChangeFolder = (id: string, folder: BookmarkFolder) => {
    updateAndPersistBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, folder } : b))
    );
  };

  const handleUpdateNote = (id: string, note: string) => {
    updateAndPersistBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, note } : b))
    );
  };

  const handleDelete = (id: string) => {
    updateAndPersistBookmarks((prev) => prev.filter((b) => b.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    pushToast('Bookmark removed', 'Deleted from your local vault.');
  };

  const handleApplyAiSuggestions = (suggestions: AutoTagSuggestion[]) => {
    const map = new Map(suggestions.map((s) => [s.id, s]));
    updateAndPersistBookmarks((prev) =>
      prev.map((b) => {
        const s = map.get(b.id);
        if (!s) return b;
        const mergedTags = Array.from(new Set([...b.tags, ...s.tags])).slice(0, 6);
        return {
          ...b,
          folder: s.folder,
          tags: mergedTags,
        };
      })
    );
    pushToast(
      'AI Auto-Tags Applied',
      `Updated folders & tags for ${suggestions.length} bookmarks.`,
      'success'
    );
  };

  const handleSaveAiSettings = async (next: AiSettings) => {
    setAiSettings(next);
    await saveAiSettings(next);
    pushToast('BYOK Settings Saved', 'Stored locally in your browser.', 'success');
  };

  const handleResetDemo = async () => {
    const fresh = await resetDemoBookmarks();
    setBookmarks(fresh);
    setSelectedIds(new Set());
    setActiveFolder('all');
    setActiveTag(null);
    setSearchQuery('');
    pushToast('Demo Vault Restored', 'Loaded 18 curated X bookmarks.', 'success');
  };

  const activeFolderLabel =
    FOLDER_LIST.find((f) => f.id === activeFolder)?.label ?? 'All Bookmarks';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#09090b] text-zinc-100">
      {/* Left Sidebar */}
      <Sidebar
        activeFolder={activeFolder}
        activeTag={activeTag}
        folderCounts={folderCounts}
        topTags={topTags}
        syncMeta={syncMeta}
        license={license}
        isExtensionMode={isExtensionMode}
        isSyncing={isSyncing}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectFolder={setActiveFolder}
        onSelectTag={setActiveTag}
        onSync={handleSync}
        onOpenProModal={() => setProModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenFullTab={openExtensionFullTab}
        onOpenSidePanel={openExtensionSidePanel}
      />

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          isSyncing={isSyncing}
          isAutoSyncing={Boolean(autoSyncProgress?.running)}
          isExtensionMode={isExtensionMode}
          isPro={license.isPro}
          visibleCount={filteredBookmarks.length}
          selectedCount={selectedIds.size}
          onSync={handleSync}
          onStartAutoSync={handleStartAutoSync}
          onStopAutoSync={handleStopAutoSync}
          onExport={handleExport}
          onOpenAiDigest={() => setAiModalOpen(true)}
          onOpenProModal={() => setProModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {/* Scrollable Content Feed */}
        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-4">
            {/* Live Auto-Scroll Progress Banner */}
            {autoSyncProgress?.running && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-100">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <div>
                    <div className="font-semibold">
                      Auto-Scroll Collector Running · Scanned {autoSyncProgress.scannedCount} (+
                      {autoSyncProgress.addedCount} new)
                    </div>
                    <div className="text-[11px] text-indigo-300/80">
                      {autoSyncProgress.statusText} · Saved incrementally to local storage (limit{' '}
                      {autoSyncProgress.maxItems})
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleStopAutoSync}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  <Square className="h-3 w-3 fill-current" />
                  Stop
                </button>
              </div>
            )}

            {/* Helper Banner when Extension needs x.com/i/bookmarks open */}
            {needsBookmarksTabBanner && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                <span>
                  Open <strong className="font-mono">x.com/i/bookmarks</strong> in a Chrome tab so X-Vault can scrape your visible bookmarks locally.
                </span>
                <button
                  type="button"
                  onClick={openXBookmarksPage}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-amber-300"
                >
                  Open X Bookmarks
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Subheader / Active Filter & Batch Selection Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                  {activeFolderLabel}
                </h1>
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium tabular-nums text-zinc-400">
                  {filteredBookmarks.length}{' '}
                  {filteredBookmarks.length === 1 ? 'bookmark' : 'bookmarks'}
                </span>

                {activeTag && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200">
                    <Filter className="h-2.5 w-2.5" />#{activeTag}
                    <button
                      type="button"
                      onClick={() => setActiveTag(null)}
                      className="ml-0.5 hover:text-white"
                      aria-label="Clear tag filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

                {searchQuery && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-300">
                    Query: "{searchQuery}"
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="ml-0.5 text-zinc-500 hover:text-zinc-200"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>

              {/* Selection & Backup Import */}
              <div className="flex items-center gap-2">
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJsonBackup}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.07]"
                  title="Import previously exported X-Vault JSON backup"
                >
                  <Upload className="h-3 w-3 text-zinc-400" />
                  Import JSON
                </button>

                {filteredBookmarks.length > 0 && (
                  <>
                    {selectedIds.size > 0 && (
                      <span className="text-[11px] font-medium text-indigo-300">
                        {selectedIds.size} selected for Export / AI
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleSelectAllVisible}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.07]"
                    >
                      {allVisibleSelected ? (
                        <>
                          <CheckSquare className="h-3.5 w-3.5 text-indigo-400" />
                          Clear Selection
                        </>
                      ) : (
                        <>
                          <Square className="h-3.5 w-3.5 text-zinc-500" />
                          Select Visible
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Bookmarks List */}
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-36 animate-pulse rounded-xl border border-white/[0.06] bg-[#131317]"
                  />
                ))}
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#111115] px-6 py-14 text-center">
                <Inbox className="mx-auto h-8 w-8 text-zinc-600" />
                <p className="mt-3 text-sm font-medium text-zinc-200">
                  No matching bookmarks found
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Try clearing your search query or switching back to All Bookmarks.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolder('all');
                    setActiveTag(null);
                    setSearchQuery('');
                  }}
                  className="mt-4 rounded-lg border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-3 pb-10">
                {filteredBookmarks.map((bookmark) => (
                  <BookmarkCard
                    key={bookmark.id}
                    bookmark={bookmark}
                    isSelected={selectedIds.has(bookmark.id)}
                    searchQuery={searchQuery}
                    onToggleSelect={handleToggleSelect}
                    onAddTag={handleAddTag}
                    onRemoveTag={handleRemoveTag}
                    onClickTag={(tag) =>
                      setActiveTag((prev) => (prev === tag ? null : tag))
                    }
                    onChangeFolder={handleChangeFolder}
                    onUpdateNote={handleUpdateNote}
                    onDelete={handleDelete}
                    onCopied={() =>
                      pushToast('Copied as Markdown', 'Ready to paste into Obsidian or Notion.', 'success')
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <AiDigestModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        bookmarks={actionTargetBookmarks}
        aiSettings={aiSettings}
        isPro={license.isPro}
        onApplySuggestions={handleApplyAiSuggestions}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenProModal={() => {
          setAiModalOpen(false);
          setProModalOpen(true);
        }}
      />

      <ProModal
        open={proModalOpen}
        onClose={() => setProModalOpen(false)}
        license={license}
        onActivated={(next) => {
          setLicense(next);
          pushToast(
            'X-Vault Pro Unlocked!',
            'Unlimited Obsidian/Notion exports & BYOK AI Digest are now active.',
            'success'
          );
        }}
      />

      <SettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        aiSettings={aiSettings}
        license={license}
        bookmarkCount={bookmarks.length}
        isExtensionMode={isExtensionMode}
        onSaveAiSettings={handleSaveAiSettings}
        onResetDemoData={handleResetDemo}
        onLicenseChanged={(next) => {
          setLicense(next);
          pushToast('License Status Updated', `Switched back to ${next.planName} plan.`);
        }}
        onOpenProModal={() => setProModalOpen(true)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
