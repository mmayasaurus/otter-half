// "Into the reef": what the round added, as shared totals only, and where it went.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { celebrate } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection, useConnection, useDoc } from '@/core/sdk';
import { Chip, Row } from '@/core/ui';
import { DeckCompleteCeremony, useDeck } from '@/kits/party-deck-kit';
import { leaveTo, matchLine, useFinishReceipt, useModuleSessions } from '@/kits/party-play-kit';
import { SessionShell, SummaryCard } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { AREAS, stageName, stageOf } from '../areas';
import { roundLine, settle } from '../commit';
import { deckOf } from '../decks';
import { growthOf } from '../reef';
import { pickLabel, piecesLine, totalsLine } from '../rules';
import type { RoundOutcome } from '../rules';
import { COLL, MODULE_ID } from '../types';
import type { KyCoral, KyMode, KyRound } from '../types';
import type { RoundData } from '../useRound';
import { useStart } from '../useStart';
import { titleOf } from './AnswerFlow';

/** "You matched on 3 of 5": only questions both answered can match. */
export const matched = (o: RoundOutcome): string => matchLine(o.totals.twins, o.steps.filter((s) => s.both).length);

/** Settles a fully watched round when it can, and again when the connection returns. */
export function useSettle(round: RoundData, ready: boolean): 'open' | 'later' | 'done' {
  const { online } = useConnection();
  const [state, setState] = useState<'open' | 'later'>('open');
  const settled = round.mine?.settled !== undefined;
  const latest = useRef(round);
  latest.current = round;
  useEffect(() => {
    if (!ready || settled || !online) return undefined;
    const { session, pair, outcome } = latest.current;
    if (!session) return undefined;
    let alive = true;
    settle(session, pair, outcome, roundLine(session.mode as KyMode, outcome, matched(outcome)))
      .then((r) => { if (alive && r === 'later') setState('later'); })
      .catch((err: unknown) => { console.warn(`[${MODULE_ID}] could not settle a round`, err); if (alive) setState('later'); });
    return () => { alive = false; };
  }, [ready, settled, online]);
  return settled ? 'done' : online ? state : 'later';
}

export function SummaryView({ round, partner, fresh, onExit }: { round: RoundData; partner: Who; fresh: boolean; onExit: () => void }): JSX.Element {
  const nav = useNav();
  const { session, family, pair, outcome, id } = round;
  const launch = session?.launch;
  const settled = useSettle(round, round.complete && round.revealed.length > 0);
  const receipt = useFinishReceipt(id);
  const { doc } = useDoc<KyRound>(COLL.rounds, id);
  const { docs: coral } = useCollection<KyCoral>(COLL.coral);
  const { canBank } = useModuleSessions(MODULE_ID);
  const { start, busy } = useStart();
  const deck = useDeck(deckOf(family));
  const [ceremonySeen, setCeremonySeen] = useState(false);

  // The claimed totals are what both phones agree on; my own reading stands in until they are there.
  const totals = doc?.data?.totals ?? outcome.totals;
  const areas = doc?.data?.areas ?? outcome.areas;
  const growth = useMemo(() => growthOf(coral.flatMap((d) => (d.data ? [{ id: d.id, c: d.data }] : [])), id), [coral, id]);
  const grown = AREAS.filter((a) => (areas[a.id] ?? 0) > 0);
  const crossed = fresh ? grown.filter((a) => stageOf(growth.after[a.id] ?? 0) > stageOf(growth.before[a.id] ?? 0)) : [];
  const party = crossed.length > 0;
  const cheered = useRef(false);
  useEffect(() => {
    if (!party || cheered.current) return;
    cheered.current = true;
    celebrate('stars');
  }, [party]);

  const splits = outcome.steps.flatMap((o) => {
    const card = round.card(o.step);
    if (!card) return [];
    return o.results.flatMap((r) => {
      if (r.family === 'me') {
        return r.kind === 'discovery' && r.answer && r.guess
          ? [{ label: `${pair.names[pair.members.indexOf(r.subject)]} · ${card.reef}`, a: `Guess: ${pickLabel(card, r.guess, pair.names)}`, b: `Answer: ${pickLabel(card, r.answer, pair.names)}` }] : [];
      }
      const [x, y] = pair.members.map((m) => r.views[m]?.pick);
      return r.kind === 'tellings' && x && y ? [{ label: card.reef, a: pickLabel(card, x, pair.names), b: pickLabel(card, y, pair.names) }] : [];
    });
  });
  const lines = [
    family === 'me' ? totalsLine(totals) : matched(outcome),
    `${piecesLine(totals.pieces)} added`,
    ...(family === 'me' && totals.twins > 0 ? [`Twin Tide on ${totals.twins}`] : []),
    ...(settled === 'later' ? ["Shells arrive when you're back online"] : []),
  ];
  const people: [Who, Who] = pair.members[0] === pair.me ? [round.me, partner] : [partner, round.me];
  const again = async () => {
    const r = canBank && session ? await start(session.mode as KyMode, session.config.length, session.pace === 'live') : 'full';
    if (r && typeof r === 'object') nav.go(`/s/${r.id}`, { replace: true });
    else if (r) nav.go('/', { replace: true });
  };
  const rewards = settled === 'done' ? receipt ?? round.mine?.settled : undefined;
  return (
    <SessionShell title={titleOf(family)} me={round.me} partner={partner} onExit={onExit}>
      <SummaryCard title="Into the reef" lines={lines} splits={splits} people={family === 'us' ? people : undefined}
        rewards={rewards ? { shells: rewards.shells, pearls: rewards.pearls } : undefined}
        primary={{ label: 'See the reef', onPress: () => nav.go('/reef') }}
        secondary={launch ? { label: 'Back to the evening', onPress: () => leaveTo(launch.returnTo) } : { label: busy ? 'Dealing…' : 'Another round', onPress: () => { void again(); } }}>
        <Row wrap gap={2} data-grown="">
          {grown.map((a) => <Chip key={a.id} size="sm">{a.title} +{areas[a.id]}</Chip>)}
        </Row>
        {crossed.length > 0 ? (
          <ul className="flex flex-col gap-1 text-[0.9375rem] font-semibold text-ink">
            {crossed.map((a) => <li key={a.id}>{a.title}: {stageName(growth.after[a.id] ?? 0)}</li>)}
          </ul>
        ) : null}
      </SummaryCard>
      {fresh && deck.justCompletedCycle && !ceremonySeen ? <DeckCompleteCeremony deck={deckOf(family)} onClose={() => setCeremonySeen(true)} /> : null}
    </SessionShell>
  );
}
