import { describe, expect, it } from 'vitest';
import { formatAmountDraft, parseAmountDraft } from './amount';

describe('money amount drafts', () => {
  it('groups signed integers and preserves zero', () => {
    expect(formatAmountDraft('1234567')).toBe('1,234,567');
    expect(formatAmountDraft('-1234567')).toBe('-1,234,567');
    expect(formatAmountDraft('0')).toBe('0');
    expect(formatAmountDraft('-0')).toBe('-0');
  });

  it('accepts pasted grouping and full-width digits and signs', () => {
    expect(parseAmountDraft('１，２３４，５６７')).toBe('1234567');
    expect(parseAmountDraft('−1,234')).toBe('-1234');
    expect(parseAmountDraft('+1,234')).toBe('+1234');
    expect(parseAmountDraft('＋１２３４')).toBe('+1234');
    expect(parseAmountDraft('  +1,234  ')).toBe('+1234');
    expect(formatAmountDraft('+1234')).toBe('+1,234');
  });

  it('strips leading zeroes before grouping, including grouped pasted values', () => {
    expect(parseAmountDraft('0,300,000,000')).toBe('300000000');
    expect(formatAmountDraft('000300000000')).toBe('300,000,000');
    expect(formatAmountDraft('-000300000000')).toBe('-300,000,000');
    expect(formatAmountDraft('+0,300,000,000')).toBe('+300,000,000');
  });

  it('does not reinterpret malformed values', () => {
    for (const value of ['1,,2', '1,20', '1 20', '12x', '-', '++1', '1.2']) {
      expect(parseAmountDraft(value)).toBeNull();
      expect(formatAmountDraft(value)).toBe(value);
    }
  });
});
