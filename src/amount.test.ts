import { describe, expect, it } from 'vitest';
import { formatAmountDraft, parseAmountDraft } from './amount';
import IMask from 'imask/esm/imask';
import 'imask/esm/masked/number';
import { amountMaskInitialValue, isValidAmountPaste } from './amount-mask';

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

  it('formats large drafts without converting them through floating point', () => {
    expect(formatAmountDraft('1000000000000000')).toBe('1,000,000,000,000,000');
    expect(parseAmountDraft('1000000000000001')).toBe('1000000000000001');
  });

  it('initializes the Number mask from normalized digits and retains signs', () => {
    for (const [draft, expected] of [
      ['1,000,000', '1,000,000'],
      ['-1,000,000', '-1,000,000'],
      ['1000000000000000', '1,000,000,000,000,000'],
    ]) {
      const initial = amountMaskInitialValue(draft);
      expect(initial).not.toBeNull();
      const mask = IMask.createMask({
        mask: Number,
        scale: 0,
        thousandsSeparator: ',',
        min: Number.MIN_SAFE_INTEGER,
        max: Number.MAX_SAFE_INTEGER,
        skipInvalid: true,
      });
      mask.unmaskedValue = initial!;
      expect(mask.value).toBe(expected);
    }
  });

  it('accepts valid grouped pastes and rejects malformed or unsafe overflow', () => {
    expect(isValidAmountPaste('1,000,000')).toBe(true);
    expect(isValidAmountPaste('-1,000,000')).toBe(true);
    expect(isValidAmountPaste('１，０００，０００')).toBe(true);
    for (const value of ['1.2', '12x', '1,20', '9007199254740992'])
      expect(isValidAmountPaste(value)).toBe(false);
  });

  it('does not reinterpret malformed values', () => {
    for (const value of ['1,,2', '1,20', '1 20', '12x', '-', '++1', '1.2']) {
      expect(parseAmountDraft(value)).toBeNull();
      expect(formatAmountDraft(value)).toBe(value);
    }
  });
});
