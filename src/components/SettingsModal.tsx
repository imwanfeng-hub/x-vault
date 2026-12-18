import { useState } from 'react';
import {
  Check,
  Chrome,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AI_PROVIDER_PRESETS } from '../lib/aiDigest';
import { deactivateProLicense } from '../lib/license';
import type {
  AiProviderPreset,
  AiSettings,
  LicenseState,
} from '../types/bookmark';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  aiSettings: AiSettings;
  license: LicenseState;
  bookmarkCount: number;
  isExtensionMode: boolean;
  onSaveAiSettings: (next: AiSettings) => void;
  onResetDemoData: () => void;
  onLicenseChanged: (next: LicenseState) => void;
  onOpenProModal: () => void;
}

export function SettingsModal({
  open,
  onClose,
  aiSettings,
  license,
  bookmarkCount,
  isExtensionMode,
  onSaveAiSettings,
  onResetDemoData,
  onLicenseChanged,
  onOpenProModal,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AiSettings>(aiSettings);
  const [showKey, setShowKey] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  if (!open) return null;

  const handleSelectProvider = (provider: AiProviderPreset) => {
    const preset = AI_PROVIDER_PRESETS[provider];
    setDraft((prev) => ({
      ...prev,
      provider,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
    }));
  };

  const handleSave = () => {
    onSaveAiSettings(draft);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  };

  const handleDeactivateLicense = async () => {
    const reset = await deactivateProLicense();
    onLicenseChanged(reset);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111116] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Vault Settings & BYOK Configuration
            </h2>
            <p className="text-xs text-zinc-400">
              100% local privacy — keys and bookmarks never leave your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
            aria-label="Close Settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* BYOK Section */}
          <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#16161d] p-4">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                BYOK AI Provider (OpenAI-Compatible)
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                <ShieldCheck className="h-3 w-3" /> Stored locally only
              </span>
            </div>

            {/* Provider Preset Pills */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(Object.keys(AI_PROVIDER_PRESETS) as AiProviderPreset[]).map(
                (providerKey) => {
                  const active = draft.provider === providerKey;
                  return (
                    <button
                      key={providerKey}
                      type="button"
                      onClick={() => handleSelectProvider(providerKey)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                          : 'border-white/[0.08] bg-[#101015] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      }`}
                    >
                      {AI_PROVIDER_PRESETS[providerKey].label}
                    </button>
                  );
                }
              )}
            </div>
            <p className="text-[11px] text-zinc-500">
              {AI_PROVIDER_PRESETS[draft.provider].hint}
            </p>

            {/* Base URL */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                API Base URL
              </label>
              <input
                type="text"
                value={draft.baseUrl}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))
                }
                placeholder="https://api.openai.com/v1"
                className="h-8 w-full rounded-lg border border-white/10 bg-[#0b0b0f] px-3 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-400/60"
              />
            </div>

            {/* Model */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Model Name
              </label>
              <input
                type="text"
                value={draft.model}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, model: e.target.value }))
                }
                placeholder="gpt-4o-mini / deepseek-chat"
                className="h-8 w-full rounded-lg border border-white/10 bg-[#0b0b0f] px-3 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-400/60"
              />
            </div>

            {/* API Key */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={draft.apiKey}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, apiKey: e.target.value }))
                  }
                  placeholder="sk-..."
                  className="h-8 w-full rounded-lg border border-white/10 bg-[#0b0b0f] pl-3 pr-9 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-400/60"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                  aria-label="Toggle API key visibility"
                >
                  {showKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400"
              >
                {savedFlash ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Saved Locally
                  </>
                ) : (
                  'Save BYOK Settings'
                )}
              </button>
            </div>
          </section>

          {/* License Status */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#16161d] p-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <Crown
                  className={`h-3.5 w-3.5 ${
                    license.isPro ? 'text-emerald-400' : 'text-zinc-500'
                  }`}
                />
                Plan: {license.planName}
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                {license.isPro
                  ? `Activated with ${license.licenseKey} (${license.provider})`
                  : 'Free tier active. Test Pro anytime with DEMO-PRO-2026.'}
              </p>
            </div>
            {license.isPro ? (
              <button
                type="button"
                onClick={handleDeactivateLicense}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08]"
              >
                Reset to Free (Test Paywall)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProModal();
                }}
                className="rounded-lg bg-indigo-500/20 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
              >
                Unlock Pro ($15)
              </button>
            )}
          </section>

          {/* Local Storage & Chrome Extension Info */}
          <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#16161d] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <Chrome className="h-3.5 w-3.5 text-sky-400" />
                Runtime:{' '}
                {isExtensionMode
                  ? 'Chrome Extension (chrome.storage.local)'
                  : 'Web Demo Workbench (localStorage)'}
              </div>
              <span className="text-[11px] tabular-nums text-zinc-400">
                {bookmarkCount} bookmarks stored
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Run <code className="rounded bg-black/40 px-1 py-0.5 font-mono text-zinc-200">npm run build</code>{' '}
              and load <code className="rounded bg-black/40 px-1 py-0.5 font-mono text-zinc-200">dist/</code> in{' '}
              <code className="rounded bg-black/40 px-1 py-0.5 font-mono text-zinc-200">chrome://extensions</code>{' '}
              (Developer Mode → Load unpacked) to scrape live bookmarks directly from{' '}
              <span className="text-zinc-200">x.com/i/bookmarks</span>.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onResetDemoData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset to 18 Demo Bookmarks
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
