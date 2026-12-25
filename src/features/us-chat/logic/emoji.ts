// Emoji-only detection for big, bubble-less emoji messages (spec 4.3).

const PICTO = /\p{Extended_Pictographic}/u;
const FLAG = /^\p{Regional_Indicator}{2}$/u;
const KEYCAP = /^[0-9#*]\uFE0F?\u20E3$/u;

let segmenter: Intl.Segmenter | null | undefined;
function graphemes(text: string): string[] {
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  }
  if (!segmenter) return Array.from(text);
  const out: string[] = [];
  for (const s of segmenter.segment(text)) out.push(s.segment);
  return out;
}

function isEmojiCluster(g: string): boolean {
  if (FLAG.test(g) || KEYCAP.test(g)) return true;
  // A pictographic cluster must not carry letters or digits (rules out "a©"-style mixes inside one cluster).
  return PICTO.test(g) && !/[\p{L}\p{N}]/u.test(g);
}

/**
 * The number of emoji when `text` consists solely of emoji and whitespace, else 0.
 * ZWJ sequences, skin tones, flags and keycaps each count as one.
 */
export function emojiOnly(text: string | null | undefined): number {
  if (!text) return 0;
  let n = 0;
  for (const g of graphemes(text)) {
    if (/^\s+$/u.test(g)) continue;
    if (!isEmojiCluster(g)) return 0;
    n += 1;
  }
  return n;
}

/** Font size in px for an emoji-only message, or 0 when it should render as a normal bubble. */
export function emojiSize(count: number): number {
  if (count === 1) return 48;
  if (count === 2 || count === 3) return 40;
  if (count >= 4 && count <= 6) return 30;
  return 0;
}
