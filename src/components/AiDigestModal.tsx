import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  KeyRound,
  Loader2,
  Lock,
  Sparkles,
  Tags,
  Wand2,
  X,
} from 'lucide-react';
import {
  generateLiveByokDigest,
  generateMockAiDigest,
  type AutoTagSuggestion,
  type DigestResult,
} from '../lib/aiDigest';
import type { AiSettings, Bookmark } from '../types/bookmark';

interface AiDigestModalProps {
  open: boolean;
  onClose: () => void;
  bookmarks: Bookmark[];
  aiSettings: AiSettings;
  isPro: boolean;
  onApplySuggestions: (suggestions: AutoTagSuggestion[]) => void;
  onOpenSettings: () => void;
  onOpenProModal: () => void;
}

export function AiDigestModal({
  open,
  onClose,
  bookmarks,
  aiSettings,
  isPro,
  onApplySuggestions,
  onOpenSettings,
  onOpenProModal,
}: AiDigestModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DigestResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedTags, setAppliedTags] = useState(false);

  if (!open) return null;

  const hasApiKey = Boolean(aiSettings.apiKey.trim());

  const runLiveDigest = async () => {
    if (!isPro) {
      onOpenProModal();
      return;
    }
    setLoading(true);
    setError(null);
    setAppliedTags(false);
    try {
      const res = await generateLiveByokDigest(bookmarks, aiSettings);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const runMockPreview = async () => {
    setLoading(true);
    setError(null);
    setAppliedTags(false);
    try {
      const res = await generateMockAiDigest(bookmarks);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyDigest = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadDigest = () => {
    if (!result) return;
    const blob = new Blob([result.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `x-vault-ai-digest-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleApplyTags = () => {
    if (!result) return;
    if (!isPro) {
      onOpenProModal();
      return;
    }
    onApplySuggestions(result.suggestions);
    setAppliedTags(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111116] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-100">
                  BYOK AI Weekly Digest & Auto-Tagger
                </h2>
                {isPro ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <Crown className="h-2.5 w-2.5" /> PRO
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    <Lock className="h-2.5 w-2.5" /> PRO FEATURE
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Direct browser-to-LLM synthesis on{' '}
                <span className="font-semibold text-zinc-200">{bookmarks.length}</span>{' '}
                target bookmarks · 0 backend server fees
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
            aria-label="Close AI Digest"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* BYOK Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#16161d] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <KeyRound
                className={`h-4 w-4 ${hasApiKey ? 'text-emerald-400' : 'text-zinc-500'}`}
              />
              <div>
                <p className="text-xs font-medium text-zinc-200">
                  {hasApiKey
                    ? `BYOK Ready: ${aiSettings.provider.toUpperCase()} (${aiSettings.model})`
                    : 'No API Key configured yet (Local-Only)'}
                </p>
                <p className="font-mono text-[10px] text-zinc-500">
                  Endpoint: {aiSettings.baseUrl}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
            >
              Configure BYOK Key
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={runLiveDigest}
              disabled={loading || bookmarks.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-glow transition hover:brightness-110 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isPro ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {isPro
                ? 'Generate Live BYOK Digest'
                : 'Unlock Pro to Run Live BYOK API'}
            </button>

            <button
              type="button"
              onClick={runMockPreview}
              disabled={loading || bookmarks.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Mock AI Preview (No Key Needed)
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Output Area */}
          {result ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      result.mode === 'live-byok'
                        ? 'bg-indigo-500/20 text-indigo-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {result.mode === 'live-byok' ? 'Live BYOK' : 'Mock AI Preview'}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {result.modelUsed} · {result.analyzedCount} bookmarks
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyDigest}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Markdown
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDigest}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08]"
                  >
                    <Download className="h-3 w-3" /> Save .md
                  </button>
                </div>
              </div>

              {/* Markdown Output Box */}
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-[#0a0a0d] p-4 font-mono text-xs leading-relaxed text-zinc-200">
                {result.markdown}
              </pre>

              {/* Suggested Auto-Tags Apply Bar */}
              {result.suggestions.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Tags className="h-4 w-4 text-indigo-400" />
                    <div>
                      <p className="text-xs font-semibold text-indigo-100">
                        {result.suggestions.length} Auto-Tag & Folder Suggestions Ready
                      </p>
                      <p className="text-[11px] text-indigo-200/70">
                        Enrich your local bookmarks with structured folders and search tags in 1 click.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyTags}
                    disabled={appliedTags}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:bg-emerald-600"
                  >
                    {appliedTags ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Applied to Vault
                      </>
                    ) : isPro ? (
                      'Apply Auto-Tags'
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> Unlock Pro to Apply
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-indigo-400/70" />
              <p className="mt-2.5 text-sm font-medium text-zinc-200">
                Turn raw X bookmarks into a structured Weekly Knowledge Digest
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-zinc-400">
                Click <strong className="text-emerald-300">Mock AI Preview</strong> right now to inspect a generated synthesis with zero API key, or connect OpenAI / DeepSeek / OpenRouter in Settings for live BYOK runs.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
