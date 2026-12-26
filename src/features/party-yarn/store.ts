// The only file that touches the Match kit's hooks and actions (spec 11.1). Everything else works with yarns.
import { useMemo } from 'react';
import { matchActions, useMatch, useMatches } from '@/core/match';
import type { ActionResult, MatchDoc } from '@/core/match';
import { db, useCollection, useMe } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { ID } from './config';
import { yarnGame } from './game';
import { seatOfTurn, turnOf } from './logic/rules';
import type { Claim, MemberId, Seat, Yarn, YarnConfig, YarnMove, YarnState } from './logic/types';

type YarnMatch = MatchDoc<YarnState, YarnMove, YarnConfig>;
const actions = matchActions(yarnGame);

/** An abandoned match (a year without a line) reads like one that drifted off. */
function yarnOf(id: string, m: YarnMatch | null | undefined): Yarn | null {
  if (!m || m.game !== ID || !m.state || !m.config) return null;
  const state = m.status === 'abandoned' && !m.state.drifted ? { ...m.state, drifted: true as const } : m.state;
  return { id, config: m.config, state, players: m.players, startedAt: m.startedAt };
}
const yarnsOf = (docs: readonly Doc<YarnMatch>[]): Yarn[] => docs.flatMap((d) => yarnOf(d.id, d.locked ? null : d.data) ?? []);

export const seatOf = (y: Yarn, me: MemberId): Seat => (y.players[1] === me ? 1 : 0);
export const isMyTurn = (y: Yarn, me: MemberId): boolean => turnOf(y.state) === seatOf(y, me);
export const isMyLine = (y: Yarn, t: number, me: MemberId): boolean => seatOfTurn(y.state, t) === seatOf(y, me);

/** Every yarn there is; the kit's own lists stop at twenty told ones and leave out drifted ones. */
export function useYarns(): { loading: boolean; yarns: Yarn[] } {
  const { docs, loading } = useCollection<YarnMatch>(yarnGame.collection);
  return useMemo(() => ({ loading: loading && docs.length === 0, yarns: yarnsOf(docs) }), [docs, loading]);
}
export const yarnNow = (id: string): Yarn | null => yarnOf(id, db.get<YarnMatch>(yarnGame.collection, id)?.data);
export const loadYarns = (): Promise<unknown> => db.load(yarnGame.collection);

/** The kit does its own tidying (stale and long finished matches) while this is mounted. */
export function useKitChores(): void { useMatches(yarnGame); }

export function useYarn(id: string): { loading: boolean; missing: boolean; yarn: Yarn | null; myTurn: boolean } {
  const me = useMe();
  const { loading, missing, match } = useMatch(yarnGame, id);
  return useMemo(() => {
    const yarn = yarnOf(id, match);
    return { loading, missing: missing || (match !== undefined && !yarn), yarn, myTurn: yarn !== null && isMyTurn(yarn, me.id) };
  }, [id, loading, missing, match, me.id]);
}

export const createYarn = (config: YarnConfig): Promise<ActionResult> => actions.create({ vs: 'partner', first: 'me', config });
export const playLine = (id: string, claim: Claim, len: number): Promise<ActionResult> => actions.play(id, { t: 'line', claim, len });
export const playDrift = (id: string): Promise<ActionResult> => actions.play(id, { t: 'drift' });
