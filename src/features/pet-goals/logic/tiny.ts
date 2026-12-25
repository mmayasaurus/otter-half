// "Suggest one": a tiny version for a goal that does not have one yet.

const LIMIT = 60;

/** `{title}` is replaced by the goal's title with its first letter lowered. */
export const TINY_TEMPLATES: readonly string[] = [
  'Do the first minute of it',
  'Just set it up',
  "The smallest piece of '{title}'",
  'Think it through once',
  "One breath, then the start of '{title}'",
  'Get everything ready, then stop',
];

function lowerFirst(text: string): string {
  if (text.length < 2) return text.toLowerCase();
  // Leave "I…" and acronyms alone.
  const second = text[1];
  if (text[0] === 'I' && (second === ' ' || second === "'" || second === '’')) return text;
  return second === second.toLowerCase() ? text[0].toLowerCase() + text.slice(1) : text;
}

/**
 * The `step`-th suggestion for a title (cycles through the templates). A template that would not fit the
 * 60-character field with this title is passed over for the next one that fits.
 */
export function suggestTiny(title: string, step: number): string {
  const clean = title.trim().replace(/\s+/g, ' ');
  const count = TINY_TEMPLATES.length;
  const start = ((Math.trunc(step) % count) + count) % count;
  for (let i = 0; i < count; i++) {
    const template = TINY_TEMPLATES[(start + i) % count];
    if (template.includes('{title}') && !clean) continue;
    const text = template.replace('{title}', lowerFirst(clean));
    if (text.length <= LIMIT) return text;
  }
  return TINY_TEMPLATES[0];
}
