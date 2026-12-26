// Which view a yarn shows and where the lobby lists it (spec 4.9). Pure.
import { BECALMED_DAYS, DAY_MS } from '../config';
import { needsVote } from './title';
import type { MemberId, MetaDoc, TitleInfo, Yarn } from './types';

export type Phase = 'drifted' | 'bound' | 'told' | 'writing';
export type View = 'drifted' | 'bound' | 'sending' | 'write' | 'folded' | 'title' | 'binding' | 'vote' | 'pages';
export type Bucket = 'my-line' | 'title-me' | 'title-floating' | 'folded' | 'becalmed' | null;

export interface FlowInput {
  yarn: Yarn;
  meta?: MetaDoc;
  hasBook: boolean;
  myTurn: boolean;
  /** my line document for the current turn exists: a send is under way */
  lineSent: boolean;
  title: TitleInfo;
  bind: 'together' | 'solo' | null;
  me: MemberId;
}

export function phaseOf(i: Pick<FlowInput, 'yarn' | 'meta' | 'hasBook'>): Phase {
  const { state } = i.yarn;
  if (i.meta?.drifted || state.drifted) return 'drifted';
  if (i.hasBook) return 'bound';
  return state.n >= state.length ? 'told' : 'writing';
}

export function viewOf(i: FlowInput): View {
  const phase = phaseOf(i);
  if (phase === 'drifted' || phase === 'bound') return phase;
  if (phase === 'writing') return !i.myTurn ? 'folded' : i.lineSent ? 'sending' : 'write';
  if (!i.title.mineSealed) return 'title';
  if (i.bind === 'together') return 'binding';
  return i.title.revealed && needsVote(i.title) ? 'vote' : 'pages';
}

/** Server ms of the last thing written, or of the start. */
export const lastAtOf = (y: Yarn): number => y.state.ats.at(-1) ?? y.startedAt;
export const toldAtOf = (y: Yarn): number => y.state.ats[y.state.length - 1] ?? lastAtOf(y);
export const isBecalmed = (y: Yarn, now: number): boolean => now - lastAtOf(y) > BECALMED_DAYS * DAY_MS;

export function bucketOf(i: FlowInput, now: number): Bucket {
  const view = viewOf(i);
  if (view === 'drifted' || view === 'bound') return null;
  if (view === 'write' || view === 'sending' || view === 'folded') {
    if (isBecalmed(i.yarn, now)) return 'becalmed';
    return view === 'folded' ? 'folded' : 'my-line';
  }
  const mustPick = view === 'vote' && !i.meta?.picks?.[i.me];
  return view === 'title' || mustPick || i.bind ? 'title-me' : 'title-floating';
}
