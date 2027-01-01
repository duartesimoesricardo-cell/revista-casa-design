const COOKIE_CONSENT_KEY = 'casa_design_cookie_consent_v1';
const DEFAULT_GA_MEASUREMENT_ID = 'G-RBHP2H96KJ';

export const ANALYTICS_MEASUREMENT_ID: string =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_GA_MEASUREMENT_ID === 'string' &&
    import.meta.env.VITE_GA_MEASUREMENT_ID.trim()) ||
  DEFAULT_GA_MEASUREMENT_ID;

export interface CookieConsentState {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

let gtagLoaded = false;

function clearCookieEverywhere(name: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const expired = 'Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax';
  document.cookie = `${name}=; ${expired}`;

  const parts = window.location.hostname.split('.');
  for (let i = 0; i < parts.length - 1; i += 1) {
    const domain = parts.slice(i).join('.');
    if (domain.includes('.')) {
      document.cookie = `${name}=; ${expired}; Domain=.${domain}`;
      document.cookie = `${name}=; ${expired}; Domain=${domain}`;
    }
  }
}

export function clearAnalyticsCookies(): void {
  if (typeof document === 'undefined') return;
  const rawCookies = document.cookie ? document.cookie.split(';') : [];
  for (const entry of rawCookies) {
    const eqIndex = entry.indexOf('=');
    const name = (eqIndex === -1 ? entry : entry.slice(0, eqIndex)).trim();
    if (name === '_ga' || name === '_gid' || name.startsWith('_ga_') || name.startsWith('_gat')) {
      clearCookieEverywhere(name);
    }
  }
}

function isValidMeasurementId(id: string): boolean {
  return /^G-[A-Z0-9]{4,20}$/i.test(id);
}

function loadGoogleAnalytics(): void {
  if (gtagLoaded || typeof window === 'undefined') return;
  if (!isValidMeasurementId(ANALYTICS_MEASUREMENT_ID)) return;
  gtagLoaded = true;

  window[`ga-disable-${ANALYTICS_MEASUREMENT_ID}`] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  // Consent Mode v2: default everything to denied before explicit opt-in update
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  });
  window.gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('js', new Date());
  window.gtag('config', ANALYTICS_MEASUREMENT_ID, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ANALYTICS_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
}

export function applyAnalyticsConsent(analyticsAllowed: boolean): void {
  if (typeof window === 'undefined') return;

  if (analyticsAllowed) {
    window[`ga-disable-${ANALYTICS_MEASUREMENT_ID}`] = false;
    loadGoogleAnalytics();
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    }
    return;
  }

  window[`ga-disable-${ANALYTICS_MEASUREMENT_ID}`] = true;
  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }
  clearAnalyticsCookies();
}

export function getSavedCookieConsent(): CookieConsentState | null {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function persistCookieConsent(analyticsAllowed: boolean): CookieConsentState {
  const state: CookieConsentState = {
    essential: true,
    analytics: Boolean(analyticsAllowed),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
  applyAnalyticsConsent(state.analytics);
  return state;
}
