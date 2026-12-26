// The door and the errand board.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, EmptyState, Sheet, cx, toast } from '@/core/ui';
import { HeroFigure } from '@/kits/rpg-art';
import { FrayMascot } from '@/kits/rpg-art-world';
import { RpgError, rpg, rpgErrorLine } from '@/kits/rpg-save';
import { errandById, errandsOn } from './adapters';
import { CoatPeg, DocketGlyph, PaperFlag } from './bits';
import { sendErrand } from './deeds';
import { backLine, useLodge } from './lodge';
import { HOUR_MS } from './model';
import type { ErrandRow, ErrandView, Slot } from './model';
import { T, say } from './strings';

const LEAVE_MS = 420;
/** What just happened to a row while somebody was looking at it. */
function useRowNews(row: ErrandRow): { leaving: boolean; waved: boolean; moved: boolean } {
  const calm = useReducedMotion();
  const waved = row.s === 'out' && row.waved;
  const was = useRef({ s: row.s, waved });
  const [leaving, setLeaving] = useState(false);
  const [news, setNews] = useState({ waved: false, moved: false });
  useEffect(() => {
    const before = was.current;
    was.current = { s: row.s, waved };
    if (before.s === 'out' && row.s === 'out' && waved && !before.waved) setNews((n) => ({ ...n, waved: true }));
    if (before.s !== 'free' || row.s !== 'out') return undefined;
    setNews({ waved: false, moved: true });
    if (calm) return undefined;
    setLeaving(true);
    const timer = setTimeout(() => setLeaving(false), LEAVE_MS);
    return () => { clearTimeout(timer); setLeaving(false); };
  }, [row.s, waved, calm]);
  return { leaving, ...news };
}

const whistle = (): void => {
  sfx.tone(880, 0.14, { type: 'sine', volume: 0.22, slideTo: 1175 });
  sfx.tone(1175, 0.22, { type: 'sine', volume: 0.2, slideTo: 988, delay: 0.18 });
};

export function DoorRow({ row }: { row: ErrandRow }): ReactNode {
  const nav = useNav();
  const { hero, nameOf, meId, index, at, online, levels, party } = useLodge();
  const { leaving, waved, moved } = useRowNews(row);
  const [busy, setBusy] = useState(false);
  const build = hero(row.ownerId);
  if (!build) return null;
  const { name } = build;
  const errand = row.s === 'free' ? undefined : errandById(index, row.errandId)?.name;

  const wave = async (timerId: string): Promise<void> => {
    setBusy(true);
    try {
      await rpg.sendOff(timerId);
      whistle();
      haptics.light();
    } catch (err) {
      if (!(err instanceof RpgError)) throw err;
      toast(err.reason === 'stale' ? say(T.alreadyBack) : rpgErrorLine(err.reason), { key: 'rpg-lodge.wave' });
    } finally { setBusy(false); }
  };

  const figure = (pose: 'idle' | 'wave' | 'cheer'): ReactNode => <HeroFigure look={build.look} pose={pose} size={64} facing="right" />;
  return (
    <li className="flex items-center gap-3 py-2" data-testid={`door-${row.mine ? 'mine' : 'theirs'}-${row.slot}`} data-state={row.s}>
      {leaving ? <span className="lodge-leave flex-none" aria-hidden="true">{figure('wave')}</span>
        : row.s === 'out' ? <span className={cx('flex-none', waved && 'lodge-hop')}><CoatPeg swing={moved}>{party.partner && <FrayMascot mood="bouncy" size={32} decorative />}</CoatPeg></span>
          : <span className="flex-none" aria-hidden="true">{figure(row.s === 'back' ? 'cheer' : 'idle')}</span>}
      <div className="min-w-0 flex-1 leading-snug">
        {row.s === 'free' && <p className="font-bold wrap-anywhere">{say(T.heroIn, { hero: name })}</p>}
        {row.s === 'back' && <p className="font-bold wrap-anywhere">{say(T.backWithDocket, { hero: name })}</p>}
        {row.s === 'out' && (
          <>
            <p className="font-bold wrap-anywhere">{say(T.heroOut, { hero: name })}</p>
            <p className="text-sm text-ink-2">{errand ? say(T.outOn, { errand }) : say(T.outUnknown)}</p>
            <p className="text-sm text-ink-2">{backLine(row.backAt, at)}</p>
            {row.waved && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-ink">
                <PaperFlag unfurl={waved} />{row.mine ? say(T.wavedYou, { partner: nameOf(party.partner?.memberId ?? '') }) : say(T.youWaved)}
              </p>
            )}
          </>
        )}
        {row.slot === 2 && levels.bunkroom >= 4 && <p className="text-xs font-semibold text-ink-3">{say(T.secondPeg)}</p>}
        {row.s === 'free' && row.ownerId === meId && <Button size="sm" className="mt-2" disabled={!online} onClick={() => nav.go(`/errands/${row.slot}`)}>{say(T.sendMe)}</Button>}
        {row.s === 'out' && !row.mine && !row.waved && (
          <Button size="sm" className="mt-2" variant="secondary" loading={busy} disabled={!online} aria-label={say(T.waveOffHero, { hero: name })} onClick={() => void wave(row.timerId)}>{say(T.waveOff)}</Button>
        )}
        {row.s === 'back' && <Button size="sm" className="mt-2" variant="accent" icon={<DocketGlyph size={20} />} onClick={() => nav.go(`/docket/${row.timerId}`)}>{say(T.openDocket)}</Button>}
      </div>
    </li>
  );
}

function ErrandCard({ e, chosen, onPick }: { e: ErrandView; chosen: boolean; onPick(): void }): ReactNode {
  const { at } = useLodge();
  return (
    <button
      type="button" role="radio" aria-checked={chosen} onClick={onPick}
      className={cx('flex w-full flex-col gap-1 rounded-card border-2 px-4 py-3 text-left transition-colors', chosen ? 'border-adventure bg-adventure-soft' : 'border-line bg-surface')}
    >
      <span className="font-display text-base leading-tight font-semibold">{e.name}</span>
      {e.desc && <span className="text-sm leading-snug text-ink-2">{e.desc}</span>}
      <span className="flex flex-wrap justify-between gap-x-3 text-sm font-bold">
        <span>{say(T.finds, { n: e.rolls, wave: e.rollsWave })}</span><span className="text-ink-2">{backLine(at + e.hours * HOUR_MS, at)}</span>
      </span>
    </button>
  );
}

export function ErrandPicker({ slot }: { slot: Slot | null }): ReactNode {
  const nav = useNav();
  const { index, party, rows, timers, levels, meId, online, seen, mark } = useLodge();
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => (index ? errandsOn(index) : []), [index]);
  const errand = all.find((e) => e.id === chosen);
  const open = slot !== null;
  // my other device was quicker: the errand that is out is the answer
  const taken = open && rows.some((r) => r.mine && r.slot === slot && r.s !== 'free');
  const { go: goIn } = nav;
  useEffect(() => { if (taken && !busy) goIn('/', { replace: true }); }, [taken, busy, goIn]);
  useEffect(() => { if (!open) setChosen(null); }, [open]);

  const send = async (): Promise<void> => {
    if (!errand || !slot) return;
    setBusy(true);
    try {
      await sendErrand(rpg, { me: meId, slot, errand, timers, level: party.level, bunkroom: levels.bunkroom, at: now() });
      sfx.play('whoosh');
      haptics.light();
    } catch (err) {
      if (!(err instanceof RpgError)) throw err;
      toast(rpgErrorLine(err.reason), { key: 'rpg-lodge.send' });
    } finally { setBusy(false); }
  };
  // the hint has been read once an errand of mine has come home
  const home = rows.some((r) => r.mine && r.s === 'back');
  useEffect(() => { if (home && seen && !seen.sentOne) mark({ sentOne: true }); }, [home, seen, mark]);

  return (
    <Sheet
      open={open} onClose={nav.back} title={say(T.errandsTitle)} tone="adventure"
      footer={all.length > 0 && (
        <Button block size="lg" loading={busy} disabled={!errand || !online} onClick={() => void send()}>
          {errand ? say(T.send, { hero: party.me?.name ?? '' }) : say(T.sendPick)}
        </Button>
      )}
    >
      {!online && <p className="mb-3 text-sm font-semibold text-ink-2" role="status">{say(T.offline)}</p>}
      {all.length === 0 && <EmptyState compact title={say(T.noErrands)} />}
      <div role="radiogroup" aria-label={say(T.errandsTitle)} className="flex flex-col gap-4 pb-2">
        {([2, 4, 8] as const).filter((h) => all.some((e) => e.hours === h)).map((h) => (
          <div key={h} className="flex flex-col gap-2">
            <h3 className="font-display text-sm font-semibold text-ink-2">{say(T.hours, { n: h })}</h3>
            {all.filter((e) => e.hours === h).map((e) => (
              <ErrandCard key={e.id} e={e} chosen={e.id === chosen} onPick={() => { sfx.play('tap'); setChosen(e.id); }} />
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
