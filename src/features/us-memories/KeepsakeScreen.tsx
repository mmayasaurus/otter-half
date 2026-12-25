// One keepsake, whatever made it (spec 3.4).
import { useMemo, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Avatar, Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { ReactionRow, RefChip, SyncWave, ThreadButton, WhoDot, type Keepsake } from '@/kits/us-common-kit';
import { TidelineArt } from './art';
import { COPY } from './copy';
import { useAbout, useAnswered, useDriftwood } from './hooks';
import { leaveIntent } from './intent';
import { KeepsakeMenu, bringBack, tuckAway } from './KeepsakeMenu';
import { LaughBlock } from './LaughBlock';
import { longDay } from './logic';
import { isOwn, kindInfo } from './model';
import { Mosaic, shotsOf } from './photos';
import { SideBlock } from './SideBlock';
import { noticeKeys, screenPath } from './store';
import { useSettled } from './Timeline';
import { link } from '@/core/nav';
import { ID } from './model';

export function KeepsakeScreen({ kid }: { kid: string }): ReactElement {
  const nav = useNav();
  const { byId } = useDriftwood();
  const k = byId.get(kid);
  const settled = useSettled(!!k);
  if (k) return <Opened k={k} />;
  if (!settled) {
    return (
      <Screen title="Driftwood">
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading"><Skeleton variant="card" height={220} /><Skeleton variant="text" lines={3} /></div>
      </Screen>
    );
  }
  return (
    <Screen title="Driftwood">
      <EmptyState icon={<TidelineArt />} title={COPY.gone} body="It may have been deleted, or it hasn't reached this phone." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Driftwood</Button>} />
    </Screen>
  );
}

function Opened({ k }: { k: Keepsake }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const { ctx } = useDriftwood();
  const { meta, item } = useAbout(k.id);
  const [round, setRound] = useState(0);
  const info = kindInfo(k.kind);
  const shots = shotsOf(k.photos, meta, item);
  const own = isOwn(k);
  const author = own ? [ctx.me, ctx.partner].find((m) => m && m.id === meta?.author) : undefined;

  const answers = useMemo(() => {
    const from = ctx.partner?.id ?? '';
    const keys = new Set([noticeKeys.side(k.id, from), noticeKeys.ahead(k.id, from), noticeKeys.both(k.id)]);
    const fresh = noticeKeys.fresh(from);
    const here = link(ID, screenPath(k));
    return (n: { key: string | null; link: string | null }): boolean => (n.key !== null && keys.has(n.key)) || (n.key === fresh && n.link === here);
  }, [k, ctx.partner]);
  useAnswered(answers);

  // Asking again from the menu re-mounts the block with its sheet (or editor) open.
  const reopen = (what: 'side' | 'edit') => (): void => {
    leaveIntent(k.id, what);
    setRound((n) => n + 1);
  };
  return (
    <Screen
      title={info.label} subtitle={longDay(k.day)}
      actions={<KeepsakeMenu k={k} onScreen onTuck={() => tuckAway(k)} onSide={reopen('side')} onEdit={k.kind === 'laugh' && own ? reopen('edit') : undefined} />}
    >
      <motion.div
        className="flex flex-col gap-5"
        initial={still ? { opacity: 0 } : { opacity: 0, y: 26, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={still ? { duration: 0.12 } : { type: 'spring', stiffness: 240, damping: 20 }}
      >
        {k.hidden ? (
          <div className="flex items-center gap-3 rounded-card bg-surface-2 py-2 pl-4 pr-2" role="status">
            <p className="min-w-0 flex-1 text-sm font-semibold text-ink">{COPY.hidden}</p>
            <Button size="sm" variant="secondary" onClick={() => bringBack(k)}>Bring back</Button>
          </div>
        ) : null}
        <Mosaic shots={shots} max={6} title={k.title} onOpen={(n) => nav.go(`/keepsake/${encodeURIComponent(k.id)}/photo/${n}`)} />
        {k.kind === 'laugh' && own ? <LaughBlock key={round} k={k} hasPhoto={shots.length > 0} /> : (
          <div>
            <h2 className="break-words font-display text-[1.75rem] font-semibold leading-tight text-balance text-ink">{k.title}</h2>
            {k.body ? <p className="mt-3 whitespace-pre-line break-words text-[1.0625rem] leading-relaxed text-ink">{k.body}</p> : null}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-ink-2">
          {k.kind === 'laugh' ? null : <WhoDot who={k.by} label size={12} />}
          {author ? <span className="inline-flex items-center gap-1.5"><Avatar member={author} size={26} decorative /> Kept by {author.id === ctx.me.id ? 'you' : author.name}</span> : null}
          <SyncWave pending={k.pending === true} />
        </div>
        {!own && k.source.module !== 'us-common-kit' ? <Origin label="Open the original"><RefChip target={k.source} /></Origin> : null}
        {own && meta?.from ? <Origin label="Started from"><RefChip target={meta.from} /></Origin> : null}
        <SideBlock key={`${k.id}/${round}`} k={k} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <ReactionRow target={k.source} />
          <ThreadButton target={k.source} />
        </div>
      </motion.div>
    </Screen>
  );
}

const Origin = ({ label, children }: { label: string; children: ReactElement }): ReactElement => (
  <div className="flex flex-wrap items-center gap-x-3 text-sm font-semibold text-ink-2">{label} {children}</div>
);
