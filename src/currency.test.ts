import { describe, expect, it } from 'vitest';
import {
  compactCurrency,
  currencyChoices,
  defaultCurrency,
  formatCurrency,
  isCurrencyCode,
} from './currency';

describe('currency', () => {
  it('chooses a region currency and falls back by language', () => {
    expect(defaultCurrency('en-GB')).toBe('GBP');
    expect(defaultCurrency('fr-CA')).toBe('CAD');
    expect(defaultCurrency('bg-BG')).toBe('EUR');
    expect(defaultCurrency('ur-PK')).toBe('PKR');
    expect(defaultCurrency('en-u-rg-gbzzzz')).toBe('USD');
    expect(defaultCurrency('ja')).toBe('JPY');
    expect(defaultCurrency('xx-QQ')).toBe('USD');
  });

  it('validates currently supported ISO codes', () => {
    expect(isCurrencyCode('EUR')).toBe(true);
    expect(isCurrencyCode('ZZZ')).toBe(false);
    expect(isCurrencyCode('usd')).toBe(false);
    expect(currencyChoices()).toContain('USD');
  });

  it('formats whole currency amounts and compact amounts without a symbol', () => {
    expect(formatCurrency(1234.5, 'en', 'EUR')).toBe('€1,235');
    expect(formatCurrency(-1234, 'en', 'USD')).toContain('1,234');
    expect(compactCurrency(1_234_567_890, 'en')).toBe('1.2B');
    expect(compactCurrency(1e30, 'en')).toBe('1.00e+30');
  });
});
