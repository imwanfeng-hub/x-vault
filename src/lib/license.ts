import type { LicenseState } from '../types/bookmark';
import { DEFAULT_LICENSE_STATE, saveLicenseState } from './storage';

/**
 * Built-in Demo Pro Activation Key for MVP evaluation & reviewers.
 */
export const DEMO_PRO_LICENSE_KEY = 'DEMO-PRO-2026';

/**
 * Creem Merchant-of-Record Checkout & License API Configuration.
 *
 * Production Integration Guide (Creem.io — https://docs.creem.io):
 * 1. Create a $15 One-Time product ("X-Vault Pro Lifetime") in your Creem dashboard
 *    and enable "License Key Generation" on the product.
 * 2. Set VITE_CREEM_CHECKOUT_URL to your Creem hosted checkout URL.
 * 3. For Chrome Extensions (client-side), route license validation through a thin
 *    Cloudflare Worker / Vercel Edge Function proxy so your Creem API Key stays secret,
 *    OR call Creem's public validation endpoint if configured for client activation.
 *    Endpoint reference:
 *      POST https://api.creem.io/v1/licenses/validate
 *      Headers: { "x-api-key": "<CREEM_API_KEY>", "Content-Type": "application/json" }
 *      Body:    { "key": "<USER_LICENSE_KEY>", "instance_id": "<OPTIONAL_INSTANCE_ID>" }
 */
export const CREEM_CONFIG = {
  productName: 'X-Vault Pro (Lifetime)',
  priceUsd: 15,
  checkoutUrl:
    import.meta.env.VITE_CREEM_CHECKOUT_URL ||
    'https://www.creem.io/checkout/prod_x_vault_lifetime_demo',
  // Replace with your Cloudflare Worker proxy or Creem validation endpoint in production
  validateEndpoint:
    import.meta.env.VITE_CREEM_VALIDATE_ENDPOINT ||
    'https://api.creem.io/v1/licenses/validate',
  apiKey: import.meta.env.VITE_CREEM_API_KEY || '',
} as const;

export interface CreemValidationResponse {
  id: string;
  status: 'active' | 'inactive' | 'expired' | 'disabled';
  key: string;
  activation?: number;
  activation_limit?: number;
  expires_at?: string | null;
}

export interface LicenseActivationResult {
  ok: boolean;
  message: string;
  licenseState?: LicenseState;
}

/**
 * Validates and activates a Pro license key.
 * - Supports instant offline demo activation with `DEMO-PRO-2026`.
 * - Prepared for live Creem License Validation API calls when VITE_CREEM_API_KEY
 *   or a validation proxy endpoint is configured.
 */
export async function activateProLicense(
  rawKey: string
): Promise<LicenseActivationResult> {
  const normalized = rawKey.trim().toUpperCase();

  if (!normalized) {
    return {
      ok: false,
      message: 'Please enter a license key (try DEMO-PRO-2026 for instant preview).',
    };
  }

  // 1. Instant MVP Demo Key verification
  if (normalized === DEMO_PRO_LICENSE_KEY) {
    const activated: LicenseState = {
      isPro: true,
      licenseKey: normalized,
      activatedAt: new Date().toISOString(),
      planName: 'Pro Lifetime',
      provider: 'demo-key',
    };
    await saveLicenseState(activated);
    return {
      ok: true,
      message: 'X-Vault Pro Lifetime unlocked via DEMO-PRO-2026!',
      licenseState: activated,
    };
  }

  // 2. Production Creem License Validation API flow
  if (CREEM_CONFIG.apiKey || import.meta.env.VITE_CREEM_VALIDATE_ENDPOINT) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (CREEM_CONFIG.apiKey) {
        headers['x-api-key'] = CREEM_CONFIG.apiKey;
      }

      const res = await fetch(CREEM_CONFIG.validateEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          key: normalized,
          instance_name: 'X-Vault Browser Workbench',
        }),
      });

      if (!res.ok) {
        return {
          ok: false,
          message: `Creem validation rejected key (HTTP ${res.status}). Check your key or try ${DEMO_PRO_LICENSE_KEY}.`,
        };
      }

      const data = (await res.json()) as CreemValidationResponse;
      if (data.status === 'active') {
        const activated: LicenseState = {
          isPro: true,
          licenseKey: data.key || normalized,
          activatedAt: new Date().toISOString(),
          planName: 'Pro Lifetime',
          provider: 'creem',
        };
        await saveLicenseState(activated);
        return {
          ok: true,
          message: 'Creem Pro Lifetime license verified and activated!',
          licenseState: activated,
        };
      }

      return {
        ok: false,
        message: `License key status is "${data.status}". Please contact support.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: `Could not reach Creem validation endpoint (${
          err instanceof Error ? err.message : 'network error'
        }). Use ${DEMO_PRO_LICENSE_KEY} for local demo testing.`,
      };
    }
  }

  return {
    ok: false,
    message: `Invalid license key. For this MVP demo, enter ${DEMO_PRO_LICENSE_KEY} to unlock all Pro features.`,
  };
}

export async function deactivateProLicense(): Promise<LicenseState> {
  await saveLicenseState(DEFAULT_LICENSE_STATE);
  return DEFAULT_LICENSE_STATE;
}
