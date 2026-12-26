// The state machine (spec 4.5 to 4.10). applyPick is the only code that changes stage, turn or result, apart from
// the coin and the wheel, whose answer is fixed by the pick and needs no guard.
import { rng } from '@/core/gamekit';
import { overlapRank, overlapWinners } from '@/kits/us-seal-kit';
import type {
  MemberId, Mode, OptId, Option, Pick, PickAction, PickCtx, PickDoc, PickResult, Stage, Tool, UsRef, Via,
} from '../types';
import { numberOptions, toolFits } from './options';
import { clamHiding, tideOutcome } from './tide';

export interface NewPick {
  question: string;
  emoji: string;
  options: readonly Option[];
  mode: Extract<Mode, 'swipe' | 'strike' | 'tide'>;
  tool?: Tool;
  best3?: boolean;
  /** strike-out: who writes the list; default me */
  lister?: MemberId;
  deckId?: string;
  setId?: string;
  from?: UsRef;
  redoOf?: string;
}

const tidy = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function createPick(n: NewPick, ctx: { me: MemberId; partner: MemberId | null; now: number }): PickDoc {
  const theyList = n.mode === 'strike' && n.lister !== undefined && n.lister !== ctx.me;
  const { options, order } = numberOptions(theyList ? [] : n.options);
  const stage: Stage = n.mode === 'strike' ? (theyList ? 'list' : 'strike') : n.mode;
  return tidy<PickDoc>({
    v: 1, question: n.question, emoji: n.emoji, mode: n.mode, stage, status: 'open', options, order,
    by: ctx.me, createdAt: ctx.now, movedAt: ctx.now,
    deckId: n.deckId, setId: n.setId, from: n.from, redoOf: n.redoOf,
    strike: n.mode === 'strike' ? { lister: theyList ? ctx.partner! : ctx.me, striker: theyList ? ctx.me : ctx.partner! } : undefined,
    tide: n.mode === 'tide' ? { tool: n.tool ?? 'wheel', ...(n.best3 && order.length === 2 && n.tool !== 'clams' ? { best3: true } : {}) } : undefined,
  });
}

/** Two of three, one of three: at least two always survive. */
export const strikesAllowed = (n: number): number => (n === 3 ? 1 : 2);
export const survivors = (p: PickDoc): OptId[] => p.order.filter((id) => !p.strike?.struck?.includes(id));

const inOrder = (p: PickDoc, ids: readonly OptId[]): OptId[] => p.order.filter((id) => ids.includes(id));
const bothIn = (p: PickDoc, stage: Stage): boolean => Object.keys(p.halves?.[stage] ?? {}).length >= 2;

/** Two finished halves become a result, a runoff or nothing. */
export function resolveSwipe(main: readonly OptId[], near: readonly OptId[]):
  { to: 'decided'; winner: OptId } | { to: 'runoff'; finalists: OptId[]; near: boolean } | { to: 'none' } {
  if (main.length === 1) return { to: 'decided', winner: main[0]! };
  if (main.length > 1) return { to: 'runoff', finalists: [...main].sort(), near: false };
  return near.length > 0 ? { to: 'runoff', finalists: [...near].sort(), near: true } : { to: 'none' };
}

/** With two finalists one tap says it all: the other one comes second. */
export function fullOrder(finalists: readonly OptId[], tapped: readonly OptId[]): OptId[] {
  const out = [...new Set(tapped)].filter((id) => finalists.includes(id)).slice(0, 3);
  return finalists.length === 2 && out.length === 1 ? [...out, ...finalists.filter((id) => id !== out[0])] : out;
}

export function resolveRunoff(id: string, finalists: readonly OptId[], a: readonly OptId[], b: readonly OptId[]): Omit<PickResult, 'at' | 'by'> {
  const ranked = overlapRank(fullOrder(finalists, a), fullOrder(finalists, b));
  const tied = overlapWinners(ranked);
  if (tied.length !== 1) return { winner: rng(`${id}:tie`).pick(tied.length > 0 ? [...tied].sort() : [...finalists]), via: 'overlap-tide' };
  const [first, second] = ranked;
  return {
    winner: tied[0]!, via: 'overlap',
    ...(first!.a === 1 && first!.b === 1 ? { bothFirst: true } : {}),
    ...(first!.mutual && second?.mutual ? { runnerUp: second.id, margin: first!.score - second.score } : {}),
  };
}

/** The next document, or null when the action is not legal now. Never changes `pick`. */
export function applyPick(pick: Pick, action: PickAction, ctx: PickCtx): PickDoc | null {
  const { id: pickId, ...doc } = pick;
  const { me, now } = ctx;
  const next = (patch: Partial<PickDoc>): PickDoc => ({ ...doc, ...patch, lastNonce: ctx.nonce });
  const moveTo = (stage: Stage, patch: Partial<PickDoc> = {}): PickDoc => next({ ...patch, stage, movedAt: now });
  const decide = (winner: OptId, via: Via, more: Partial<PickResult> = {}, patch: Partial<PickDoc> = {}): PickDoc | null =>
    doc.options[winner] ? next({ ...patch, status: 'decided', movedAt: now, result: { winner, via, at: now, ...more } }) : null;

  if (action.type === 'restore') {
    if (doc.status !== 'shelved' || doc.nextId) return null;
    const { shelvedAt: _gone, ...rest } = next({ status: 'open', movedAt: now });
    return rest;
  }
  if (doc.status !== 'open' || doc.deletedAt) return null;
  const stage = doc.stage;
  const strike = doc.strike;

  switch (action.type) {
    case 'shelve': return next({ status: 'shelved', shelvedAt: now, ...(action.nextId ? { nextId: action.nextId } : {}) });

    case 'match':
      return stage === 'swipe' && action.matches.includes(action.id) ? decide(action.id, 'match', { by: me }) : null;
    case 'solo':
      return stage === 'swipe' && doc.halves?.swipe?.[me] !== undefined && !bothIn(doc, 'swipe') ? decide(action.id, 'solo', { by: me }) : null;
    case 'resolve-swipe': {
      if (stage !== 'swipe' || !bothIn(doc, 'swipe')) return null;
      const r = resolveSwipe(inOrder(doc, action.main), inOrder(doc, action.near));
      if (r.to === 'decided') return decide(r.winner, 'match');
      return r.to === 'none' ? moveTo('none') : moveTo('runoff', { finalists: r.finalists, near: r.near });
    }

    case 'resolve-runoff': {
      if (stage !== 'runoff' || !bothIn(doc, 'runoff') || !doc.finalists?.length) return null;
      const { winner, via, ...more } = resolveRunoff(pickId, doc.finalists, action.a, action.b);
      return decide(winner, via, more);
    }
    case 'near':
      return stage === 'runoff' && doc.near && doc.finalists?.length === 1 && doc.finalists[0] === action.id ? decide(action.id, 'near', { by: me }) : null;
    case 'not-tonight':
      return stage === 'runoff' && doc.near && doc.finalists?.length === 1 ? moveTo('none') : null;
    case 'tide-pick':
      if (stage === 'runoff' && doc.finalists?.length) return decide(rng(`${pickId}:tie`).pick(doc.finalists), 'tide-choice', { by: me });
      return stage === 'none' && doc.order.length > 0 ? decide(rng(`${pickId}:tie`).pick(doc.order), 'tide-choice', { by: me }) : null;

    case 'list': {
      if (stage !== 'list' || strike?.lister !== me) return null;
      const numbered = numberOptions(action.options);
      return numbered.order.length >= 3 && numbered.order.length <= 5 ? moveTo('strike', numbered) : null;
    }
    case 'swap-roles':
      return stage === 'list' && strike?.striker === me ? moveTo('list', { strike: { lister: me, striker: strike.lister } }) : null;
    case 'strike': {
      const ids = new Set(action.ids);
      if (stage !== 'strike' || strike?.striker !== me || ids.size !== action.ids.length) return null;
      if (ids.size > strikesAllowed(doc.order.length) || [...ids].some((x) => !doc.order.includes(x))) return null;
      return moveTo('choose', { strike: { ...strike, struck: inOrder(doc, [...ids]), struckBy: me } });
    }
    case 'tide-strike': {
      if (stage !== 'strike' || strike?.lister !== me) return null;
      const ids = rng(`${pickId}:strike`).sample(doc.order, strikesAllowed(doc.order.length));
      return moveTo('choose', { strike: { ...strike, struck: inOrder(doc, ids), struckBy: 'tide' } });
    }
    case 'choose':
      return stage === 'choose' && strike?.lister === me && survivors(doc).includes(action.id) ? decide(action.id, 'chosen', { by: me }) : null;
    case 'tide-choose':
      return stage === 'choose' && strike?.striker === me ? decide(rng(`${pickId}:choose`).pick(survivors(doc)), 'tide-choice', { by: me }) : null;

    case 'clam': {
      const n = doc.order.length;
      if (stage !== 'tide' || doc.tide?.tool !== 'clams' || !toolFits('clams', n)) return null;
      if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= n) return null;
      return decide(clamHiding(pick)[action.slot]!, 'tide', { by: me }, {
        tide: { ...doc.tide, slot: action.slot, spunAt: now, spunBy: me }, ...(action.redoOf ? { redoOf: action.redoOf } : {}),
      });
    }
  }
}

/** Coin and wheel: a plain merge. If both of you tap at once, both write the same answer. */
export function spinPatch(pick: Pick, ctx: { me: MemberId; now: number }, redoOf?: string) {
  const { rounds, winner } = tideOutcome(pick);
  return {
    status: 'decided' as const, movedAt: ctx.now,
    tide: { spunAt: ctx.now, spunBy: ctx.me, rounds },
    result: { winner, via: 'tide' as const, at: ctx.now, by: ctx.me },
    ...(redoOf ? { redoOf } : {}),
  };
}
