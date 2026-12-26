// The template helper every generated line of the Adventure goes through, and the lint that keeps those lines kind.
import { graphemes } from './graphemes';

type Token =
  | { k: 'text'; s: string }
  | { k: 'slot'; key: string; poss: boolean; forms: string[] | null; first: boolean }
  | { k: 'bad'; why: string };

const SLOT = /^([A-Za-z][A-Za-z0-9_]*)('s)?((?:\|[^{}|]*)*)$/;

function parse(template: string): Token[] {
  const out: Token[] = [];
  let text = '';
  const flush = (): void => {
    if (text) out.push({ k: 'text', s: text });
    text = '';
  };
  for (let i = 0; i < template.length; i++) {
    const c = template[i];
    if ((c === '{' || c === '}') && template[i + 1] === c) {
      text += c;
      i++;
    } else if (c === '{') {
      const first = i === 0;
      flush();
      const end = template.indexOf('}', i);
      const inner = end < 0 ? template.slice(i + 1) : template.slice(i + 1, end);
      const m = end < 0 ? null : SLOT.exec(inner);
      const forms = m?.[3] ? m[3].slice(1).split('|') : null;
      if (end < 0) out.push({ k: 'bad', why: 'an opening brace is never closed' });
      else if (!m) out.push({ k: 'bad', why: `"{${inner}}" is not a placeholder` });
      else if (forms && (forms.length < 2 || forms.length > 3 || m[2])) out.push({ k: 'bad', why: `"{${inner}}" needs two or three forms` });
      else out.push({ k: 'slot', key: m[1], poss: Boolean(m[2]), forms, first });
      i = end < 0 ? template.length : end;
    } else if (c === '}') {
      flush();
      out.push({ k: 'bad', why: 'a closing brace has no partner' });
    } else text += c;
  }
  flush();
  return out;
}

const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\ufeff\u202a-\u202e\u2066-\u2069]/g;
/** Joiners hold an emoji family or a Persian word together, so they stay between two visible characters and go anywhere else. */
const STRAY_JOINER = /(?<![\p{L}\p{M}\p{N}\p{S}])[\u200c\u200d]+|[\u200c\u200d]+(?![\p{L}\p{N}\p{S}])/gu;
/** More marks than this on one letter climb out of the line. */
const PILED_MARKS = /(\p{M}{4})\p{M}+/gu;
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

/** What fmt does to a name: tidy, one line, at most `maxLen` characters as a reader counts them. '' when nothing is left. */
export function cleanName(raw: string, maxLen = 24): string {
  // Tabs and line breaks separate words, so they count as spaces before the other control characters go.
  const tidy = raw.normalize('NFC').replace(/[\t\n\r]/g, ' ').replace(INVISIBLE, '').replace(STRAY_JOINER, '').replace(PILED_MARKS, '$1').replace(/\s+/g, ' ').trim();
  const units = graphemes(tidy);
  return units.length > maxLen ? `${units.slice(0, maxLen - 1).join('')}…` : tidy;
}

export interface FmtOptions {
  fallback?: Record<string, string>;
  /** Longest inserted string, for values that are titles and not names. Default 24. */
  maxLen?: number;
}

const FALLBACK: Record<string, string> = { partner: 'your partner', hero: 'your Tender' };
const upperFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Fill a template: `{key}`, `{key's}`, `{n|one|other}`, `{n|zero|one|other}`. Names are cleaned and never re-scanned. */
export function fmt(template: string, v: Record<string, string | number>, o: FmtOptions = {}): string {
  const oops = (why: string): string => {
    if (import.meta.env.DEV) throw new Error(`fmt: ${why} in "${template}"`);
    return '…';
  };
  let out = '';
  for (const token of parse(template)) {
    if (token.k === 'text') {
      out += token.s;
      continue;
    }
    if (token.k === 'bad') {
      out += oops(token.why);
      continue;
    }
    const value = Object.hasOwn(v, token.key) ? v[token.key] : undefined;
    if (typeof value === 'number') {
      if (token.poss) {
        out += oops(`"${token.key}" is a number and cannot own anything`);
        continue;
      }
      const finite = Number.isFinite(value);
      if (!finite && import.meta.env.DEV) console.warn(`fmt: "${token.key}" is not a finite number in "${template}"`);
      const n = finite ? Math.floor(value) : 0;
      if (!token.forms) out += String(n);
      else {
        const [zero, one, other] = token.forms.length === 3 ? token.forms : [undefined, token.forms[0], token.forms[1]];
        out += (n === 0 && zero !== undefined ? zero : n === 1 ? one : other).replaceAll('#', String(n));
      }
    } else if (typeof value === 'string' && !token.forms) {
      let name = cleanName(value, o.maxLen);
      if (!name) {
        name = o.fallback?.[token.key] ?? FALLBACK[token.key] ?? 'someone';
        if (token.first) name = upperFirst(name);
      } else if (RTL.test(name)) name = `\u2068${name}\u2069`;
      out += token.poss ? `${name}'s` : name;
    } else out += oops(value === undefined ? `no value for "${token.key}"` : `"${token.key}" has the wrong type`);
  }
  return out.replace(/…(\u2069?)\./g, '…$1'); // a shortened name at the end of a sentence already has its dots
}

const words = (list: string): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'giu');
const RULES: { rule: string; re: RegExp; say: string }[] = [
  { rule: 'L1', say: 'pronoun', re: words('he|she|him|her|hers|his|himself|herself|they|them|their|theirs|themself|themselves') },
  {
    rule: 'L2', say: 'banned word',
    re: words('streak|missed|failed|lapsed|forgot|overdue|waiting on you|should|must|host|guest|carry|sidekick|behind|catch up|kill|slay|destroy|defeat|die|dead|attack|weapon|damage'),
  },
  { rule: 'L3', say: 'away talk', re: words("ago|last seen|been away|has not|hasn't|have not|haven't|still no|yet to") },
];

/** One message per problem; [] means clean. Every template in the domain passes this in a test. */
export function lintTemplate(template: string, allowedKeys?: readonly string[]): string[] {
  const tokens = parse(template);
  const out: string[] = [];
  const prose = tokens
    .map((t) => (t.k === 'text' ? t.s : t.k === 'slot' && t.forms ? ` ${t.forms.join(' / ')} ` : '\u0001'))
    .join('')
    .replaceAll('’', "'");
  for (const { rule, re, say } of RULES) {
    for (const m of prose.matchAll(re)) out.push(`${rule} ${say}: "${m[0]}"`);
  }
  for (const t of tokens) {
    if (t.k === 'bad') out.push(`L4 grammar: ${t.why}`);
    if (t.k === 'slot' && allowedKeys && !allowedKeys.includes(t.key)) out.push(`L5 key: "${t.key}" is not one of ${allowedKeys.join(', ') || '(none)'}`);
  }
  if ((template.match(/!/g) ?? []).length > 1) out.push('L6 tone: more than one exclamation mark');
  if (Array.from(template).length > 160) out.push('L6 tone: longer than 160 characters');
  return out;
}
