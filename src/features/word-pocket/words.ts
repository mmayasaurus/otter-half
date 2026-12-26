// Dates in words.
const locale = (): string => (typeof navigator !== 'undefined' && navigator.language.startsWith('en') ? navigator.language : 'en-GB');

const months = new Map<string, string>();
/** "December 2026" on this phone's calendar. Remembered, because a large album asks for it once a word. */
export function monthOf(at: number): string {
  const date = new Date(at);
  const key = `${date.getFullYear()}-${date.getMonth()}`;
  let name = months.get(key);
  if (name === undefined) months.set(key, (name = date.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })));
  return name;
}

/** "3 December 2026", or "December 3, 2026" where that is the custom. */
export const longDate = (at: number): string => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });

