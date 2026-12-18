import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Crown,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
} from 'lucide-react';
import {
  FREE_EXPORT_LIMIT,
  PRODUCTION_FREE_EXPORT_LIMIT,
} from '../lib/exporter';
import type { ExportFormat } from '../types/bookmark';

interface ExportMenuProps {
  targetCount: number;
  selectedCount: number;
  isPro: boolean;
  onExport: (format: ExportFormat) => void;
  onOpenProModal: () => void;
}

export function ExportMenu({
  targetCount,
  selectedCount,
  isPro,
  onExport,
  onOpenProModal,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleSelect = (format: ExportFormat, proExclusive: boolean) => {
    setOpen(false);
    if (proExclusive && !isPro) {
      onOpenProModal();
      return;
    }
    onExport(format);
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#16161c] px-2.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-[#1e1e26]"
      >
        <Download className="h-3.5 w-3.5 text-zinc-400" />
        <span>Export</span>
        {selectedCount > 0 && (
          <span className="rounded bg-indigo-500/20 px-1.5 py-0.2 text-[10px] font-semibold tabular-nums text-indigo-300">
            {selectedCount}
          </span>
        )}
        <ChevronDown className="h-3 w-3 text-zinc-500" />
      </button>

      {open && (
        <div className="vault-glass absolute right-0 top-10 z-40 w-72 rounded-xl border border-white/10 p-1.5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-2">
            <div>
              <p className="text-[11px] font-semibold text-zinc-200">
                Export {selectedCount > 0 ? `${selectedCount} Selected` : `${targetCount} Visible`}
              </p>
              <p className="text-[10px] text-zinc-500">
                {isPro
                  ? 'Pro Lifetime active — Unlimited export'
                  : `Free demo cap: ${FREE_EXPORT_LIMIT} items (Prod: ${PRODUCTION_FREE_EXPORT_LIMIT})`}
              </p>
            </div>
            {isPro ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <Crown className="h-2.5 w-2.5" /> PRO
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenProModal();
                }}
                className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30"
              >
                Unlock All
              </button>
            )}
          </div>

          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              onClick={() => handleSelect('markdown', false)}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06]"
            >
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-100">
                    Markdown (.md)
                  </span>
                  {!isPro && (
                    <span className="text-[10px] tabular-nums text-zinc-500">
                      Max {FREE_EXPORT_LIMIT}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Clean readable document with quotes & notes
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelect('obsidian', true)}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06]"
            >
              <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-100">
                    Obsidian Vault Pack (.md)
                  </span>
                  {!isPro ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300">
                      <Lock className="h-2.5 w-2.5" /> PRO
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-400">YAML</span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  YAML frontmatter, Dataview fields & [[wikilinks]]
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelect('notion-csv', true)}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06]"
            >
              <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-100">
                    Notion-ready CSV (.csv)
                  </span>
                  {!isPro ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300">
                      <Lock className="h-2.5 w-2.5" /> PRO
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-400">UTF-8</span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Direct 1-click import into Notion Databases
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelect('json', false)}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.06]"
            >
              <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-100">
                    Full Backup JSON (.json)
                  </span>
                  {!isPro && (
                    <span className="text-[10px] tabular-nums text-zinc-500">
                      Max {FREE_EXPORT_LIMIT}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Structured local archive with metrics & notes
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
