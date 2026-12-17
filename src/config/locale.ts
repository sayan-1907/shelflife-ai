export interface LocaleConfig {
  currency: string;
  locale: string;
  storeName: string;
}

export const DEMO_MODE = true;

export const DEFAULT_LOCALE_CONFIG: LocaleConfig = {
  currency: 'INR',
  locale: 'en-IN',
  storeName: 'GreenCart Fresh Mart',
};

export function formatCurrency(
  amount: number,
  config: Pick<LocaleConfig, 'currency' | 'locale'> = DEFAULT_LOCALE_CONFIG,
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.currency,
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0,
  }).format(amount);
}

export function formatCurrencyPrecise(
  amount: number,
  config: Pick<LocaleConfig, 'currency' | 'locale'> = DEFAULT_LOCALE_CONFIG
): string {
  const hasFraction = Math.abs(amount - Math.round(amount)) > 0.005;
  return formatCurrency(amount, config, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });
}
