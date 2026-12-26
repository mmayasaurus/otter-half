// Two halves, one on each of us: played once per member and Twin, on this phone, for ever.
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '@/core/ui';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import type { ItemBaseDef } from '@/kits/rpg-engine';
import { HeroFigure, ItemIcon } from '@/kits/rpg-art';
import { rpgLinks, rpgMoments } from '@/kits/rpg-save';
import { rpgSfx } from '@/kits/rpg-ui';
import { COPY, pick, say, TWIN_FEED } from '../copy';
import { useGear } from '../gear-context';
import { twinById } from '../logic/adapt';
import type { TwinPair } from '../logic/adapt';
import { useGearArt } from './WornPanel';

const LOCK_MS = 960;
const PLAY_MS = 1600;

function Duo({ twin, playing }: { twin: TwinPair; playing: boolean }) {
  const g = useGear();
  const left = g.seatA === g.me || !g.theirs ? g.mine : g.theirs;
  const right = left === g.mine ? g.theirs ?? g.mine : g.mine;
  const [leftArt, rightArt] = [useGearArt(left.worn), useGearArt(right.worn)];
  // each half rises from whoever wears it
  const leftHas = Object.values(left.worn).some((i) => i.baseId === twin.halves[0]);
  const [a, b] = leftHas ? twin.halves : [twin.halves[1], twin.halves[0]];
  const icon = (id: string, side: 'a' | 'b') => (
    <span className="gear-duo__icon" data-side={side}><ItemIcon baseId={id} art={g.c.get<ItemBaseDef>('item', id)?.art} rarity={1} size={56} /></span>
  );
  return (
    <div className="gear-duo" data-play={playing || undefined} aria-hidden="true">
      <HeroFigure look={left.hero.look} gearArt={leftArt} size={112} facing="right" pose={playing ? 'ready' : 'cheer'} />
      <HeroFigure look={right.hero.look} gearArt={rightArt} size={112} facing="left" pose={playing ? 'ready' : 'cheer'} />
      {icon(a, 'a')}{icon(b, 'b')}
      <svg className="gear-rings" width={50} height={30} viewBox="4 1 56 38" fill="none" stroke="currentColor" strokeWidth={5}>
        <circle cx="23" cy="20" r="14" /><circle cx="41" cy="20" r="14" /><path d="M36.6 6.8A14 14 0 0 1 37 20" stroke="currentColor" />
      </svg>
    </div>
  );
}

export function TwinCeremony() {
  const g = useGear();
  const reduced = useReducedMotion();
  const [twin, setTwin] = useState<TwinPair | null>(null);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const started = useRef(new Set<string>());

  const waiting = g.marksReady && !g.held && !open && g.theirs ? g.statsOf(g.me)?.twins.find((id) => !g.twinsSeen[id]) : undefined;
  const latest = useRef(g);
  useEffect(() => { latest.current = g; });
  useEffect(() => {
    if (!waiting || started.current.has(waiting)) return;
    const now = latest.current;
    const pair = twinById(waiting, now.c);
    if (!pair || !now.theirs) return;
    // marked first: a phone that closes mid-ceremony has still seen it
    started.current.add(waiting);
    now.markTwin(waiting);
    setTwin(pair);
    setOpen(true);
    setPlaying(!reduced);
    // the same line, in the same order, from either phone; the feed keeps one
    const [a, b] = now.seatA === now.me ? [now.mine, now.theirs] : [now.theirs, now.mine];
    const line = say(pick(TWIN_FEED, waiting), { a: a.hero.name, b: b.hero.name, twin: pair.name });
    rpgMoments.post('twin', line, { weight: 2, dedupeKey: `rpg.twin.${waiting}`, link: rpgLinks.gear() })
      .catch((err: unknown) => { if (import.meta.env.DEV) console.warn('[rpg-gear] the feed line stayed here', err); });
  }, [waiting, reduced]);

  useEffect(() => {
    if (!open) return;
    const wake = (): void => { rpgSfx.splice(); haptics.success(); celebrate('stars'); };
    if (!playing) return;
    const timers = [setTimeout(wake, LOCK_MS), setTimeout(() => setPlaying(false), PLAY_MS)];
    return () => timers.forEach(clearTimeout);
  }, [open, playing]);
  useEffect(() => { if (open && reduced) { rpgSfx.splice(); haptics.success(); } }, [open, reduced]);

  if (!twin) return null;
  return (
    <Dialog
      open={open} onClose={() => setOpen(false)} title={COPY.twinWakes} tone="together" initialFocus={button}
      actions={<Button ref={button} block onClick={() => setOpen(false)}>{COPY.onward}</Button>}
    >
      <div className="flex flex-col gap-3 text-center" data-testid="twin-ceremony" onClick={() => setPlaying(false)}>
        <Duo twin={twin} playing={playing} />
        <h3 className="font-display text-2xl leading-tight font-semibold">{twin.name}</h3>
        <p className="leading-snug text-ink-2">{twin.line}</p>
      </div>
    </Dialog>
  );
}
