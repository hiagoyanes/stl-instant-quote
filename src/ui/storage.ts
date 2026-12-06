import { DEFAULT_PRICING_CONFIG } from '../core/pricing';
import { PricingConfigSchema, type PricingConfig } from '../core/schemas';
import type { UiLocale } from '../i18n/messages';

const PRICING_STORAGE_KEY = 'stl-instant-quote:pricing-config:v1';
const LOCALE_STORAGE_KEY = 'stl-instant-quote:locale:v1';

export function loadStoredPricingConfig(): PricingConfig {
  try {
    const raw = window.localStorage.getItem(PRICING_STORAGE_KEY);
    if (!raw) return DEFAULT_PRICING_CONFIG;
    const parsed: unknown = JSON.parse(raw);
    const result = PricingConfigSchema.safeParse(parsed);
    return result.success ? result.data : DEFAULT_PRICING_CONFIG;
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

export function saveStoredPricingConfig(config: PricingConfig): void {
  try {
    const validated = PricingConfigSchema.parse(config);
    window.localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify(validated));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearStoredPricingConfig(): void {
  try {
    window.localStorage.removeItem(PRICING_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredLocale(): UiLocale {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === 'pt' || raw === 'en') return raw;
    return 'en';
  } catch {
    return 'en';
  }
}

export function saveStoredLocale(locale: UiLocale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
}
