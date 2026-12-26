// Practice with Pebble: any single splash. The picker, one round, and the card after it (spec 3.5).
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { newId, useMe, usePartner } from '@/core/sdk';
import { Button, Card, OtterAvatar, Screen } from '@/core/ui';
import { newSeed, seedFrom, useComfort } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { COPY, fill, pebbleLine, ribbonLine } from '../content/copy';
import { useSplashRecords } from '../data/useSplashRecords';
import { roundWinner } from '../logic/series';
import { GAME_ID } from '../logic/types';
import type { SplashId, SplashScore } from '../logic/types';
import { SPLASHES } from '../splashes';
import { BotFrame, BotRound, VersusHud } from '../ui/BotRound';
import { SplitResult } from '../ui/SplitResult';
import { COMFORT_WORD, PEBBLE_LOOK, memberSide, pebbleSide } from '../ui/sides';

export function PracticePicker() {
  const nav = useNav();
  const partner = usePartner();
  const [comfort] = useComfort(GAME_ID);
  const { mine, theirs } = useSplashRecords();
  return (
    <Screen title={COPY.modes.practice.title} tone="play">
      <div className="flex flex-col gap-4 pt-2" data-testid="sd-picker">
        <div className="flex items-center gap-3">
          <OtterAvatar look={PEBBLE_LOOK} size={72} mood="calm" title={COPY.pebble} />
          <p className="relative rounded-card bg-surface px-4 py-2.5 font-bold shadow-card" data-testid="sd-level">{fill(COPY.practice.level, { level: COMFORT_WORD[comfort].toLowerCase() })}</p>
        </div>
        <Card tone="play" onClick={() => nav.go('/practice/series')} data-testid="sd-bot-series">
          <span className="flex items-center gap-3 text-left">
            <span className="text-4xl" aria-hidden="true">🏁</span>
            <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight">{COPY.practice.series}</span><span className="block text-sm text-ink-2">{COPY.practice.seriesBlurb}</span></span>
            <ChevronRight size={22} aria-hidden="true" />
          </span>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          {SPLASHES.map((s) => {
            const parts = [mine[s.id] && fill(COPY.practice.you, { n: mine[s.id]!.points }), partner && theirs[s.id] && fill(COPY.practice.them, { name: partner.name, n: theirs[s.id]!.points })].filter(Boolean);
            return (
              <Card key={s.id} onClick={() => nav.go(`/practice/${s.id}`)} data-testid={`sd-tile-${s.id}`} className="h-full">
                <span className="flex h-full flex-col gap-1 text-left">
                  <span className="flex size-12 items-center justify-center rounded-pill bg-cove-soft text-3xl" aria-hidden="true">{s.icon}</span>
                  <span className="font-display text-lg leading-tight">{s.title}</span>
                  <span className="text-sm text-ink-2">{s.blurb}</span>
                  <span className="mt-auto truncate pt-1 text-sm font-extrabold nums">{parts.length ? parts.join(' · ') : <span className="font-semibold text-ink-3">{COPY.practice.none}</span>}</span>
                </span>
              </Card>
            );
          })}
        </div>
      </div>
    </Screen>
  );
}

export function PracticeSplash({ id }: { id: SplashId }) {
  const nav = useNav();
  const me = useMe();
  const { record } = useSplashRecords();
  const [round, setRound] = useState(() => ({ key: newId(), seed: newSeed() }));
  const [over, setOver] = useState<{ mine: SplashScore; pebble: SplashScore; level: ComfortLevel } | null>(null);
  const home = (): void => nav.go('/', { replace: true });
  if (!over) {
    return (
      <BotRound
        key={round.key} id={id} seedFor={(n) => (n === 0 ? round.seed : seedFrom(round.seed, 'again', n))} hud={<VersusHud />} onQuit={() => nav.go('/practice', { replace: true })}
        onDone={(mine, pebble, level) => {
          record(id, mine, level);
          setOver({ mine, pebble, level });
        }}
      />
    );
  }
  const a = over.mine.points;
  const b = over.pebble.points;
  return (
    <BotFrame hud={<VersusHud />} onQuit={home}>
      <SplitResult
        splash={id} me={memberSide(me, over.level)} them={pebbleSide(over.level)} mine={over.mine} theirs={over.pebble} outcome={roundWinner(a, b)}
        ribbon={ribbonLine(a, b, { a: me.name, b: COPY.pebble }, round.seed)}
      >
        <p className="text-center font-bold text-ink-2">{pebbleLine(a, b, round.seed)}</p>
        <Button block size="lg" onClick={() => { setOver(null); setRound({ key: newId(), seed: newSeed() }); }} data-testid="sd-again">{COPY.practice.again}</Button>
        <div className="flex gap-2">
          <Button className="flex-1" variant="secondary" onClick={() => nav.go('/practice', { replace: true })}>{COPY.practice.another}</Button>
          <Button className="flex-1" variant="ghost" onClick={home}>{COPY.practice.done}</Button>
        </div>
      </SplitResult>
    </BotFrame>
  );
}
