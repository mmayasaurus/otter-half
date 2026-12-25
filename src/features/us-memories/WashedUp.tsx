// "Washed back up" (spec 3.2): what this date brings back, and on a quiet day one laugh from the vault.
import { useEffect, type ReactElement } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { Button, EmptyState, IconButton, Menu, Screen, cx, toast } from '@/core/ui';
import { ReactionRow } from '@/kits/us-common-kit';
import { FoamLine, TidelineArt } from './art';
import { COPY, RESURFACE_HEADERS } from './copy';
import { useAbout, useDriftwood } from './hooks';
import { kidOf, pickIndex } from './ids';
import { CoverButton, Live, Over } from './KeepsakeCard';
import { laughTitle, longDay, type Echo } from './logic';
import { STRIP_MAX, bareRef, kindInfo, laughRef, type Laugh } from './model';
import { Picture, photoSrc, shotsOf } from './photos';
import { markResurfaced } from './resurface';
import { report, screenPath, setMuted } from './store';

/** What to show on this phone, after both switches. */
export function useWashedUp(): { echoes: Echo[]; laugh: Laugh | null; count: number } {
  const { washed, switches } = useDriftwood();
  const echoes = switches.echoes ? washed.echoes : [];
  const laugh = switches.echoes && switches.laughs && echoes.length === 0 ? washed.laugh : null;
  return { echoes, laugh, count: echoes.length + (laugh ? 1 : 0) };
}

export function Strip(): ReactElement | null {
  const nav = useNav();
  const still = useReducedMotion();
  const { ctx } = useDriftwood();
  const { echoes, laugh, count } = useWashedUp();
  // One small value per phone: the day it was put away on, so nothing piles up in storage.
  const [hiddenOn, setHiddenOn] = usePref<string>('us-memories.strip', '');
  if (count === 0 || hiddenOn === ctx.today) return null;
  const more = echoes.length - STRIP_MAX;
  const drift = (i: number) => (still ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0, x: -36 }, animate: { opacity: 1, x: 0 }, transition: { delay: i * 0.06, type: 'spring' as const, stiffness: 210, damping: 24 } });
  return (
    <section aria-labelledby="washed-title" className="pb-2 pt-3">
      <div className="flex items-center justify-between pl-4 pr-1.5">
        <h2 id="washed-title" className="font-display text-xl font-semibold text-ink">{COPY.washed}</h2>
        <IconButton label={COPY.hideStrip} icon={X} onClick={() => setHiddenOn(ctx.today)} />
      </div>
      <ul className="dw-row flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-1">
        {echoes.slice(0, STRIP_MAX).map((e, i) => (
          <motion.li key={e.k.id} {...drift(i)} className="w-[min(15.5rem,72vw)] flex-none snap-start"><EchoCard echo={e} /></motion.li>
        ))}
        {laugh ? <motion.li {...drift(0)} className="w-full flex-none snap-start"><LaughEcho laugh={laugh} /></motion.li> : null}
        {more > 0 ? (
          <motion.li {...drift(STRIP_MAX)} className="grid flex-none snap-start place-items-center pr-2">
            <Button variant="secondary" onClick={() => nav.go('/today')}>and {more} more</Button>
          </motion.li>
        ) : null}
      </ul>
      <FoamLine />
    </section>
  );
}

export function EchoCard({ echo, wide = false }: { echo: Echo; wide?: boolean }): ReactElement {
  const nav = useNav();
  const { k, label } = echo;
  const { meta, item } = useAbout(k.id);
  const shot = shotsOf(k.photos, meta, item)[0];
  return (
    <button
      type="button" onClick={() => nav.go(screenPath(k))} data-echo={k.id} aria-label={`${label}: ${k.title}`}
      className={cx('flex h-full w-full items-center gap-3 rounded-card bg-surface p-2.5 text-left shadow-card transition-transform duration-150 active:scale-[0.98]', wide && 'p-3')}
    >
      <span aria-hidden="true" className={cx('grid flex-none place-items-center overflow-hidden rounded-control bg-surface-2 text-3xl', wide ? 'size-20' : 'size-16')}>
        {shot ? <Picture src={shot.thumb} alt="" /> : kindInfo(k.kind).emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.8125rem] font-bold text-tone">{label}</span>
        <span className="mt-0.5 line-clamp-2 font-display text-base font-semibold leading-tight text-ink">{k.title}</span>
      </span>
    </button>
  );
}

/** The laugh that floated back up today. Being on screen is what marks it as shown. */
export function LaughEcho({ laugh }: { laugh: Laugh }): ReactElement {
  const nav = useNav();
  const { ctx } = useDriftwood();
  const { id, lastShown } = laugh;
  useEffect(() => markResurfaced({ id, lastShown }, ctx.today), [id, lastShown, ctx.today]);
  const ref = laughRef(id, laughTitle(laugh));
  const { meta } = useAbout(kidOf(bareRef('laugh', id)));
  const header = RESURFACE_HEADERS[pickIndex(`${ctx.today}/${id}`, RESURFACE_HEADERS.length)] ?? RESURFACE_HEADERS[0];
  const mute = (): void => {
    setMuted(id, true).catch(report('muting a laugh'));
    toast("It'll stay in the vault", { action: { label: 'Undo', onClick: () => void setMuted(id, false).catch(report('muting a laugh')) } });
  };
  return (
    <article className="dw-glow relative rounded-card bg-shell-soft p-4" data-resurfaced={id}>
      <CoverButton name={`${header} ${ref.title}`} onClick={() => nav.go(`/laugh/${id}`)} />
      <Over>
        <div className="-mt-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm font-bold text-shell">{header}</p>
          <Live className="-mr-2.5"><Menu label="More for this laugh" items={[{ label: 'Not this one', icon: '🤫', onSelect: mute }]} /></Live>
        </div>
        <div className="flex items-start gap-3">
          <p className="line-clamp-3 min-w-0 flex-1 break-words font-display text-xl font-semibold leading-snug text-ink">{ref.title}</p>
          {laugh.photo ? <span className="size-16 flex-none overflow-hidden rounded-control"><Picture src={photoSrc(laugh.photo.id, meta, 'thumb')} alt="" /></span> : null}
        </div>
        <Live className="mt-1.5 w-fit"><ReactionRow target={ref} size="sm" /></Live>
      </Over>
    </article>
  );
}

export function TodayScreen(): ReactElement {
  const { ctx } = useDriftwood();
  const { echoes, laugh, count } = useWashedUp();
  return (
    <Screen title={COPY.washed} subtitle={longDay(ctx.today)}>
      {count === 0 ? (
        <EmptyState icon={<TidelineArt />} title="A quiet day on the water" body="Nothing from this date yet. Today could be the one that comes back next year." />
      ) : (
        <ul className="flex flex-col gap-3">
          {echoes.map((e) => <li key={e.k.id + e.rank}><EchoCard echo={e} wide /></li>)}
          {laugh ? <li><LaughEcho laugh={laugh} /></li> : null}
        </ul>
      )}
    </Screen>
  );
}
