const FALLBACK_CURRENCIES = [
  'AED',
  'ARS',
  'AUD',
  'BDT',
  'BGN',
  'BHD',
  'BRL',
  'CAD',
  'CHF',
  'CLP',
  'CNY',
  'COP',
  'CRC',
  'CZK',
  'DKK',
  'DOP',
  'EGP',
  'EUR',
  'GBP',
  'GHS',
  'HKD',
  'HNL',
  'HUF',
  'IDR',
  'ILS',
  'INR',
  'ISK',
  'JMD',
  'JOD',
  'JPY',
  'KES',
  'KRW',
  'KWD',
  'LBP',
  'MAD',
  'MXN',
  'MYR',
  'NGN',
  'NIO',
  'NOK',
  'NZD',
  'OMR',
  'PEN',
  'PHP',
  'PKR',
  'PLN',
  'QAR',
  'RON',
  'RUB',
  'SAR',
  'SEK',
  'SGD',
  'THB',
  'TND',
  'TRY',
  'TTD',
  'TWD',
  'TZS',
  'UAH',
  'USD',
  'UYU',
  'VND',
  'ZAR',
];

const REGION_CURRENCY: Record<string, string> = {
  US: 'USD',
  CA: 'CAD',
  GB: 'GBP',
  JP: 'JPY',
  CN: 'CNY',
  KR: 'KRW',
  IN: 'INR',
  AU: 'AUD',
  NZ: 'NZD',
  CH: 'CHF',
  SG: 'SGD',
  HK: 'HKD',
  BR: 'BRL',
  MX: 'MXN',
  ZA: 'ZAR',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  IS: 'ISK',
  PL: 'PLN',
  CZ: 'CZK',
  HU: 'HUF',
  RO: 'RON',
  BG: 'EUR',
  TR: 'TRY',
  RU: 'RUB',
  UA: 'UAH',
  IL: 'ILS',
  SA: 'SAR',
  AE: 'AED',
  TH: 'THB',
  MY: 'MYR',
  ID: 'IDR',
  PH: 'PHP',
  TW: 'TWD',
  VN: 'VND',
  AR: 'ARS',
  CL: 'CLP',
  CO: 'COP',
  PE: 'PEN',
  EG: 'EGP',
  NG: 'NGN',
  KE: 'KES',
  PK: 'PKR',
  BD: 'BDT',
  QA: 'QAR',
  KW: 'KWD',
  BH: 'BHD',
  OM: 'OMR',
  JO: 'JOD',
  LB: 'LBP',
  IQ: 'IQD',
  IR: 'IRR',
  PA: 'PAB',
  CR: 'CRC',
  UY: 'UYU',
  PY: 'PYG',
  BO: 'BOB',
  EC: 'USD',
  DO: 'DOP',
  GT: 'GTQ',
  HN: 'HNL',
  NI: 'NIO',
  SV: 'USD',
  JM: 'JMD',
  TT: 'TTD',
  GH: 'GHS',
  TZ: 'TZS',
  UG: 'UGX',
  ET: 'ETB',
  MA: 'MAD',
  TN: 'TND',
  DZ: 'DZD',
  AT: 'EUR',
  BE: 'EUR',
  CY: 'EUR',
  DE: 'EUR',
  EE: 'EUR',
  ES: 'EUR',
  FI: 'EUR',
  FR: 'EUR',
  GR: 'EUR',
  HR: 'EUR',
  IE: 'EUR',
  IT: 'EUR',
  LT: 'EUR',
  LU: 'EUR',
  LV: 'EUR',
  MT: 'EUR',
  NL: 'EUR',
  PT: 'EUR',
  SI: 'EUR',
  SK: 'EUR',
};

let supported: Set<string> | undefined;

function currencies(): Set<string> {
  if (!supported) {
    const values =
      typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('currency')
        : FALLBACK_CURRENCIES;
    supported = new Set(values);
  }
  return supported;
}

export function isCurrencyCode(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Z]{3}$/.test(value) &&
    currencies().has(value)
  );
}

export function currencyChoices(): string[] {
  return [...currencies()].sort();
}

export function defaultCurrency(locale: string): string {
  const normalized = locale.replaceAll('_', '-');
  let region: string | undefined;
  try {
    region = new Intl.Locale(normalized).region;
  } catch {
    region = undefined;
  }
  const mapped = region ? REGION_CURRENCY[region.toUpperCase()] : undefined;
  if (mapped && isCurrencyCode(mapped)) return mapped;
  return normalized.split('-')[0]?.toLowerCase() === 'ja' ? 'JPY' : 'USD';
}

export function formatCurrency(
  value: number,
  language: 'ja' | 'en',
  currency: string,
): string {
  const formatted = new Intl.NumberFormat(language, {
    style: 'currency',
    currency: isCurrencyCode(currency) ? currency : 'JPY',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.abs(value));
  return value < 0 ? `−${formatted}` : formatted;
}

export function compactCurrency(value: number, language: 'ja' | 'en'): string {
  const compact = new Intl.NumberFormat(language, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
  if (Math.abs(value) >= 1e15 || compact.length > 10)
    return value.toExponential(2);
  return compact;
}
