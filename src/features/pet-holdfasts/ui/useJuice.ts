// Growth you can see happen: compares the garden with how it looked a moment ago, plays each new thing once, and
// remembers it as seen (spec 4.8, 8). On the first look it returns what grew while nobody was here.
import { useCallback, useEffect, useRef, useState } from 'react';
import { celebrate, floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { db } from '@/core/sdk';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { playOtterCall } from '@/kits/pet-otter-kit';
import type { PairScene } from '@/kits/pet-otter-kit';
import { COPY, POOLS } from '../content/copy';
import { ID, MINE, PAW_WINDOW_MS } from '../logic/constants';
import { momentsSince, seenAfter } from '../logic/seen';
import type { Moment, Seen, Watched } from '../logic/seen';
import { fill, pick } from '../logic/text';
import type { Garden, Growing } from '../logic/useGarden';

const watch = (live: readonly Growing[], me: string): Watched[] => live.map((g) => ({ itemId: g.item.id, mine: g.live.plantedBy === me, view: g.view }));
const seenBy = (me: string): Seen | undefined => db.get<{ seen?: Seen }>(MINE, me)?.data.seen;
/** Writes down what has now been shown. Private to me, on all my devices. */
function markSeen(me: string, live: readonly Growing[]): void {
  const next = seenAfter(seenBy(me), watch(live, me));
  if (next) void db.merge(MINE, me, { seen: next }, { private: true }).catch((error: unknown) => console.warn(`[${ID}] could not write down what was shown`, error));
}

/** Where the tip of a stalk is on the screen, for a floating "+1 span". */
function tipOf(id: string): { x: number; y: number } | null {
  const box = document.querySelector(`[data-stalk="${CSS.escape(id)}"]`)?.getBoundingClientRect();
  return box && box.width > 0 ? { x: box.left + box.width / 2, y: Math.max(40, box.top) } : null;
}

export interface Juice {
  mood: PairScene;
  setMood(scene: PairScene, ms: number): void;
  fresh: Record<string, number>;
  ripple?: string;
  /** what grew before I came in; set once */
  since: Moment[] | null;
  /** the big one, also used when a "since you were here" card tells of a canopy */
  cheer(id?: string): void;
}

export function useJuice(garden: Garden, say: (line: string) => void, opts: { since: boolean }): Juice {
  const { live, ready, loading, today, at } = garden;
  const [{ quietCalls }] = useCoveSettings();
  const me = garden.me.id;
  // Not even the still stars core shows instead: the light in the garden is enough (spec 8).
  const reduced = useReducedMotion();
  const [known, setKnown] = useState(false);
  const [mood, setMoodState] = useState<PairScene>('float');
  const [fresh, setFresh] = useState<Record<string, number>>({});
  const [ripple, setRipple] = useState<string>();
  const [since, setSince] = useState<Moment[] | null>(null);
  const before = useRef<Map<string, Growing> | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const wantsSince = opts.since;

  const later = useCallback((fn: () => void, ms: number): void => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => { for (const t of all) clearTimeout(t); all.clear(); };
  }, []);
  // Until this has been read there is no telling what is news: a fallback would replay everything.
  useEffect(() => {
    let on = true;
    const done = (): void => { if (on) setKnown(true); };
    void db.load(MINE).then(done, done);
    return () => { on = false; };
  }, []);
  const setMood = useCallback((scene: PairScene, ms: number): void => {
    setMoodState(scene);
    later(() => setMoodState('float'), ms);
  }, [later]);
  const cheer = useCallback((id?: string): void => {
    setMood('cheer', 3200);
    if (id) setRipple(id);
    if (!reduced) celebrate('stars');
    sfx.play('levelup');
    haptics.success();
    if (!quietCalls) later(() => playOtterCall('chuckle', { memberId: me }), 500);
  }, [setMood, later, quietCalls, me, reduced]);

  useEffect(() => {
    if (!ready || loading || !known) return;
    const last = before.current;
    before.current = new Map(live.map((g) => [g.item.id, g]));
    if (!last) {
      if (!wantsSince) return;
      setSince(momentsSince(seenBy(me), watch(live, me)));
      // The detail screen has no cards, so it leaves the news for the garden to tell.
      markSeen(me, live);
      return;
    }
    const changed: Growing[] = [];
    for (const g of live) {
      const was = last.get(g.item.id);
      const v = g.view;
      if (!was) { changed.push(g); continue; }
      const u = was.view;
      // A mark that settles by itself after a day does so without a word: the bulb is simply lit.
      const quiet = was.live.open.some((o) => o.at + PAW_WINDOW_MS <= at);
      if (v.spans > u.spans && !quiet) floatText(COPY.span, tipOf(g.item.id));
      if (v.lanterns > u.lanterns) {
        changed.push(g);
        setFresh((f) => ({ ...f, [g.item.id]: u.lanterns }));
        if (!quiet) {
          haptics.success();
          sfx.tone(660, 0.12, { delay: 0.3 });
          sfx.tone(880, 0.18, { delay: 0.44 });
        }
        if (!quiet && (v.stage !== 'canopy' || u.stage === 'canopy')) say(fill(pick(POOLS.lantern, `${g.item.id}${today}`), { title: g.item.title }));
      }
      if (v.fronds > u.fronds) changed.push(g);
      if (v.stage === 'canopy' && u.stage !== 'canopy') {
        changed.push(g);
        say(fill(pick(POOLS.canopy, g.item.id), { title: g.item.title }));
        cheer(g.item.id);
      }
      if (g.live.pearlAt !== undefined && was.live.pearlAt === undefined) {
        later(() => { sfx.play('pearl'); if (!reduced) celebrate('pearls'); }, v.stage !== u.stage ? 900 : 0);
      }
    }
    if (changed.length) markSeen(me, changed);
  }, [live, ready, loading, known, me, wantsSince, say, today, at, cheer, later, reduced]);

  return { mood, setMood, fresh, ripple, since, cheer };
}
