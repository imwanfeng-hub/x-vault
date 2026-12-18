import { useState, type KeyboardEvent } from 'react';
import {
  Bookmark as BookmarkIcon,
  Check,
  Copy,
  ExternalLink,
  Film,
  Heart,
  Link2,
  MessageCircle,
  Plus,
  Quote,
  Repeat2,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  FOLDER_LIST,
  type Bookmark,
  type BookmarkFolder,
} from '../types/bookmark';
import { formatBookmarkAsMarkdownQuote } from '../lib/exporter';

interface BookmarkCardProps {
  bookmark: Bookmark;
  isSelected: boolean;
  searchQuery: string;
  onToggleSelect: (id: string) => void;
  onAddTag: (id: string, tag: string) => void;
  onRemoveTag: (id: string, tag: string) => void;
  onClickTag: (tag: string) => void;
  onChangeFolder: (id: string, folder: BookmarkFolder) => void;
  onUpdateNote: (id: string, note: string) => void;
  onDelete: (id: string) => void;
  onCopied: () => void;
}

const AVATAR_GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-emerald-500 to-teal-600',
  'from-sky-500 to-blue-600',
  'from-amber-500 to-orange-600',
  'from-pink-500 to-rose-600',
  'from-fuchsia-500 to-purple-600',
];

function getAvatarGradient(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) % AVATAR_GRADIENTS.length;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function renderHighlightedText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="rounded bg-indigo-500/30 px-0.5 text-indigo-100"
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function BookmarkCard({
  bookmark,
  isSelected,
  searchQuery,
  onToggleSelect,
  onAddTag,
  onRemoveTag,
  onClickTag,
  onChangeFolder,
  onUpdateNote,
  onDelete,
  onCopied,
}: BookmarkCardProps) {
  const [copied, setCopied] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagValue, setNewTagValue] = useState('');
  const [noteOpen, setNoteOpen] = useState(Boolean(bookmark.note.trim()));
  const [noteDraft, setNoteDraft] = useState(bookmark.note);
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);

  const folderMeta =
    FOLDER_LIST.find((f) => f.id === bookmark.folder) ?? FOLDER_LIST[FOLDER_LIST.length - 1];

  const handleCopyMarkdown = async () => {
    const md = formatBookmarkAsMarkdownQuote(bookmark);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      // Fallback for restricted contexts
      const ta = document.createElement('textarea');
      ta.value = md;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onCopied();
    setTimeout(() => setCopied(false), 1600);
  };

  const commitNewTag = () => {
    const cleaned = newTagValue
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .replace(/\s+/g, '-');
    if (cleaned) {
      onAddTag(bookmark.id, cleaned);
    }
    setNewTagValue('');
    setAddingTag(false);
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitNewTag();
    } else if (e.key === 'Escape') {
      setNewTagValue('');
      setAddingTag(false);
    }
  };

  const handleSaveNote = () => {
    if (noteDraft !== bookmark.note) {
      onUpdateNote(bookmark.id, noteDraft);
      setNoteSavedFlash(true);
      setTimeout(() => setNoteSavedFlash(false), 1200);
    }
  };

  const formattedDate = new Date(bookmark.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <article
      className={`group rounded-xl border transition-colors ${
        isSelected
          ? 'border-indigo-400/50 bg-[#151520]'
          : 'border-white/[0.08] bg-[#131317] hover:border-white/[0.15]'
      } p-4`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Selection checkbox */}
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(bookmark.id)}
            aria-label={`Select bookmark by ${bookmark.authorHandle}`}
            className="h-3.5 w-3.5 cursor-pointer rounded border-white/20 bg-zinc-900 accent-indigo-500"
          />

          {/* Avatar */}
          {bookmark.authorAvatar ? (
            <img
              src={bookmark.authorAvatar}
              alt={bookmark.authorName}
              className="h-8 w-8 shrink-0 rounded-full border border-white/10 object-cover"
            />
          ) : (
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getAvatarGradient(
                bookmark.authorHandle
              )} text-[11px] font-bold text-white shadow-inner`}
            >
              {getInitials(bookmark.authorName)}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="truncate text-xs font-semibold text-zinc-100">
                {renderHighlightedText(bookmark.authorName, searchQuery)}
              </span>
              <span className="truncate font-mono text-[11px] text-zinc-400">
                {renderHighlightedText(bookmark.authorHandle, searchQuery)}
              </span>
              <span className="text-[10px] text-zinc-600">·</span>
              <span className="text-[11px] tabular-nums text-zinc-500">
                {formattedDate}
              </span>
              {bookmark.source === 'simulated-sync' && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                  NEW SYNC
                </span>
              )}
              {bookmark.source === 'chrome-sync' && (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-300">
                  X LIVE
                </span>
              )}
              {bookmark.hasVideo && (
                <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300">
                  <Film className="h-2.5 w-2.5" />
                  VIDEO
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Folder Switcher Pill */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="relative flex items-center">
            <span
              className={`pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full ${folderMeta.dotClass}`}
            />
            <select
              value={bookmark.folder}
              onChange={(e) =>
                onChangeFolder(bookmark.id, e.target.value as BookmarkFolder)
              }
              aria-label="Change bookmark folder"
              className="cursor-pointer appearance-none rounded-md border border-white/[0.08] bg-white/[0.03] py-1 pl-5 pr-2.5 text-[10px] font-medium text-zinc-300 outline-none transition hover:border-white/20 focus:border-indigo-400/50"
            >
              {FOLDER_LIST.filter((f) => f.id !== 'all').map((f) => (
                <option key={f.id} value={f.id} className="bg-[#131317] text-zinc-200">
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tweet Body */}
      <div className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-zinc-300">
        {renderHighlightedText(bookmark.text, searchQuery)}
      </div>

      {/* Quoted Tweet Block */}
      {bookmark.quotedTweet && (
        <div className="mt-3 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Quote className="h-3 w-3 text-indigo-400" />
            <span className="font-semibold text-zinc-200">
              {bookmark.quotedTweet.authorName}
            </span>
            <span className="font-mono text-zinc-500">
              {bookmark.quotedTweet.authorHandle}
            </span>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-zinc-400">
            {bookmark.quotedTweet.text}
          </p>
        </div>
      )}

      {/* External Links */}
      {bookmark.externalLinks && bookmark.externalLinks.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {bookmark.externalLinks.map((link) => (
            <a
              key={link}
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-indigo-400/20 bg-indigo-500/[0.06] px-2 py-0.5 text-[11px] text-indigo-300 hover:bg-indigo-500/15"
            >
              <Link2 className="h-3 w-3 shrink-0" />
              <span className="truncate">{link.replace(/^https?:\/\//, '')}</span>
            </a>
          ))}
        </div>
      )}

      {/* Media Preview */}
      {bookmark.mediaUrls.length > 0 && (
        <div
          className={`mt-3 grid gap-2 ${
            bookmark.mediaUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {bookmark.mediaUrls.map((url, idx) => (
            <div
              key={`${bookmark.id}-media-${idx}`}
              className="overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-950"
            >
              <img
                src={url}
                alt={`Attachment ${idx + 1} by ${bookmark.authorHandle}`}
                className="max-h-60 w-full object-cover"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      )}

      {/* Tags Row */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {bookmark.tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-zinc-300"
          >
            <button
              type="button"
              onClick={() => onClickTag(tag)}
              className="hover:text-indigo-300"
            >
              #{renderHighlightedText(tag, searchQuery)}
            </button>
            <button
              type="button"
              onClick={() => onRemoveTag(bookmark.id, tag)}
              className="text-zinc-500 hover:text-rose-400"
              aria-label={`Remove tag ${tag}`}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}

        {addingTag ? (
          <input
            type="text"
            autoFocus
            value={newTagValue}
            onChange={(e) => setNewTagValue(e.target.value)}
            onKeyDown={handleTagKeyDown}
            onBlur={commitNewTag}
            placeholder="tag-name"
            className="h-6 w-28 rounded-md border border-indigo-400/50 bg-zinc-950 px-2 text-[11px] text-zinc-100 outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAddingTag(true)}
            className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-white/15 px-2 py-0.5 text-[10px] font-medium text-zinc-400 transition hover:border-indigo-400/40 hover:text-indigo-300"
          >
            <Plus className="h-2.5 w-2.5" />
            Tag
          </button>
        )}
      </div>

      {/* Personal Note Editor */}
      {noteOpen && (
        <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-500/[0.05] p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
              <StickyNote className="h-3 w-3" />
              Personal Note
            </span>
            <span className="text-[10px] text-zinc-500">
              {noteSavedFlash ? (
                <span className="text-emerald-400">Saved locally</span>
              ) : (
                'Auto-saves on blur'
              )}
            </span>
          </div>
          <textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onBlur={handleSaveNote}
            rows={2}
            placeholder="Write your takeaway, action item, or Obsidian reference..."
            className="w-full resize-none bg-transparent text-xs leading-relaxed text-zinc-200 placeholder-zinc-500 outline-none"
          />
        </div>
      )}

      {/* Footer: Metrics + Quick Actions */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
        {/* Metrics */}
        <div className="flex items-center gap-3.5 text-[11px] tabular-nums text-zinc-500">
          <span className="inline-flex items-center gap-1" title="Replies">
            <MessageCircle className="h-3 w-3" />
            {formatCompact(bookmark.metrics.replies)}
          </span>
          <span className="inline-flex items-center gap-1" title="Retweets">
            <Repeat2 className="h-3.5 w-3.5" />
            {formatCompact(bookmark.metrics.retweets)}
          </span>
          <span className="inline-flex items-center gap-1" title="Likes">
            <Heart className="h-3 w-3" />
            {formatCompact(bookmark.metrics.likes)}
          </span>
          <span className="inline-flex items-center gap-1 text-indigo-400/80" title="Bookmarks">
            <BookmarkIcon className="h-3 w-3" />
            {formatCompact(bookmark.metrics.bookmarks)}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setNoteOpen((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition ${
              noteOpen || bookmark.note.trim()
                ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/20'
                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
            }`}
          >
            <StickyNote className="h-3 w-3" />
            Note
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex h-7 w-[92px] items-center justify-center gap-1 rounded-md text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy MD</span>
              </>
            )}
          </button>

          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="hidden sm:inline">Original</span>
          </a>

          <button
            type="button"
            onClick={() => onDelete(bookmark.id)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
            title="Delete bookmark from local vault"
            aria-label="Delete bookmark"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
