// Growth you can see happen: compares the garden with how it looked a moment ago, plays each new thing once, and
// remembers it as seen (spec 4.8, 8). On the first look it returns what grew while nobody was here.
import { useCallback, useEffect, useRef, useState } from 'react';
import { celebrate, floatText, haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { playOtterCall } from '@/kits/pet-otter-kit';
import type { PairScene } from '@/kits/pet-otter-kit';
import { COPY, POOLS } from '../content/copy';
import { ID } from '../logic/constants';
import { momentsSince, seenAfter } from '../logic/seen';
import type { Moment, Seen, Watched } from '../logic/seen';
import { fill, pick } from '../logic/text';
import type { Garden, Growing } from '../logic/useGarden';

const NOTHING: Seen = {};
const watch = (live: readonly Growing[]): Watched[] => live.map((g) => ({ itemId: g.item.id, view: g.view }));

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
  const { live, ready, loading, today } = garden;
  const { quietCalls } = useCoveSettings();
  const [seen, setSeen] = useMySetting<Seen>(`${ID}.seen`, NOTHING);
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
  const setMood = useCallback((scene: PairScene, ms: number): void => {
    setMoodState(scene);
    later(() => setMoodState('float'), ms);
  }, [later]);
  const cheer = useCallback((id?: string): void => {
    setMood('cheer', 3200);
    if (id) setRipple(id);
    celebrate('stars');
    sfx.play('levelup');
    haptics.success();
    if (!quietCalls) later(() => playOtterCall('chuckle', { memberId: garden.me.id }), 500);
  }, [setMood, later, quietCalls, garden.me.id]);

  useEffect(() => {
    if (!ready || loading) return;
    const last = before.current;
    before.current = new Map(live.map((g) => [g.item.id, g]));
    if (!last) {
      const news = momentsSince(seen, watch(live));
      setSince(news);
      // The detail screen has no cards, so it leaves the news for the garden to tell.
      if (wantsSince && news.length) { const next = seenAfter(seen, watch(live)); if (next) void setSeen(next); }
      return;
    }
    const changed: Growing[] = [];
    for (const g of live) {
      const was = last.get(g.item.id);
      const v = g.view;
      if (!was) { if (v.lanterns || v.stage === 'canopy') changed.push(g); continue; }
      const u = was.view;
      if (v.spans > u.spans) floatText(COPY.span, tipOf(g.item.id));
      if (v.lanterns > u.lanterns) {
        changed.push(g);
        setFresh((f) => ({ ...f, [g.item.id]: u.lanterns }));
        haptics.success();
        sfx.tone(660, 0.12, { delay: 0.3 });
        sfx.tone(880, 0.18, { delay: 0.44 });
        if (v.stage !== 'canopy' || u.stage === 'canopy') say(fill(pick(POOLS.lantern, `${g.item.id}${today}`), { title: g.item.title }));
      }
      if (v.fronds > u.fronds) changed.push(g);
      if (v.stage === 'canopy' && u.stage !== 'canopy') {
        changed.push(g);
        say(fill(pick(POOLS.canopy, g.item.id), { title: g.item.title }));
        cheer(g.item.id);
      }
      if (g.live.pearlAt !== undefined && was.live.pearlAt === undefined) {
        later(() => { sfx.play('pearl'); celebrate('pearls'); }, v.stage !== u.stage ? 900 : 0);
      }
    }
    if (changed.length) { const next = seenAfter(seen, watch(changed)); if (next) void setSeen(next); }
  }, [live, ready, loading, seen, setSeen, wantsSince, say, today, cheer, later]);

  return { mood, setMood, fresh, ripple, since, cheer };
}
