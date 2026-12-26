// One-line previews used by notifications, reply quotes, marks and screen-reader labels (spec 4.14).
import { PREVIEW_MAX, SNIPPET_MAX, TEXT_MAX, isKnownKind, isUnsent } from '../model';
import type { ChatMessage, Labels } from '../model';

export function oneLine(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

export function cap(s: string, max: number): string {
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  return `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

/** Trim and collapse runs of 3+ newlines to 2. */
const tidy = (raw: string): string => raw.replace(/\r\n?/g, '\n').trim().replace(/\n{3,}/g, '\n\n');

/** How far a text is over what one message holds; 0 when it fits. The box says so instead of cutting anything off. */
export const overBy = (raw: string): number => Math.max(0, tidy(raw).length - TEXT_MAX);

/** The text as it is stored: tidied, and never longer than the cap (spec 4.2 step 1). Never ends in half an emoji. */
export function cleanText(raw: string): string {
  const t = tidy(raw);
  if (t.length <= TEXT_MAX) return t;
  return t.slice(0, TEXT_MAX).replace(/[\uD800-\uDBFF]$/, '');
}

function raw(d: ChatMessage, labels: Labels): string {
  if (isUnsent(d)) return 'Unsent message';
  if (!isKnownKind(d.kind)) return 'A message';
  const text = d.text ? oneLine(d.text) : '';
  switch (d.kind) {
    case 'text':
      return text;
    case 'photo': {
      const n = d.photos?.length ?? 0;
      const head = n <= 1 ? 'Photo' : `${n} photos`;
      return text ? `${head} · ${text}` : head;
    }
    case 'sticker': {
      const label = d.sticker ? labels.sticker(d.sticker) : undefined;
      return label ? `Sticker: ${label}` : 'Sticker';
    }
    case 'tap':
      return (d.tap && labels.tap(d.tap)) || 'A tap';
    case 'share':
      return `Shared: ${d.share?.title ?? 'something'}`;
    case 'ear':
      return 'Asked for an ear';
  }
}

/** Preview for notifications and lists, capped at PREVIEW_MAX. */
export function previewOf(d: ChatMessage, labels: Labels): string {
  return cap(raw(d, labels), PREVIEW_MAX);
}

/** Snippet stored in reply quotes and marks, capped at SNIPPET_MAX. */
export function snippetOf(d: ChatMessage, labels: Labels): string {
  return cap(raw(d, labels), SNIPPET_MAX);
}

/** Inbox title for a burst of n messages (spec 4.14 step 4). */
export function notifyTitle(name: string, n: number): string {
  if (n <= 1) return `${name} left you a message`;
  if (n > 20) return `${name} left you a whole stack of messages`;
  return `${name} left you ${n} messages`;
}

/** Screen-reader label for a message row: "Sam, 14:05: see you at six" / "You: a hug sticker". */
export function ariaLabel(d: ChatMessage, who: string, clock: string, labels: Labels): string {
  const head = clock ? `${who}, ${clock}` : who;
  if (isUnsent(d)) return `${head}: unsent message`;
  const text = d.text ? oneLine(d.text) : '';
  switch (d.kind) {
    case 'photo': {
      const n = d.photos?.length ?? 0;
      const count = n === 1 ? '1 photo' : `${n} photos`;
      return text ? `${head}: ${count}, caption: ${text}` : `${head}: ${count}`;
    }
    case 'sticker':
      return `${head}: ${(d.sticker && labels.sticker(d.sticker)) || 'a'} sticker`;
    case 'tap':
      return `${head}: ${(d.tap && labels.tap(d.tap)) || 'a tap'} sticker`;
    case 'share':
      return `${head}: shared ${d.share?.title ?? 'something'}${text ? `, ${text}` : ''}`;
    case 'text':
      return `${head}: ${text}`;
    default:
      return `${head}: a message`;
  }
}
