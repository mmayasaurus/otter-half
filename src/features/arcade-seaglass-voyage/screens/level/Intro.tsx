// Before a level: what to do, how many moves (comfort spelled out), what is new, and both partners' stars.
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, OtterAvatar, Screen, Section, Sheet, cx } from '@/core/ui';
import { ComfortPicker, useComfort } from '@/kits/arcade-kit';
import { ObjectiveBar, SG_SIZE, createState, objectiveLabel, type CurrentSpec, type LevelDef } from '@/kits/arcade-seaglass-kit';
import type { Doc } from '@/core/sdk';
import { chapterInfo, OPEN_SEA_INFO } from '../../content/chapters';
import { COMFORT_FOOTER, MOORED_LINES, TIPS, describeComfort, pick } from '../../content/copy';
import type { Voyage } from '../../data/store';
import { GAME_ID } from '../../logic/constants';
import type { AttemptRun } from '../../logic/attempt';
import { chapterOf, isOpenSea, leagueOf, movesText, tipsFor, withComfort } from '../../logic/levels';
import type { RescueDoc } from '../../logic/types';
import { NoteBubble, SentBottle, StarColumns } from '../bits';

export const placeName = (n: number): string => (isOpenSea(n) ? `${OPEN_SEA_INFO.name} · League ${leagueOf(n)}` : chapterInfo(chapterOf(n)).name);

/** A small picture of the board with the drifting row marked. */
function CurrentCard({ spec }: { spec: CurrentSpec }) {
  const Arrow = spec.dir === 1 ? ArrowRight : ArrowLeft;
  return (
    <Card variant="flat" padded="sm" className="flex items-center gap-4">
      <span aria-hidden="true" className="relative grid flex-none gap-px rounded-control bg-surface-2 p-1.5" style={{ gridTemplateColumns: `repeat(${SG_SIZE.cols}, 9px)` }}>
        {Array.from({ length: SG_SIZE.cols * SG_SIZE.rows }, (_, i) => (
          <span key={i} className={cx('h-[9px] rounded-[3px]', Math.floor(i / SG_SIZE.cols) === spec.row ? 'bg-primary' : 'bg-line')} />
        ))}
        <Arrow size={22} strokeWidth={3.5} className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-primary p-0.5 text-primary-ink" style={{ top: 6 + spec.row * 10 + 4.5 }} />
      </span>
      <p className="min-w-0 text-sm">
        <strong>The current:</strong> row {spec.row + 1} slides one tile to the {spec.dir === 1 ? 'right' : 'left'} every {spec.every} moves.
      </p>
    </Card>
  );
}

export interface IntroProps {
  n: number;
  level: LevelDef;
  voyage: Voyage;
  /** My saved board for this level, if any. */
  saved: AttemptRun | null;
  /** That board is out with my partner. */
  moored: boolean;
  /** A board of this level my partner sent back. */
  returned: Doc<RescueDoc> | undefined;
  busy: boolean;
  /** The board left for my partner a moment ago. */
  justSent: boolean;
  onResume(): void;
  onFresh(): void;
  onTakeOver(): void;
}

export function Intro({ n, level, voyage, saved, moored, returned, busy, justSent, onResume, onFresh, onTakeOver }: IntroProps) {
  const nav = useNav();
  const { chart, me, partner } = voyage;
  const [comfort] = useComfort(GAME_ID);
  const [picking, setPicking] = useState(false);
  const preview = useMemo(() => createState(withComfort(level, comfort), 1), [level, comfort]);
  const tips = useMemo(() => tipsFor(n), [n]);
  const marks = chart.marks.get(n);
  const pass = chart.passedToMe.has(n) ? voyage.rescues.find((r) => r.data.kind === 'pass' && r.data.level === n && r.data.status === 'open' && r.data.from !== me.id) : undefined;
  const name = partner?.name ?? 'your partner';

  const footer = moored ? (
    <div className="flex flex-col gap-2">
      <Button block size="lg" loading={busy} onClick={onTakeOver}>Play it myself instead</Button>
      <Button block variant="secondary" onClick={onFresh}>Start fresh</Button>
    </div>
  ) : returned ? (
    <div className="flex flex-col gap-2">
      <Button block size="lg" onClick={() => nav.go(`/rescue/${returned.id}`)}>Watch what they did</Button>
      <div className="flex gap-2">
        {saved && <Button className="flex-1" variant="secondary" onClick={onResume}>Resume · {saved.state.movesLeft} left</Button>}
        <Button className="flex-1" variant="secondary" onClick={onFresh}>{saved ? 'Start fresh' : 'Dip in'}</Button>
      </div>
    </div>
  ) : saved ? (
    <div className="flex flex-col gap-2">
      <Button block size="lg" onClick={onResume}>Resume · {saved.state.movesLeft} {saved.state.movesLeft === 1 ? 'move' : 'moves'} left</Button>
      <Button block variant="secondary" onClick={onFresh}>Start fresh</Button>
    </div>
  ) : <Button block size="lg" onClick={onFresh}>Dip in</Button>;

  return (
    <Screen title={`Level ${n}`} subtitle={placeName(n)} back tone="play" footer={footer}>
      <div className="flex flex-col gap-5 pt-3 pb-4" data-testid="sgv-intro">
        {moored && justSent && <SentBottle />}
        {moored && (
          <Card tone="play" className="flex items-center gap-3" data-testid="sgv-moored">
            <OtterAvatar look={partner?.otter} size={56} mood="happy" />
            <div className="min-w-0">
              <p className="font-display text-lg">Moored with {name}</p>
              <p className="text-sm text-ink-2">Waiting for their three moves. {pick(MOORED_LINES, n)(name)}</p>
            </div>
          </Card>
        )}
        {returned && (
          <Card tone="shell" className="flex flex-col gap-3">
            <p className="font-bold">{name} took the wheel on your board.</p>
            {returned.data.backNote && <NoteBubble member={partner} note={returned.data.backNote} />}
            {moored && <Button variant="secondary" onClick={() => nav.go(`/rescue/${returned.id}`)}>Watch what they did</Button>}
          </Card>
        )}
        {pass && (
          <Card tone="play" className="flex flex-col gap-2">
            <p className="font-bold">{name} passed this one to you.</p>
            {pass.data.note && <NoteBubble member={partner} note={pass.data.note} />}
          </Card>
        )}
        {level.band === 'choppy' && (
          <p className="flex items-center gap-2 rounded-card bg-warn-soft px-4 py-2.5 text-sm font-bold"><Waves size={20} aria-hidden="true" className="flex-none" />Choppy water — a tougher one. Unlimited tries, as always.</p>
        )}

        <Card className="flex flex-col gap-3">
          <ObjectiveBar state={preview} />
          <ul className="flex flex-col gap-0.5">
            {level.objectives.map((o, i) => <li key={i}>{objectiveLabel(o)}</li>)}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-line pt-3">
            <span className="font-display text-lg nums" data-testid="sgv-moves">{movesText(level, comfort)}</span>
            <Button size="sm" variant="ghost" icon={Waves} onClick={() => setPicking(true)}>Comfort</Button>
          </div>
        </Card>

        {tips.map((key) => (
          <Card key={key} tone="shell" className="flex flex-col gap-1">
            <Badge tone="shell" className="self-start">New</Badge>
            <p className="font-display text-lg leading-tight">{TIPS[key].title}</p>
            <p className="text-sm text-ink-2">{TIPS[key].body}</p>
          </Card>
        ))}

        {level.current ? <CurrentCard spec={level.current} /> : <p className="text-sm text-ink-2">Still water: no current here.</p>}

        <Section title="Stars so far">
          <StarColumns me={me} partner={partner} mine={marks?.mine} theirs={marks?.theirs} />
        </Section>
      </div>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Comfort" tone="play">
        <ComfortPicker gameId={GAME_ID} describe={describeComfort} />
        <p className="mt-3 text-sm text-ink-2">{COMFORT_FOOTER}</p>
      </Sheet>
    </Screen>
  );
}
