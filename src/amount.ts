/** Normalize localized digits and grouping separators without repairing malformed input. */
export function parseAmountDraft(value: string): string | null {
  const normalized = value
    .trim()
    .replace(/[０-９]/g, (digit) => String(digit.charCodeAt(0) - 0xff10))
    .replace(/[，]/g, ',')
    .replace(/[＋]/g, '+')
    .replace(/[−－]/g, '-');
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(normalized)) return null;
  return normalized.replace(/,/g, '');
}

export function formatAmountDraft(value: string): string {
  const parsed = parseAmountDraft(value);
  if (parsed === null) return value;
  const sign = /^[+-]/.test(parsed) ? parsed[0] : '';
  const digits = sign ? parsed.slice(1) : parsed;
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}
