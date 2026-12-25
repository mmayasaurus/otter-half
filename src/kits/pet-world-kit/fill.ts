// The slot grammar: `{tokens}` in story templates, filled in one pass for one or two otters. Pure.
import type { CrewMember, FillEnv, PronounSet, StoryOtter } from './types';

/** A template used a token that does not exist or is not available for this crew. */
export class StoryFillError extends Error {
  readonly token: string;
  constructor(token: string, why: string) {
    super(`pet-world-kit: cannot fill {${token}}: ${why}`);
    this.name = 'StoryFillError';
    this.token = token;
  }
}

export const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

interface Forms { they: string; them: string; their: string; were: boolean }

const DUO: Forms = { they: 'they', them: 'them', their: 'their', were: true };

function formsOf(name: string, p: PronounSet): Forms {
  if (p.nameOnly) return { they: name, them: name, their: `${name}'s`, were: false };
  const they = p.subject || 'they';
  return {
    they,
    them: p.object || 'them',
    their: p.possessive || 'their',
    were: p.plural ?? they.toLowerCase() === 'they',
  };
}

/** Paddlers before riders, otherwise as given; at most two; if nobody paddles, the first one does. */
export function normaliseCrew(crew: readonly CrewMember[]): CrewMember[] {
  const seen = new Set<string>();
  const unique = crew.filter((c) => !seen.has(c.memberId) && seen.add(c.memberId)).slice(0, 2);
  if (unique.length > 0 && !unique.some((c) => c.aboard === 'paddling')) {
    unique[0] = { ...(unique[0] as CrewMember), aboard: 'paddling' };
  }
  return [...unique.filter((c) => c.aboard === 'paddling'), ...unique.filter((c) => c.aboard !== 'paddling')];
}

function otterToken(o: StoryOtter, part: string | undefined): string | undefined {
  const f = formsOf(o.name, o.pronouns);
  switch (part) {
    case undefined: return o.name;
    case 'they': return f.they;
    case 'them': return f.them;
    case 'their': return f.their;
    default: return undefined;
  }
}

function resolve(token: string, env: FillEnv, crew: CrewMember[]): string {
  const [head, part, ...rest] = token.split('.') as [string, string | undefined, ...string[]];
  const missing = (why: string): never => { throw new StoryFillError(token, why); };
  if (rest.length > 0) return missing('unknown token');
  const a = crew[0];
  const b = crew[1];

  if (head === 'a' || head === 'b' || head === 'home' || head === 'me' || head === 'other') {
    const who: StoryOtter | undefined = head === 'a' ? a : head === 'b' ? b : head === 'home' ? (b ? undefined : env.home)
      : head === 'me' ? env.me : env.other;
    if (!who) return missing('no such otter in this story');
    return otterToken(who, part) ?? missing('unknown token');
  }
  if (part !== undefined) return missing('unknown token');

  switch (head) {
    case 'crew': case 'they': case 'them': case 'their': case 'was': case 'crewWas': {
      if (!a) return missing('the crew is empty');
      if (head === 'crew') return b ? `${a.name} and ${b.name}` : a.name;
      if (head === 'crewWas') return b ? 'were' : 'was';
      const f = b ? DUO : formsOf(a.name, a.pronouns);
      return head === 'was' ? (f.were ? 'were' : 'was') : f[head];
    }
    case 'dest': return env.destination?.inText ?? missing('no destination');
    case 'nb': return env.neighbour?.name ?? missing('no neighbour');
    case 'item': return env.item?.inText ?? missing('nothing packed');
    case 'packer': return env.packer?.name ?? missing('nothing packed');
    case 'find': return env.find?.inText ?? missing('nothing found');
    default: return missing('unknown token');
  }
}

/**
 * Fill a template. A capitalised token ({They}, {Dest}, {Item}, {a.Their}) gives a capitalised result.
 * One pass: replaced text is never scanned again, so a name with braces in it is harmless.
 * Throws StoryFillError on an unknown or unavailable token.
 */
export function fillLine(template: string, env: FillEnv): string {
  const crew = normaliseCrew(env.crew);
  return template.replace(/\{([^{}]*)\}/g, (_whole, token: string) => {
    const lower = token.split('.').map((p) => p.charAt(0).toLowerCase() + p.slice(1)).join('.');
    const text = resolve(lower, env, crew);
    return lower === token ? text : cap(text);
  });
}
