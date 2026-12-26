// The tide pool and the join: two halves found, one tap, one click of shell on shell (spec 4.10, section 8).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, toast } from '@/core/ui';
import { ItemArt, Sparkles } from '../art';
import { itemLabel } from '../components';
import { DAY_MS } from '../config';
import { useLogbook, useWorld } from '../context';
import { winnerOf } from '../sets';
import { t } from '../strings';
import type { SetItem } from '../types';

/** Ids that joined the list while this screen was open; each stays "fresh" for a moment. */
export function useFresh(ids: readonly string[]): ReadonlySet<string> {
  const known = useRef<ReadonlySet<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const key = ids.join('|');
  // One timer per arrival: the next one must not stop the clock of the one before it.
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running) clearTimeout(timer);
      running.clear();
    };
  }, []);
  useEffect(() => {
    const now = new Set(key ? key.split('|') : []);
    const before = known.current;
    known.current = now;
    const added = before ? [...now].filter((id) => !before.has(id)) : [];
    if (added.length === 0) return;
    setFresh((old) => new Set([...old, ...added]));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setFresh((old) => new Set([...old].filter((id) => !added.includes(id))));
    }, 2500);
    timers.current.add(timer);
  }, [key]);
  return fresh;
}

/** Two matching halves with a button between them. */
export function JoinPair({ left, right }: { left: SetItem; right: SetItem }) {
  const { core, keepsakes } = useLogbook();
  const [busy, setBusy] = useState(false);
  const join = async (): Promise<void> => {
    setBusy(true);
    try {
      if (await keepsakes.trade(left.id, right.id)) toast(t.any('join', { name: left.name }, { seed: left.id }), { icon: left.icon, tone: 'good' });
    } catch (error) {
      core.ports.report('a join', error);
      toast(t('join.failed'), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-3">
      <span className="flex shrink-0" aria-hidden="true">
        <FreshHalf item={left} size={66} />
        <span className="-ml-9"><FreshHalf item={right} size={66} /></span>
      </span>
      <span className="min-w-0 flex-1 font-bold text-ink">{left.name}</span>
      <Button size="sm" loading={busy} onClick={() => void join()} aria-label={`${t('sets.join')}: ${left.name}`}>{t('sets.join')}</Button>
    </div>
  );
}

/** A half in the pool; one that washed up lately rocks as if the wave had just left it. */
export function FreshHalf({ item, size }: { item: SetItem; size: number }) {
  const world = useWorld();
  const found = winnerOf(world?.item(item.id))?.draw.at ?? 0;
  const fresh = world !== null && world.now - found < DAY_MS / 2;
  return <span className={fresh ? 'mk-rock inline-block' : 'inline-block'}><ItemArt item={item} size={size} /></span>;
}

/** A whole in the album. Joined a moment ago, on either phone: its halves slide together once more. */
export function Whole({ left, right, size, justJoined }: { left: SetItem; right: SetItem; size: number; justJoined: boolean }) {
  const still = useReducedMotion();
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!justJoined) return;
    const timer = setTimeout(() => {
      sfx.play('match');
      haptics.success();
    }, still ? 0 : 330);
    return () => clearTimeout(timer);
  }, [justJoined, still]);
  if (!justJoined || still) {
    return <span ref={box} role="img" aria-label={itemLabel(left, 'kept')}><ItemArt item={left} whole size={size} /></span>;
  }
  const slide = (from: number, over: number) => ({
    initial: { x: from, rotate: from / 3 },
    animate: { x: [from, over, 0], rotate: [from / 3, 0, 0] },
    transition: { duration: 0.46, times: [0, 0.75, 1] },
  });
  return (
    <span ref={box} className="mk-join" role="img" aria-label={itemLabel(left, 'kept')}>
      <motion.span className="col-start-1 row-start-1" {...slide(-34, 2)}><ItemArt item={left} size={size} /></motion.span>
      <motion.span className="col-start-1 row-start-1" {...slide(34, -2)}><ItemArt item={right} size={size} /></motion.span>
      <Sparkles size={size * 1.5} />
    </span>
  );
}

/** Celebrates when a shelf fills up while its page is open. Returns whether that just happened. */
export function useJustCompleted(complete: boolean): boolean {
  const was = useRef(complete);
  const [now, setNow] = useState(false);
  useEffect(() => {
    const before = was.current;
    was.current = complete;
    if (!complete || before) return;
    setNow(true);
    const timer = setTimeout(() => {
      celebrate('shells');
      sfx.play('win');
    }, 700);
    return () => clearTimeout(timer);
  }, [complete]);
  return now;
}
