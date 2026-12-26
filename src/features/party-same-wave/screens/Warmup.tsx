// Three of Barnacle's clues, alone and offline (spec 3.11, 4.7). His positions are opinions, and he stands by them.
import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, useMe } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Button, Card, Screen, Stack } from '@/core/ui';
import { barnacle, finishPlay } from '@/kits/party-play-kit';
import { HostLine, Meter, PromptCard } from '@/kits/party-stage-kit';
import { BuoyLine } from '../components/BuoyLine';
import { StepButtons } from '../components/StepButtons';
import { MARK_START, MODULE_ID, NUMBER_SETTING, WARMUP_LINES, WARMUP_OF, WARM_BEST_SETTING, WARM_SEEN_SETTING } from '../config';
import { bandCaption } from '../content/lines';
import { WARMUPS } from '../content/warmups';
import type { Warmup as Item } from '../content/warmups';
import { BAND_NAMES, scoreLine } from '../logic/score';
import { apartText, revealText } from '../logic/text';
import { pickWarmups } from '../logic/warmup';
import { BAND_TONE } from './BuoyReveal';

interface Run { seed: string; items: Item[]; startedOver: boolean }

export function Warmup() {
  const nav = useNav();
  const me = useMe();
  const reduced = useReducedMotion();
  const [seen, setSeen] = useMySetting<string[]>(WARM_SEEN_SETTING, []);
  const [best, setBest] = useMySetting(WARM_BEST_SETTING, 0);
  const [showNumber] = useMySetting(NUMBER_SETTING, false);
  const deal = (): Run => { const seed = newId(); return { seed, ...pickWarmups(WARMUPS, seen, seed) }; };
  const [run, setRun] = useState<Run>(deal);
  const [at, setAt] = useState(0);
  const [pos, setPos] = useState(MARK_START);
  const [marks, setMarks] = useState<number[]>([]);
  const [newBest, setNewBest] = useState(false);
  const closing = useRef(false);

  const item = run.items[at];
  const locked = marks.length > at;
  const total = marks.reduce((n, m, i) => n + scoreLine(run.items[i]!.pos, m).points, 0);
  const over = at >= WARMUP_LINES;

  const lock = (): void => {
    if (!item || locked) return;
    const { band } = scoreLine(item.pos, pos);
    setMarks((l) => [...l, pos]);
    sfx.play('place');
    if (band === 'on') { sfx.tone(880, 0.5, { type: 'triangle', delay: 0.2, volume: 0.7 }); haptics.success(); } else { sfx.play('splash', { delay: 0.15, volume: 0.7 }); haptics.medium(); }
  };
  const close = async (): Promise<void> => {
    if (closing.current) return;
    closing.current = true;
    const ids = run.items.map((w) => w.id);
    await setSeen(run.startedOver ? ids : [...new Set([...seen, ...ids])]);
    if (total > best) { setNewBest(best > 0); await setBest(total); }
    await finishPlay({ id: `warm.${day.today()}.${me.id}`, moduleId: MODULE_ID }, { tier: 'quick', outcome: { kind: 'shared' }, participants: [me.id], feed: null });
  };
  const next = (): void => {
    if (at + 1 >= WARMUP_LINES) close().catch((err) => console.warn('[party-same-wave] warm-up', err));
    setAt(at + 1);
    setPos(MARK_START);
  };
  const more = (): void => { closing.current = false; setNewBest(false); setRun(deal()); setAt(0); setMarks([]); setPos(MARK_START); };

  if (over) {
    return (
      <Screen title="Warm-up" back={() => nav.back()} footer={(
        <Stack gap={2}><Button size="lg" block onClick={more}>Three more</Button><Button variant="ghost" block onClick={() => nav.back()}>Back</Button></Stack>
      )}>
        <Stack gap={4}>
          <Card padded="lg">
            <h2 className="mb-4 text-center font-display text-3xl font-semibold">{total} of {WARMUP_OF}</h2>
            <Meter value={total} of={WARMUP_OF} label="against Barnacle's buoys" />
            <p className="nums mt-4 text-center font-semibold">{newBest ? 'A new personal best: ' : 'Personal best: '}{Math.max(best, total)} of {WARMUP_OF}</p>
          </Card>
          <HostLine text={barnacle.line(total * 2 >= WARMUP_OF ? 'solo-win' : 'solo-loss', run.seed)} />
        </Stack>
      </Screen>
    );
  }
  if (!item) return null;
  const score = locked ? scoreLine(item.pos, marks[at]!) : null;
  return (
    <Screen title="Warm-up" subtitle={`Line ${at + 1} of ${WARMUP_LINES}`} back={() => nav.back()} footer={locked
      ? <Button size="lg" block onClick={next}>{at + 1 < WARMUP_LINES ? 'Next line' : 'Add it up'}</Button>
      : <Button size="lg" block onClick={lock}>Lock in</Button>}>
      <div key={item.id} className="flex flex-col gap-4">
        <HostLine text="Barnacle says:" />
        <PromptCard size="lg" text={`“${item.clue}”`} />
        <BuoyLine left={item.left} right={item.right} marker={locked ? marks[at]! : pos} who={me} showNumber={showNumber && !locked}
          {...(score ? { target: item.pos, showRings: true, breach: true } : { onMarker: setPos })} />
        {score ? (
          <motion.div role="status" data-band={score.band} className={`rounded-card px-4 py-3.5 ${BAND_TONE[score.band]}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: reduced ? 0 : 0.35 }}>
            <p className="font-display text-xl font-semibold leading-tight">{BAND_NAMES[score.band]} · {score.points}</p>
            <p className="nums mt-0.5 text-[0.9375rem] font-bold text-ink-2">{apartText(score.d)}</p>
            <p className="mt-2 leading-snug">{bandCaption(run.seed, at, score.band)}</p>
            <p className="mt-1 text-sm leading-snug text-ink-2">Barnacle stands by it.</p>
            <p className="sr-only">{revealText({ clue: item.clue, target: item.pos, mark: marks[at]! }, 'Barnacle', 'You')}</p>
          </motion.div>
        ) : <StepButtons value={pos} onChange={setPos} />}
      </div>
    </Screen>
  );
}
