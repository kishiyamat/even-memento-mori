import IMask from 'imask/esm/imask';
import 'imask/esm/masked/number';
import { parseAmountDraft } from './amount';

const fullWidth = (value: string) =>
  value.replace(/[０-９，＋−－]/g, (character) => {
    const code = character.charCodeAt(0);
    if (code >= 0xff10 && code <= 0xff19) return String(code - 0xff10);
    return (
      { '，': ',', '＋': '+', '−': '-', '－': '-' }[character] ?? character
    );
  });

export function amountMaskInitialValue(value: string): string | null {
  return parseAmountDraft(value);
}

export function isValidAmountPaste(value: string): boolean {
  const parsed = parseAmountDraft(value);
  if (parsed === null) return false;
  const amount = BigInt(parsed);
  return (
    amount <= BigInt(Number.MAX_SAFE_INTEGER) &&
    amount >= BigInt(Number.MIN_SAFE_INTEGER)
  );
}

export function attachAmountMasks(
  inputs: NodeListOf<HTMLInputElement>,
  onAccept: (input: HTMLInputElement) => void,
) {
  const masks = Array.from(inputs, (input) => {
    const initial = amountMaskInitialValue(input.value);
    if (initial === null && input.value !== '' && input.value !== '-')
      return null;
    // IMask's Number mask intentionally drops invalid characters. Reject an
    // invalid paste as a whole so `1.2` or `12x` cannot become valid money.
    const rejectMalformedPaste = (event: ClipboardEvent) => {
      const pasted = event.clipboardData?.getData('text');
      if (pasted === undefined) return;
      if (!isValidAmountPaste(pasted)) event.preventDefault();
    };
    input.addEventListener('paste', rejectMalformedPaste);
    const mask = IMask(input, {
      mask: Number,
      scale: 0,
      thousandsSeparator: ',',
      radix: '.',
      mapToRadix: [],
      min: Number.MIN_SAFE_INTEGER,
      max: Number.MAX_SAFE_INTEGER,
      normalizeZeros: false,
      padFractionalZeros: false,
      skipInvalid: true,
      prepare: fullWidth,
    });
    if (initial !== null) mask.unmaskedValue = initial;
    mask.on('accept', () => onAccept(input));
    return { mask, input, rejectMalformedPaste };
  });
  return () =>
    masks.forEach((attached) => {
      if (!attached) return;
      const { mask, input, rejectMalformedPaste } = attached;
      mask.destroy();
      input.removeEventListener('paste', rejectMalformedPaste);
    });
}
