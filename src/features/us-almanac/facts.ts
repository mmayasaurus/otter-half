// Which fun fact shows today, and how it reads (spec 4.9). Pure: both phones work out the same one, with nothing to sync.
import type { LocalDay } from '@/kits/us-common-kit';
import type { FactTemplate } from './content/facts';
import { fnv1a } from './hash';
import type { NumberValues } from './numbers';
import { quantities } from './units';
import { figure } from './words';

export interface FactFigures {
  values: NumberValues;
  since: LocalDay | undefined;
  today: LocalDay;
  /** Both names, or null while there is one of you. */
  names: string | null;
}

const daysOf = (f: FactFigures): number => (f.since ? quantities('days', f.since, f.today)[0] : 0);

/** The number a template is about. */
const needed = (t: FactTemplate, f: FactFigures): number => (t.needs === 'days' ? daysOf(f) : (f.values[t.needs] ?? 0));

/** What a token stands for, or null when there is nothing to say yet. */
function token(name: string, n: number, f: FactFigures): string | null {
  const some = (value: number): string | null => (value >= 1 ? figure(value) : null);
  const days = daysOf(f);
  switch (name) {
    case 'n': return some(n);
    case 'double': return some(n * 2);
    case 'half': return some(Math.floor(n / 2));
    case 'dozens': return some(Math.floor(n / 12));
    case 'days': return some(days);
    case 'weeks': return some(Math.floor(days / 7));
    case 'hours': return some(days * 24);
    case 'minutes': return some(days * 1440);
    case 'weekends': return f.since ? some(quantities('weekends', f.since, f.today)[0]) : null;
    case 'moons': return f.since ? some(quantities('moons', f.since, f.today)[0]) : null;
    case 'names': return f.names;
    default: return null;
  }
}

/** The finished sentence, or null when this fact has too little to go on. */
export function factText(t: FactTemplate, f: FactFigures): string | null {
  const n = needed(t, f);
  if (n < t.min) return null;
  let whole = true;
  const text = t.text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = token(name, n, f);
    if (value === null) whole = false;
    return value ?? '';
  });
  return whole ? text : null;
}

export interface Fact {
  id: string;
  text: string;
}

/** Today's fact out of those that hold and have not been put away. */
export function pickFact(templates: readonly FactTemplate[], f: FactFigures, dismissed: ReadonlySet<string>, spaceId: string): Fact | null {
  const facts = templates
    .filter((t) => !dismissed.has(t.id))
    .flatMap((t) => {
      const text = factText(t, f);
      return text === null ? [] : [{ id: t.id, text }];
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  return facts.length === 0 ? null : facts[fnv1a(`${f.today}|${spaceId}`) % facts.length];
}

/** Both names in the order you joined: "Robin and Sam". */
export function bothNames(members: readonly { name: string; joinedAt: number }[]): string | null {
  if (members.length < 2) return null;
  return [...members].sort((a, b) => a.joinedAt - b.joinedAt).map((m) => m.name).join(' and ');
}
