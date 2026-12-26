// Names and pronouns: presets, validation and the template filler every story composer uses. Pure.
import type { OtterProfile, Pronouns } from './types';

type Named = Pick<OtterProfile, 'name' | 'pronouns'>;

export const PRONOUN_PRESETS: { id: 'she' | 'he' | 'they' | 'name'; label: string; pronouns: Pronouns }[] = [
  { id: 'she', label: 'she / her', pronouns: { subject: 'she', object: 'her', possessive: 'her', possessivePronoun: 'hers', reflexive: 'herself', plural: false } },
  { id: 'he', label: 'he / him', pronouns: { subject: 'he', object: 'him', possessive: 'his', possessivePronoun: 'his', reflexive: 'himself', plural: false } },
  { id: 'they', label: 'they / them', pronouns: { subject: 'they', object: 'them', possessive: 'their', possessivePronoun: 'theirs', reflexive: 'themself', plural: true } },
  // Name only: the three fields are a harmless fallback for code that reads them raw; pronounFill never uses them.
  { id: 'name', label: 'name only', pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: false, nameOnly: true } },
];

export const THEY: Pronouns = PRONOUN_PRESETS[2]!.pronouns;

const count = (s: string): number => Array.from(s).length;
const WORD = /^[\p{L}\p{M}'\u2019-]+$/u;
/** Letters that draw nothing: Hangul fillers and the blank braille cell. */
const BLANK = /[\u115F\u1160\u3164\uFFA0\u2800]/gu;

/** One custom pronoun field: 1 to 12 code points of letters, apostrophes or hyphens. */
export function isPronounWord(raw: unknown): raw is string {
  return typeof raw === 'string' && WORD.test(raw) && raw.search(BLANK) === -1 && count(raw) >= 1 && count(raw) <= 12;
}

export function validPronouns(p: Pronouns | undefined | null): boolean {
  if (!p || typeof p !== 'object') return false;
  if (p.nameOnly) return true;
  return isPronounWord(p.subject) && isPronounWord(p.object) && isPronounWord(p.possessive)
    && (p.possessivePronoun === undefined || isPronounWord(p.possessivePronoun))
    && (p.reflexive === undefined || isPronounWord(p.reflexive));
}

/** Which preset a pronoun set is, or 'custom'. */
export function presetOf(p: Pronouns): 'she' | 'he' | 'they' | 'name' | 'custom' {
  if (p.nameOnly) return 'name';
  for (const preset of PRONOUN_PRESETS) {
    const q = preset.pronouns;
    if (!q.nameOnly && q.subject === p.subject && q.object === p.object && q.possessive === p.possessive
      && Boolean(q.plural) === Boolean(p.plural)) return preset.id;
  }
  return 'custom';
}

/** Joiners belong inside a word (Persian, Malayalam) or an emoji, and nowhere else. */
const LOOSE_JOINER = /(?<![\p{L}\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])[\u200C\u200D]|[\u200C\u200D](?![\p{L}\p{Extended_Pictographic}])/gu;
const INVISIBLE = /[^\P{C}\u200C\u200D\p{Co}\p{Cn}]/gu; // control, format and stray surrogate characters

/**
 * Drop characters nobody can see, trim, collapse whitespace; valid with 1 to 16 code points of which at least one
 * shows. null = not usable.
 */
export function cleanName(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/\s+/gu, ' ').replace(INVISIBLE, '').replace(BLANK, '').replace(LOOSE_JOINER, '').replace(/ +/g, ' ').trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(s) && count(s) <= 16 ? s : null;
}

interface Forms { name: string; they: string; them: string; their: string; theirs: string; themself: string; plural: boolean }

function forms(o: Named): Forms {
  const name = o.name;
  const p = o.pronouns ?? THEY;
  if (p.nameOnly) {
    return { name, they: name, them: name, their: `${name}'s`, theirs: `${name}'s`, themself: name, plural: false };
  }
  const possessive = p.possessive || 'their';
  const object = p.object || 'them';
  return {
    name,
    they: p.subject || 'they',
    them: object,
    their: possessive,
    theirs: p.possessivePronoun || (possessive.endsWith('s') ? possessive : `${possessive}s`),
    themself: p.reflexive || `${object}self`,
    plural: Boolean(p.plural),
  };
}

const VERBS: Record<string, [plural: string, singular: string]> = {
  are: ['are', 'is'], were: ['were', 'was'], have: ['have', 'has'], do: ['do', 'does'], s: ['', 's'], es: ['', 'es'],
};
const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** One token (without braces) resolved for an otter, or undefined when the token is not ours. */
function resolve(token: string, f: Forms): string | undefined {
  if (token.includes('|')) {
    const parts = token.split('|');
    return parts.length === 2 ? (f.plural ? parts[0] : parts[1]) : undefined;
  }
  const first = token.charAt(0);
  const capital = first !== first.toLowerCase();
  const key = capital ? first.toLowerCase() + token.slice(1) : token;
  let out: string | undefined;
  if (key === 'name' || key === 'they' || key === 'them' || key === 'their' || key === 'theirs' || key === 'themself') out = f[key];
  else if (key in VERBS) out = VERBS[key]![f.plural ? 0 : 1];
  if (out === undefined) return undefined;
  return capital ? cap(out) : out;
}

/**
 * Fill a pronoun template: {name} {they} {them} {their} {theirs} {themself} {are} {were} {have} {do} {s} {es}
 * and any {a|b} pair (a for plural verbs, b for singular). A capitalised token gives a capitalised result.
 * Unknown tokens are left exactly as written.
 */
export function pronounFill(template: string, otter: Named): string {
  const f = forms(otter);
  return template.replace(/\{([^{}]+)\}/g, (whole, token: string) => resolve(token, f) ?? whole);
}

/** The same tokens with a key prefix: {a.name}, {b.their}, {a.float|floats}. Unprefixed tokens are left alone. */
export function pronounFillMany(template: string, otters: Record<string, Named>): string {
  const cache = new Map<string, Forms>();
  return template.replace(/\{([^{}]+)\}/g, (whole, token: string) => {
    const dot = token.indexOf('.');
    if (dot <= 0) return whole;
    const key = token.slice(0, dot);
    if (!Object.prototype.hasOwnProperty.call(otters, key)) return whole;
    let f = cache.get(key);
    if (!f) cache.set(key, (f = forms(otters[key]!)));
    return resolve(token.slice(dot + 1), f) ?? whole;
  });
}
