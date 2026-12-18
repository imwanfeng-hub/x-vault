import { useState, type FormEvent } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  activateProLicense,
  CREEM_CONFIG,
  DEMO_PRO_LICENSE_KEY,
} from '../lib/license';
import {
  FREE_EXPORT_LIMIT,
  PRODUCTION_FREE_EXPORT_LIMIT,
} from '../lib/exporter';
import type { LicenseState } from '../types/bookmark';

interface ProModalProps {
  open: boolean;
  onClose: () => void;
  license: LicenseState;
  onActivated: (nextState: LicenseState) => void;
}

export function ProModal({
  open,
  onClose,
  license,
  onActivated,
}: ProModalProps) {
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const res = await activateProLicense(keyInput);
    setSubmitting(false);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok && res.licenseState) {
      onActivated(res.licenseState);
      setTimeout(() => {
        onClose();
      }, 900);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-indigo-400/25 bg-[#111116] shadow-2xl">
        {/* Top Gradient Banner */}
        <div className="relative border-b border-white/[0.08] bg-gradient-to-br from-indigo-600/25 via-violet-600/10 to-transparent px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
            aria-label="Close Pro modal"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
            <Crown className="h-3 w-3" />
            One-Time Lifetime License · Zero Subscriptions
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              X-Vault Pro
            </h2>
            <span className="text-2xl font-extrabold text-indigo-300">
              ${CREEM_CONFIG.priceUsd}
            </span>
            <span className="text-xs text-zinc-400">USD · pay once, own forever</span>
          </div>
          <p className="mt-1 text-xs text-zinc-300">
            Turn your X bookmark graveyard into a permanent Obsidian / Notion knowledge base.
          </p>
        </div>

        <div className="space-y-5 p-6">
          {/* Feature Comparison */}
          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
              <p className="font-semibold text-zinc-300">Free Plan</p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-zinc-400">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-zinc-500" />
                  Unlimited local bookmark sync & search
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-zinc-500" />
                  Export up to {FREE_EXPORT_LIMIT} items (Prod: {PRODUCTION_FREE_EXPORT_LIMIT})
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-zinc-500" />
                  Standard Markdown & JSON
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/[0.08] p-3.5">
              <p className="flex items-center gap-1.5 font-semibold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                Pro Lifetime ($15)
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-zinc-200">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-emerald-400" />
                  Unlimited batch exports (10,000+ tweets)
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-emerald-400" />
                  Obsidian YAML Pack & Notion-ready CSV
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-emerald-400" />
                  BYOK AI Weekly Digest & Auto-Tagging
                </li>
              </ul>
            </div>
          </div>

          {/* Buy via Creem CTA */}
          <div className="flex flex-col gap-2">
            <a
              href={CREEM_CONFIG.checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-glow transition hover:brightness-110"
            >
              Buy Lifetime License via Creem (${CREEM_CONFIG.priceUsd})
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <p className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              Powered by Creem Merchant of Record · Instant License Key delivery
            </p>
          </div>

          {/* License Activation Form + Demo Key Hint */}
          <div className="rounded-xl border border-white/[0.08] bg-[#16161d] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="x-vault-license-key"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200"
              >
                <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                Already have a license key?
              </label>

              <button
                type="button"
                onClick={() => setKeyInput(DEMO_PRO_LICENSE_KEY)}
                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                Test Key: {DEMO_PRO_LICENSE_KEY} (Click to fill)
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-2.5 flex gap-2">
              <input
                id="x-vault-license-key"
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={`Enter key (e.g. ${DEMO_PRO_LICENSE_KEY})`}
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#0b0b0f] px-3 font-mono text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-400/60"
              />
              <button
                type="submit"
                disabled={submitting || license.isPro}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Activate
              </button>
            </form>

            {feedback && (
              <p
                className={`mt-2 text-[11px] font-medium ${
                  feedback.ok ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
