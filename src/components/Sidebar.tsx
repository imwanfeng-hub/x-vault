import {
  Bookmark as BookmarkIcon,
  Bot,
  Crown,
  ExternalLink,
  Folder,
  Hash,
  PanelRightOpen,
  RefreshCw,
  Rocket,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Palette,
  Inbox,
  X,
} from 'lucide-react';
import {
  FOLDER_LIST,
  type FolderId,
  type LicenseState,
  type SyncMeta,
} from '../types/bookmark';

interface SidebarProps {
  activeFolder: FolderId;
  activeTag: string | null;
  folderCounts: Record<FolderId, number>;
  topTags: Array<{ tag: string; count: number }>;
  syncMeta: SyncMeta;
  license: LicenseState;
  isExtensionMode: boolean;
  isSyncing: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectFolder: (folder: FolderId) => void;
  onSelectTag: (tag: string | null) => void;
  onSync: () => void;
  onOpenProModal: () => void;
  onOpenSettings: () => void;
  onOpenFullTab: () => void;
  onOpenSidePanel: () => void;
}

function getFolderIcon(id: FolderId) {
  switch (id) {
    case 'all':
      return <BookmarkIcon className="h-3.5 w-3.5" />;
    case 'ai-agents':
      return <Bot className="h-3.5 w-3.5" />;
    case 'indie-hacking':
      return <Rocket className="h-3.5 w-3.5" />;
    case 'design-ui':
      return <Palette className="h-3.5 w-3.5" />;
    case 'growth-x':
      return <TrendingUp className="h-3.5 w-3.5" />;
    case 'uncategorized':
      return <Inbox className="h-3.5 w-3.5" />;
    default:
      return <Folder className="h-3.5 w-3.5" />;
  }
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function Sidebar({
  activeFolder,
  activeTag,
  folderCounts,
  topTags,
  syncMeta,
  license,
  isExtensionMode,
  isSyncing,
  mobileOpen,
  onCloseMobile,
  onSelectFolder,
  onSelectTag,
  onSync,
  onOpenProModal,
  onOpenSettings,
  onOpenFullTab,
  onOpenSidePanel,
}: SidebarProps) {
  const sidebarContent = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#0d0d10]">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-400/30 bg-gradient-to-br from-indigo-500/30 via-indigo-600/20 to-zinc-900 shadow-inner">
            <span className="text-xs font-black tracking-tighter text-white">X</span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-zinc-100">
                X-Vault
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                  isExtensionMode
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-indigo-500/15 text-indigo-300'
                }`}
              >
                {isExtensionMode ? 'MV3 Ext' : 'Web Demo'}
              </span>
            </div>
            <p className="text-[10px] text-zinc-500">Local-First Knowledge Base</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1 text-zinc-500 hover:bg-white/5 hover:text-zinc-300 md:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Extension Quick Window Controls */}
      {isExtensionMode && (
        <div className="flex items-center gap-1.5 border-b border-white/[0.06] px-3 py-2">
          <button
            type="button"
            onClick={onOpenFullTab}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-white/[0.07]"
          >
            <ExternalLink className="h-3 w-3" />
            Full Tab
          </button>
          <button
            type="button"
            onClick={onOpenSidePanel}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-white/[0.07]"
          >
            <PanelRightOpen className="h-3 w-3" />
            Side Panel
          </button>
        </div>
      )}

      {/* Scrollable Navigation */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-3.5">
        {/* Folders */}
        <div>
          <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Library
          </p>
          <nav className="space-y-0.5">
            {FOLDER_LIST.map((folder) => {
              const isActive = activeFolder === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    onSelectFolder(folder.id);
                    onCloseMobile();
                  }}
                  className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                    isActive
                      ? 'bg-white/[0.08] font-medium text-zinc-100'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className={isActive ? folder.colorClass : 'text-zinc-500 group-hover:text-zinc-300'}>
                      {getFolderIcon(folder.id)}
                    </span>
                    <span className="truncate">{folder.label}</span>
                  </span>
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 text-[10px] tabular-nums ${
                      isActive
                        ? 'bg-white/10 text-zinc-200'
                        : 'text-zinc-500 group-hover:text-zinc-400'
                    }`}
                  >
                    {folderCounts[folder.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tag Cloud */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Tag Cloud
            </p>
            {activeTag && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="text-[10px] font-medium text-indigo-400 hover:text-indigo-300"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 px-1">
            {topTags.map(({ tag, count }) => {
              const selected = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSelectTag(selected ? null : tag);
                    onCloseMobile();
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition ${
                    selected
                      ? 'border-indigo-400/50 bg-indigo-500/20 font-medium text-indigo-200'
                      : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                  }`}
                >
                  <Hash className="h-2.5 w-2.5 opacity-60" />
                  <span>{tag}</span>
                  <span className="text-[9px] tabular-nums opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Cards: Sync Status + Pro Upgrade */}
      <div className="space-y-2.5 border-t border-white/[0.06] p-3">
        {/* Local Sync Status Card */}
        <div className="rounded-xl border border-white/[0.07] bg-[#131317] p-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              100% Local Vault
            </span>
            <span className="text-[10px] tabular-nums text-zinc-500">
              {folderCounts.all} saved
            </span>
          </div>
          <p className="mt-1 text-[10px] text-zinc-500">
            Last sync: {formatRelativeTime(syncMeta.lastSyncedAt)}
          </p>
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.08] disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 text-indigo-400 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing
              ? 'Syncing...'
              : isExtensionMode
                ? 'Sync Active X Tab'
                : 'Simulate X Sync'}
          </button>
        </div>

        {/* Pro Upgrade / Active Card */}
        {license.isPro ? (
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Crown className="h-3.5 w-3.5" />
                Pro Lifetime Active
              </div>
              <p className="truncate font-mono text-[10px] text-emerald-400/70">
                {license.licenseKey}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              title="Settings & License"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenProModal}
            className="group w-full rounded-xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/20 via-indigo-500/10 to-transparent p-3 text-left transition hover:border-indigo-400/50 hover:from-indigo-500/25"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                Unlock Pro ($15)
              </span>
              <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-200">
                One-Time
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-zinc-400">
              Unlimited Obsidian/Notion export + BYOK AI Digest.
            </p>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden h-full md:block">{sidebarContent}</div>

      {/* Mobile / Narrow Side-Panel drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
