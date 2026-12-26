// The no-fault lint (spec 4.15). Pure: strings in, issues out.
import type { CopyIssue, CopyRule, LintOpts } from '../types';
import { excerptOf, hasSegment, isNudgeKey, lowerPlaceholders, replaceNames, replaceQuoted, straighten } from './keys';
import {
  ACCOUNTING, ACRONYMS, BUTTON_SHAME, GIFT, OBLIGATION, REASSURANCE, RULES, RULE_ORDER,
} from './rules';

type PatternRule = Exclude<CopyRule, 'shouting'>;

interface Compiled {
  rules: Record<PatternRule, { pattern: RegExp; obligation: boolean }[]>;
  button: RegExp;
  question: RegExp;
  reassuring: RegExp;
  giftVerb: RegExp;
}

let compiled: Compiled | undefined;
/** Built on first use, so an app that never lints never pays for (or trips over) a pattern. */
function patterns(): Compiled {
  if (compiled) return compiled;
  const compile = (source: string): RegExp => new RegExp(source, 'u');
  compiled = {
    rules: Object.fromEntries(
      Object.entries(RULES).map(([rule, sources]) => [
        rule,
        sources.map((source) => ({ pattern: compile(source), obligation: source === OBLIGATION })),
      ]),
    ) as Compiled['rules'],
    button: compile(BUTTON_SHAME),
    question: compile(ACCOUNTING),
    reassuring: new RegExp(REASSURANCE, 'gu'),
    giftVerb: compile(`^ (just |also )?(${GIFT})\\b`),
  };
  return compiled;
}

const STRIPPED: readonly CopyRule[] = ['guilt', 'streak-shame', 'countdown'];

const PERSON = /\{(partner|sender|name|a|b|winner|actors?)\}/g;
const OTTER = /\{(otter|otterName)\}/g;
/** Spelled out, it is still the partner: "Your partner is waiting" is the same finger pointed. */
const YOUR_PARTNER = /\byour partner\b/gi;

function normalise(raw: string, { names, quoted }: LintOpts): string {
  return lowerPlaceholders(replaceNames(replaceQuoted(straighten(raw), quoted, names), names, '{p}'))
    .replace(PERSON, '{p}')
    .replace(YOUR_PARTNER, '{p}')
    .replace(OTTER, '{o}');
}

function shouting(text: string, nudge: boolean): string | null {
  // A lower-case stand-in, so a placeholder between two short capitals keeps them apart.
  const bare = text.replace(/\{[^{}]*\}/g, ' x ');
  const doubled = /!!|\?!|!\?/.exec(bare);
  if (doubled) return bare;
  const marks = bare.split('!').length - 1;
  if (marks > 1 || (nudge && marks > 0)) return bare;
  const words = bare.split(/[^\p{L}]+/u).filter((word) => word !== '');
  const isCaps = (word: string): boolean => word === word.toUpperCase() && word !== word.toLowerCase();
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (!isCaps(word)) continue;
    const length = Array.from(word).length;
    if (length >= 4 && !ACRONYMS.includes(word)) return word;
    const next = words[i + 1];
    if (length >= 2 && next !== undefined && Array.from(next).length >= 2 && isCaps(next)) return `${word} ${next}`;
  }
  return null;
}

/** In a nudge a person may only give, or follow "from", "with", "for", "by", "and" or "to". */
function nudgeBlame(low: string): string | null {
  const { giftVerb } = patterns();
  for (let at = low.indexOf('{p}'); at >= 0; at = low.indexOf('{p}', at + 3)) {
    // "from {p} and {p}" gives the second person the same standing as the first.
    const before = low.slice(0, at).replace(/\{p\} and $/, '');
    const after = low.slice(at + 3);
    const fine =
      /(from|with|for|by|and|to|&) $/.test(before) ||
      after === '' || after === "'s" || after === '.' || after === ',' || after.startsWith(': ') ||
      giftVerb.test(after) ||
      after.startsWith(' and {p}') ||
      /^'s [\p{L}\p{N}]/u.test(after);
    if (!fine) return low.slice(at);
  }
  return null;
}

/**
 * Checks strings against the nine no-fault rules. At most one issue per key and rule, sorted by key and
 * then by rule. Keys with a `notice`, `push`, `nudge` or `digest` segment get the stricter nudge rules.
 */
export function lintCopy(strings: Record<string, string>, opts: LintOpts = {}): CopyIssue[] {
  const { rules, button, question, reassuring } = patterns();
  const issues: CopyIssue[] = [];
  for (const key of Object.keys(strings).sort()) {
    const text = normalise(strings[key]!, opts);
    const low = text.toLowerCase();
    const stripped = low.replace(reassuring, ' ');
    const nudge = opts.nudge === true || isNudgeKey(key);
    const gameRules = hasSegment(key, 'rules', 'howto');

    for (const rule of RULE_ORDER) {
      let found: string | null = null;
      if (rule === 'shouting') {
        found = shouting(text, nudge);
      } else {
        const subject = STRIPPED.includes(rule) ? stripped : low;
        for (const { pattern, obligation } of rules[rule]) {
          if (obligation && gameRules) continue;
          const match = pattern.exec(subject);
          if (match) {
            found = match[0];
            break;
          }
        }
        if (found === null && rule === 'confirmshame' && hasSegment(key, 'btn')) found = button.exec(low)?.[0] ?? null;
        if (found === null && rule === 'guilt' && nudge) found = question.exec(low)?.[0] ?? null;
        if (found === null && rule === 'blame-partner' && nudge) found = nudgeBlame(low);
      }
      if (found !== null) issues.push({ key, rule, excerpt: excerptOf(found) });
    }
  }
  return issues;
}
