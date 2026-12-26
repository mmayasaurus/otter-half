// The shared totals and the title documents, written once per session whichever phone gets there first (spec 5.3). Pure.
import type { BatchOp } from '@/core/sdk';
import type { MemberId } from '@/kits/party-play-kit';
import { COUNTED, TALLIES, TALLIES_ID, TITLES } from '../config';
import { many } from './text';
import type { Summary, Tallies } from './types';

export const NO_TALLIES: Tallies = {
  sessions: 0, whichAnswered: 0, whichAgreed: 0, titles: 0, neverAnswered: 0, neverSame: 0, called: 0, discoveries: 0, stories: 0,
};

/** Nobody answered the same card: such a session is counted nowhere. */
export const counts = (s: Summary): boolean => s.answered > 0;

export function countOps(s: Summary, session: { id: string; steps: readonly { cardId: string; text: string }[] }, me: MemberId, at: number,
  isFresh: (titleId: string) => boolean): BatchOp[] {
  const inc = (field: keyof Tallies, by: number): BatchOp[] => (by === 0 ? [] : [{ op: 'inc', coll: TALLIES, id: TALLIES_ID, field, by }]);
  const ops: BatchOp[] = [
    { op: 'set', coll: COUNTED, id: session.id, data: { at, by: me }, opts: { ifRev: 0 } },
    ...inc('sessions', 1),
  ];
  if (s.kind === 'never') {
    ops.push(...inc('neverAnswered', s.answered), ...inc('neverSame', s.same), ...inc('called', s.insight[0] + s.insight[1]), ...inc('discoveries', s.discoveries));
    return ops;
  }
  ops.push(...inc('whichAnswered', s.answered), ...inc('whichAgreed', s.agreed), ...inc('titles', s.titles.filter((t) => isFresh(t.id)).length));
  for (const t of s.titles) {
    const step = session.steps[t.step]!;
    ops.push({
      op: 'merge', coll: TITLES, id: t.id, patch: {
        cardId: step.cardId, holder: t.holder, text: t.text, prompt: step.text, sessions: { [session.id]: at },
        ...(isFresh(t.id) ? { firstSessionId: session.id, firstAt: at, mintedBy: me } : {}),
      },
    });
  }
  return ops;
}

export function totalsLine(t: Tallies): string {
  return [many(t.titles, 'title', 'titles'), many(t.stories, 'story queued', 'stories queued'), many(t.discoveries, 'discovery', 'discoveries')].join(' · ');
}
export function deckLines(t: Tallies): string[] {
  return [
    t.whichAnswered > 0 ? `Which Otter?: matched on ${t.whichAgreed} of ${t.whichAnswered}` : '',
    t.neverAnswered > 0 ? `Never Have I Otter: matched on ${t.neverSame} of ${t.neverAnswered} · ${t.called} called` : '',
  ].filter(Boolean);
}
