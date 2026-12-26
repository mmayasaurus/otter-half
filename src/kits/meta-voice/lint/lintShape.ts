// The shape lint (spec 4.16): lengths, placeholders, solo siblings, calm screens, stored lines, casing.
import { LIMITS } from '../labels';
import type { ShapeIssue, ShapeRule } from '../types';
import { excerptOf, hasSegment, lowerPlaceholders, segments, withoutVariant } from './keys';
import { ACRONYMS, SHAPE_ORDER } from './rules';

type Found = { excerpt: string; detail?: string } | null;

const points = (text: string): number => Array.from(text).length;

// ---- too-long -------------------------------------------------------------------------------------------

const BUDGET: Readonly<Record<string, number>> = {
  partner: 12, sender: 12, name: 12, a: 12, b: 12, winner: 12, me: 12, actor: 12,
  actors: 29, // two names and " and "
  otter: 10, n: 3, count: 3,
  game: 16, feature: 16, list: 16, album: 16, title: 16, thing: 16,
};

/** Length in code points with every placeholder at its budget. */
export function measure(text: string): number {
  let budget = 0;
  const rest = lowerPlaceholders(text).replace(/\{([^{}]*)\}/g, (_whole, inner: string) => {
    const [name, ...forms] = inner.split('|');
    budget += forms.length > 0 ? Math.max(...forms.map(points)) : (BUDGET[name!] ?? 8);
    return '';
  });
  return points(rest) + budget;
}

function limitFor(key: string): number | null {
  const parts = segments(key);
  if (parts[parts.length - 1] === 'aria') return null; // spoken text has no limit
  while (parts.length > 1 && /^(\d+|solo)$/.test(parts[parts.length - 1]!)) parts.pop();
  const [first, second] = parts;
  const last = parts.length > 1 ? parts[parts.length - 1]! : '';
  const { noticeTitle, noticeBody } = LIMITS;
  if (first === 'notice' || first === 'push' || first === 'digest') {
    const cls = first === 'notice' && (second === 'partner' || second === 'turn') ? second : 'app';
    if (last === 'title') return noticeTitle[cls];
    if (last === 'body') return noticeBody[cls];
  }
  if (parts.length > 1) {
    if (first === 'toast') return last === 'title' ? LIMITS.toastTitle : LIMITS.toastBody;
    if (first === 'feed') return LIMITS.feedLine;
    if (first === 'btn') return LIMITS.button;
    if (first === 'chip') return LIMITS.chip;
    if (first === 'tab') return LIMITS.tab;
    if (first === 'empty' && last === 'body') return LIMITS.emptyBody;
  }
  return last === 'title' ? LIMITS.title : null;
}

function tooLong(key: string, text: string): Found {
  const limit = limitFor(key);
  if (limit === null) return null;
  const length = measure(text);
  return length > limit ? { excerpt: text, detail: `${length} characters, the limit is ${limit}` } : null;
}

// ---- placeholder ----------------------------------------------------------------------------------------

function badPlaceholder(text: string): Found {
  let open = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      if (open >= 0) return { excerpt: text.slice(open), detail: 'a { inside a {' };
      open = i;
    } else if (text[i] === '}') {
      if (open < 0) return { excerpt: text.slice(Math.max(0, i - 20), i + 1), detail: 'a } with no {' };
      const [name, ...forms] = text.slice(open + 1, i).split('|');
      const whole = text.slice(open, i + 1);
      if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name!)) return { excerpt: whole, detail: 'not a placeholder name' };
      if (forms.length !== 0 && forms.length !== 2) return { excerpt: whole, detail: 'a plural needs two forms' };
      if (/^(they|he|she)$/i.test(name!)) {
        return { excerpt: whole, detail: "use the name; a subject pronoun changes the verb" };
      }
      open = -1;
    }
  }
  return open >= 0 ? { excerpt: text.slice(open), detail: 'a { with no }' } : null;
}

// ---- solo-missing ---------------------------------------------------------------------------------------

function soloMissing(key: string, text: string, keys: ReadonlySet<string>): Found {
  if (!lowerPlaceholders(text).includes('{partner}')) return null;
  if (hasSegment(key, 'notice', 'push', 'digest')) return null;
  const prefix = withoutVariant(key);
  if ([`${key}.solo`, `${prefix}.solo`, `${prefix}.solo.1`].some((sibling) => keys.has(sibling))) return null;
  return { excerpt: text, detail: `no "${prefix}.solo"` };
}

// ---- calm-tone ------------------------------------------------------------------------------------------

/** Pictographs, without the (c), (r), TM signs and arrows that Unicode also calls pictographic. */
export const EMOJI = /(?![\u00A9\u00AE\u2122\u2194-\u21AA])\p{Extended_Pictographic}/u;
const REWARD_TALK = /\b(shells?|pearls?|bond|reward|bonus|prize|level up|confetti|streak)\b/i;

function capsWord(text: string): string | null {
  const words = text.replace(/\{[^{}]*\}/g, ' x ').split(/[^\p{L}]+/u);
  return words.find((word) => points(word) >= 4 && word === word.toUpperCase() && !ACRONYMS.includes(word)) ?? null;
}

function calmTone(key: string, text: string): Found {
  const calm = hasSegment(key, 'calm');
  if (!calm && !hasSegment(key, 'confirm', 'error', 'settings', 'privacy', 'export', 'recovery')) return null;
  if (text.includes('!')) return { excerpt: text, detail: "no '!' here" };
  const emoji = EMOJI.exec(text);
  if (emoji) return { excerpt: emoji[0], detail: 'no emoji here' };
  if (!calm) return null;
  const caps = capsWord(text);
  if (caps !== null) return { excerpt: caps, detail: 'no all-caps words here' };
  const reward = REWARD_TALK.exec(text);
  return reward ? { excerpt: reward[0], detail: 'no reward talk on a calm screen' } : null;
}

// ---- stored-pov -----------------------------------------------------------------------------------------

/** On-screen families: `empty.feed.body` is what the feed shows while empty, not a line stored in it. */
const RENDERED = ['toast', 'btn', 'chip', 'tab', 'empty', 'error', 'loading', 'offline', 'confirm', 'calm'];
const BARE_YOU = /\b(yourself|yours|your|you)\b(?! (two|both)\b)/i;
const DAY_WORD = /\b(today|tomorrow|yesterday|tonight|this morning|this afternoon|this evening|last night)\b/i;

function storedPov(key: string, text: string): Found {
  if (RENDERED.includes(segments(key)[0]!)) return null;
  const shared = hasSegment(key, 'feed', 'card');
  if (shared) {
    const you = BARE_YOU.exec(text);
    if (you) return { excerpt: text.slice(you.index), detail: `"${you[0]}" means someone else on the other phone` };
  }
  if (shared || hasSegment(key, 'notice', 'push', 'digest')) {
    const word = DAY_WORD.exec(text);
    if (word) return { excerpt: text.slice(word.index), detail: `"${word[0]}" will be wrong by the time it is read` };
  }
  return null;
}

// ---- glossary -------------------------------------------------------------------------------------------

/** Lower-case forms of names that keep their capitals, and the form to use. */
const NEEDS_CAPITALS: readonly (readonly [RegExp, string])[] = [
  [/\bshells?\b/, 'Shells'],
  [/\bpearls?\b/, 'Pearls'],
  [/\bbond level\b/, 'Bond level'],
  [/\b[Pp]aw hold\b/, 'Paw Hold'],
  [/\b[Tt]ide chart\b/, 'Tide Chart'],
  [/\b[Tt]ide goal\b/, 'Tide Goal'],
  [/\b[Tt]ogether days\b/, 'Together Days'],
  [/\braft day\b/, 'Raft Day'],
  [/\b[Tt]ide report\b/, 'Tide Report'],
  [/\b[Bb]ottle post\b/, 'Bottle Post'],
  [/\b[Ll]antern coast\b/, 'Lantern Coast'],
  [/\bkeystones?\b/, 'Keystones'],
  [/\b[Tt]he raft\b/, 'the Raft'],
  [/\b[Tt]he cove\b/, 'the Cove'],
  [/\b[Tt]he wake\b/, 'the Wake'],
  [/\b[Tt]he float\b/, 'the Float'],
  [/\b[Tt]he compass\b/, 'the Compass'],
  [/\b[Tt]he locker\b/, 'the Locker'],
  [/\b[Tt]he logbook\b/, 'the Logbook'],
  [/\b[Tt]he almanac\b/, 'the Almanac'],
];
/** Everyday terms: a capital only on the first word of a sentence. */
const LOWER_PAIRS: readonly (readonly [RegExp, string])[] = [
  [/\b(T|t)ide (C|c)ode\b/g, 'tide code'],
  [/\b(B|b)oarding (P|p)ass\b/g, 'boarding pass'],
  [/\b(Q|q)uiet (T|t)ide\b/g, 'quiet tide'],
  [/\b(W|w)elcome (B|b)asket\b/g, 'welcome basket'],
  [/\b(A)shore\b/g, 'ashore'],
];

const isUpper = (letter: string | undefined): boolean => letter !== undefined && letter !== letter.toLowerCase();
const startsSentence = (before: string): boolean => /(^|[.!?:\u2026\u00B7\u2014\n]\s*)["'(\u201C\u2018]?$/.test(before);

function glossary(raw: string): Found {
  // Both forms of an inline plural are read; other placeholders stand for ordinary words.
  const text = raw.replace(/\{([^{}]*)\}/g, (_whole, inner: string) => inner.split('|').slice(1).join(' ') || 'x');
  for (const [pattern, right] of NEEDS_CAPITALS) {
    const match = pattern.exec(text);
    if (match) return { excerpt: match[0], detail: `write "${right}"` };
  }
  for (const [pattern, right] of LOWER_PAIRS) {
    for (const match of text.matchAll(pattern)) {
      const secondCapital = isUpper(match[2]);
      const firstCapital = isUpper(match[1]) && !startsSentence(text.slice(0, match.index));
      if (firstCapital || secondCapital) return { excerpt: match[0], detail: `write "${right}"` };
    }
  }
  return null;
}

// ---- the lint -------------------------------------------------------------------------------------------

/** Checks how strings are built. At most one issue per key and rule, sorted by key and then by rule. */
export function lintShape(strings: Record<string, string>): ShapeIssue[] {
  const names = Object.keys(strings).sort();
  const keys = new Set(names);
  const issues: ShapeIssue[] = [];
  for (const key of names) {
    const text = strings[key]!;
    const found: Record<ShapeRule, Found> = {
      'too-long': tooLong(key, text),
      placeholder: badPlaceholder(text),
      'solo-missing': soloMissing(key, text, keys),
      'calm-tone': calmTone(key, text),
      'stored-pov': storedPov(key, text),
      glossary: glossary(text),
    };
    for (const rule of SHAPE_ORDER) {
      const issue = found[rule];
      if (issue) issues.push({ key, rule, excerpt: excerptOf(issue.excerpt), detail: issue.detail });
    }
  }
  return issues;
}
