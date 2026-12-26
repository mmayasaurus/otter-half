// One keepsake on the timeline (spec 3.3). The whole card opens it: a stretched button lies under the content, and the
// controls inside sit above it, so there is never a button in a button.
import { memo, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, cx } from '@/core/ui';
import { ReactionRow, RefChip, SyncWave, ThreadButton, WhoDot, type Keepsake } from '@/kits/us-common-kit';
import { Ribbon } from './art';
import { useAbout, useCtx } from './hooks';
import { KeepsakeMenu, tuckAway } from './KeepsakeMenu';
import { longDay, sideBadge, type SideBadge } from './logic';
import { isOwn, kindInfo } from './model';
import { Mosaic, shotsOf, type Shot } from './photos';
import { screenPath } from './store';

export const cardName = (k: Keepsake): string => `${kindInfo(k.kind).label}: ${k.title}, ${longDay(k.day)}`;

export function CoverButton({ name, onClick }: { name: string; onClick(): void }): ReactElement {
  return <button type="button" aria-label={name} onClick={onClick} className="absolute inset-0 rounded-[inherit] outline-offset-2 focus-visible:outline-3 focus-visible:outline-primary" />;
}
/** Content over a CoverButton: taps fall through to it. */
export const Over = ({ className, children }: { className?: string; children: ReactNode }): ReactElement => <div className={cx('pointer-events-none relative', className)}>{children}</div>;
/** A control over a CoverButton. */
export const Live = ({ className, children }: { className?: string; children: ReactNode }): ReactElement => <div className={cx('pointer-events-auto', className)}>{children}</div>;

/** Slides in when it has just been kept; folds and slides off when it is tucked away. */
export function Arrival({ arriving, leaving, onLeft, children }: { arriving?: boolean; leaving?: boolean; onLeft?(): void; children: ReactNode }): ReactElement {
  const still = useReducedMotion();
  return (
    <motion.div
      initial={arriving ? (still ? { opacity: 0 } : { opacity: 0, y: -28, rotate: -2 }) : false}
      animate={leaving ? (still ? { opacity: 0 } : { opacity: 0, x: 220, scaleY: 0.55, rotate: 3 }) : { opacity: 1, x: 0, y: 0, rotate: 0, scaleY: 1 }}
      transition={still ? { duration: 0.12 } : leaving ? { duration: 0.2, ease: 'easeIn' } : { type: 'spring', stiffness: 260, damping: 19 }}
      onAnimationComplete={() => { if (leaving) onLeft?.(); }}
    >
      {children}
    </motion.div>
  );
}

export function KeepsakeCard({ k, arriving }: { k: Keepsake; arriving?: boolean }): ReactElement {
  return <CardView k={k} arriving={arriving} {...useAbout(k.id)} />;
}

/** Drawn again only when something about this keepsake changed, not for every arrival on a long beach. */
const CardView = memo(function CardView({ k, arriving, meta, item, pair }: { k: Keepsake; arriving?: boolean } & ReturnType<typeof useAbout>): ReactElement {
  const nav = useNav();
  const [leaving, setLeaving] = useState(false);
  const ctx = useCtx();
  const info = kindInfo(k.kind);
  const shots = shotsOf(k.photos, meta, item);
  const open = (): void => nav.go(screenPath(k));
  const menu = <Live><KeepsakeMenu k={k} meta={meta} onTuck={() => setLeaving(true)} /></Live>;
  return (
    <Arrival arriving={arriving} leaving={leaving} onLeft={() => tuckAway(k)}>
      {info.card === 'line' ? <LineCard k={k} shot={shots[0]} onOpen={open} trailing={menu} /> : (
        <Card as="article" className="relative transition-transform duration-150 has-[>button:active]:scale-[0.985]" data-keepsake={k.id}>
          <CoverButton name={cardName(k)} onClick={open} />
          <Over className="flex flex-col gap-2.5">
            <div className="-my-1.5 flex min-h-11 items-center gap-2 text-sm font-bold text-ink-2">
              <span aria-hidden="true" className="text-lg leading-none">{info.emoji}</span>
              <span className="truncate">{info.label}</span>
              <WhoDot who={k.by} />
              <SyncWave pending={k.pending === true} />
              <span className="flex-1" />
              <div className="-mr-2">{menu}</div>
            </div>
            <Mosaic shots={shots} max={4} title={k.title} />
            <h3 className="line-clamp-2 font-display text-xl font-semibold leading-tight text-ink">{k.title}</h3>
            {k.body ? <p className="-mt-1 line-clamp-3 whitespace-pre-line break-words text-ink-2">{k.body}</p> : null}
            <SideBadgeLine badge={sideBadge(k, pair, ctx.me.id, ctx.partner?.id ?? null)} />
            <CardFooter k={k} />
          </Over>
        </Card>
      )}
    </Arrival>
  );
});

function CardFooter({ k }: { k: Keepsake }): ReactElement {
  const foreign = !isOwn(k) && k.source.module !== 'us-common-kit';
  return (
    <div className="-mb-1.5 flex flex-wrap items-center gap-x-2">
      {foreign ? <Live className="min-w-0 max-w-full"><RefChip target={k.source} size="sm" /></Live> : null}
      <Live className="ml-auto flex items-center gap-1">
        <ReactionRow target={k.source} size="sm" align="end" />
        <ThreadButton target={k.source} compact />
      </Live>
    </div>
  );
}

function SideBadgeLine({ badge }: { badge: SideBadge }): ReactElement | null {
  const ctx = useCtx();
  if (!badge) return null;
  const name = ctx.partner?.name ?? 'Your partner';
  const text = {
    two: 'Two sides', 'both-in': '🐚 Both sides are in', 'theirs-tucked': `🐚 ${name}'s side is tucked in`, 'mine-tucked': '🐚 Your side is tucked in', one: 'One side so far',
  }[badge];
  return (
    <p data-badge={badge} className={cx('inline-flex w-fit max-w-full items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm font-bold', badge === 'both-in' ? 'bg-accent text-accent-ink' : 'bg-cove-soft text-ink')}>
      {badge === 'two' ? <><WhoDot who={ctx.me.id} />{ctx.partner ? <WhoDot who={ctx.partner.id} /> : null}</> : null}
      {text}
    </p>
  );
}

/** The compact row: laughs, answers, milestones, and anything in the Tucked away list. */
export function LineCard({ k, shot, onOpen, trailing, plain = false }: {
  k: Keepsake; shot?: Shot; onOpen(): void; trailing?: ReactNode;
  /** in a list, where a milestone is a row like any other */
  plain?: boolean;
}): ReactElement {
  const ctx = useCtx();
  const info = kindInfo(k.kind);
  if (k.kind === 'milestone' && !plain) {
    return (
      <article className="relative flex items-center gap-1 rounded-card py-1" data-keepsake={k.id}>
        <CoverButton name={cardName(k)} onClick={onOpen} />
        <Over className="flex w-full items-center gap-1">
          <span className="w-9 flex-none" />
          <div className="min-w-0 flex-1"><Ribbon id={k.id}><span aria-hidden="true">🎉 </span>{k.title}</Ribbon></div>
          <div className="flex-none">{trailing}</div>
        </Over>
      </article>
    );
  }
  // In a list the button needs the room: the photo stands in for the emoji and the lines stay on the keepsake.
  const face = plain && shot;
  const sides = plain ? [] : [ctx.me, ctx.partner].flatMap((m) => (m && k.sides?.[m.id] ? [{ id: m.id, line: k.sides[m.id] }] : []));
  return (
    <Card as="article" padded="sm" className="relative transition-transform duration-150 has-[>button:active]:scale-[0.985]" data-keepsake={k.id}>
      <CoverButton name={cardName(k)} onClick={onOpen} />
      <Over className="flex items-center gap-3">
        {face ? <img src={face.thumb} alt="" loading="lazy" decoding="async" className="size-10 flex-none rounded-control object-cover" />
          : <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-surface-2 text-xl">{info.emoji}</span>}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-semibold leading-snug text-ink">{k.title}</p>
          {sides.map((s) => (
            <p key={s.id} className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-ink-2"><WhoDot who={s.id} /><span className="truncate">{s.line}</span></p>
          ))}
        </div>
        <SyncWave pending={k.pending === true} />
        {shot && !face ? <img src={shot.thumb} alt="" loading="lazy" decoding="async" className="size-10 flex-none rounded-control object-cover" /> : null}
        {trailing ? <div className="-mr-1.5 flex-none">{trailing}</div> : null}
      </Over>
    </Card>
  );
}
