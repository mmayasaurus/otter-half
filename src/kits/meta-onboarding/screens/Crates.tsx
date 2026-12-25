// S11: the shelf with all seven crates, and the sheet that shows what is inside one.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { dateLabel } from '@/core/copy';
import { Button, Currency, Sheet, confirmDialog } from '@/core/ui';
import { CrateArt } from '../art/things';
import { Figure } from '../art/scene';
import { CRATES, actionLink, crateDef, type CrateDef } from '../content/crates';
import { useCrew } from '../hooks';
import { useJourneyInternal } from '../journey';
import { useNudges } from '../nudges';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { Crate, RewardReceipt } from '../types';
import { Frame, TextButton } from './parts';

export const knock = (): void => {
  sfx.play('place', { pitch: 0.55 });
  sfx.play('pop', { delay: 0.12, volume: 0.6 });
};

/** Rolls along the floor of the sheet and out of sight. With reduced motion the Pearl count says it all. */
function PearlRoll(): ReactElement | null {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-6 overflow-hidden" aria-hidden="true">
      <motion.span
        className="absolute bottom-0 left-0 h-6 w-6 rounded-pill" style={{ background: 'radial-gradient(circle at 34% 30%, #fff, #e6def2 55%, #b9a8d6)' }}
        initial={{ x: -30, rotate: 0 }} animate={{ x: 460, rotate: 900 }} transition={{ delay: 0.5, duration: 2.2, ease: [0.2, 0.6, 0.7, 1] }}
      />
    </span>
  );
}

function CrateExtra({ def }: { def: CrateDef }): ReactElement | null {
  const env = useEnv();
  const shelf = env.hooks.usePearlShelf();
  const nudges = useNudges('first-turn');
  if (def.extra === 'nudges') {
    if (nudges.element) return nudges.element;
    return nudges.open ? <Button block variant="ghost" onClick={nudges.ask}>{t('crates.nudges.btn')}</Button> : null;
  }
  if (def.extra === 'pearl-shelf') {
    return (
      <div className="flex flex-col gap-3">
        {!shelf.open && <p className="text-[0.95rem] text-ink-2">{shelf.opensOn ? t('crates.shelf', { level: shelf.level, date: dateLabel(new Date(shelf.opensOn), 'soft') }) : t('crates.shelf.nodate', { level: shelf.level })}</p>}
        <env.parts.TideGoal />
      </div>
    );
  }
  return null;
}

function CrateInside({ crate, fresh, receipt, onLeave }: { crate: Crate; fresh: boolean; receipt: RewardReceipt | null; onLeave(): void }): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const features = env.hooks.useFeatureIds();
  const def = crateDef(crate.id);
  const pearl = (receipt?.pearls ?? 0) > 0;
  useEffect(() => { if (pearl) sfx.play('pearl', { delay: 0.5 }); }, [pearl]);
  if (!def || !crew) return null;
  const go = (link: string) => { onLeave(); env.nav.go(link); };
  return (
    <div className="relative flex flex-col gap-4">
      <div className="flex justify-center pt-6"><CrateArt emblem={def.emblem} open pop={fresh} size={132} /></div>
      <div className="flex flex-col gap-1 text-center">{def.lines.map((line) => <p key={line} className="text-ink">{line}</p>)}</div>
      <CrateExtra def={def} />
      <div className="flex flex-col gap-2">
        {def.actions.map((a, i) => <Button key={a.label} block variant={i === 0 ? 'primary' : 'secondary'} onClick={() => go(actionLink(a, features))}>{a.label}</Button>)}
      </div>
      <div className="flex min-h-9 items-center justify-center gap-3 pb-7 text-center text-[0.95rem] text-ink-2">
        {pearl && <Currency kind="pearls" amount={receipt?.pearls ?? 0} signed pill />}
        <span>{crate.paired ? t('crates.both') : t('crates.pair')}</span>
      </div>
      {pearl && <PearlRoll />}
    </div>
  );
}

/** Opens a crate and shows it. Both the shelf and the home card use this. */
export function useCrateSheet(): { show(id: string): void; element: ReactElement } {
  const crew = useCrew();
  const { crates, open } = useJourneyInternal();
  const [at, setAt] = useState<{ id: string; fresh: boolean; receipt: RewardReceipt | null } | null>(null);
  const [visible, setVisible] = useState(false);
  const crate = crates.find((c) => c.id === at?.id);
  const show = (id: string) => {
    const known = crates.find((c) => c.id === id);
    if (!known || !crew) return;
    const fresh = !known.openedBy.includes(crew.me.id);
    setAt({ id, fresh, receipt: null });
    setVisible(true);
    if (!fresh) return;
    knock();
    void open(id).then(
      (receipt) => setAt((cur) => (cur?.id === id ? { ...cur, receipt } : cur)),
      (error: unknown) => console.warn('[meta-onboarding] crate:', error),
    );
  };
  return {
    show,
    element: (
      <Sheet open={visible} onClose={() => setVisible(false)} title={crate?.title}>
        {crate && at && <CrateInside key={at.id} crate={crate} fresh={at.fresh} receipt={at.receipt} onLeave={() => setVisible(false)} />}
      </Sheet>
    ),
  };
}

/** One crate as a button; the tag shows that my person has looked inside. */
export function CrateButton({ crate, size = 72, onClick, label }: { crate: Crate; size?: number; onClick(): void; label?: boolean }): ReactElement | null {
  const crew = useCrew();
  const def = crateDef(crate.id);
  if (!def || !crew) return null;
  const mine = crate.openedBy.includes(crew.me.id);
  const peeked = !mine && crew.partner && crate.openedBy.includes(crew.partner.id);
  return (
    <button
      type="button" onClick={onClick} data-crate={crate.id} data-open={mine}
      aria-label={(mine ? t('crates.open', { title: def.title }) : t('crates.closed', { title: def.title, n: def.day })) + (peeked && crew.partner ? `. ${t('crates.peeked', { name: crew.partner.name })}` : '')}
      className="relative flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-control p-1 text-center transition-transform active:scale-95"
    >
      <span className="relative">
        <CrateArt emblem={def.emblem} open={mine} dim={!mine && !crate.ready} size={size} />
        {peeked && crew.partner && (
          <span className="absolute -right-1 -top-1 rounded-pill bg-surface" style={{ boxShadow: `0 0 0 2px ${crew.partner.color}` }}><Figure look={crew.partner.otter} size={24} /></span>
        )}
      </span>
      {label && <span className="text-[0.92rem] font-bold leading-tight text-ink" aria-hidden="true">{def.title}</span>}
    </button>
  );
}

export function Crates(): ReactElement {
  const env = useEnv();
  const { crates, allOpened, openAll, loading } = useJourneyInternal();
  const { show, element } = useCrateSheet();
  const { search } = env.nav.useLocation();
  const [receipt, setReceipt] = useState<RewardReceipt | null>(null);
  const wanted = /[?&]open=([\w-]+)/.exec(search)?.[1];
  const shown = useRef(false);
  useEffect(() => {
    if (!wanted || loading || shown.current) return;
    shown.current = true;
    show(wanted);
  });
  const everything = async () => {
    if (!(await confirmDialog({ title: t('crates.all.title'), body: t('crates.all.body'), confirmLabel: t('crates.all.btn'), cancelLabel: 'Not now' }))) return;
    CRATES.forEach((_, i) => sfx.play('place', { pitch: 0.55 + i * 0.05, delay: i * 0.08 }));
    setReceipt(await openAll());
  };
  return (
    <Frame title={t('crates.title')} back={() => env.nav.go('/')}>
      <div className="mx-auto max-w-[28rem] pb-safe-4">
        <p className="text-ink-2">{t('crates.lead')}</p>
        <div className="my-3 flex min-h-9 justify-center" aria-live="polite"><env.parts.Chips receipt={receipt} /></div>
        <div className="grid grid-cols-2 gap-x-3">
          {crates.map((crate, i) => (
            <div key={crate.id} className={`flex flex-col ${i === 6 ? 'col-span-2' : ''}`}>
              <div className="flex flex-1 justify-center pt-5"><CrateButton crate={crate} size={96} label onClick={() => show(crate.id)} /></div>
              <div className="mb-1 mt-1 h-2.5 rounded-pill bg-line-strong opacity-40" aria-hidden="true" />
            </div>
          ))}
        </div>
        {!allOpened && !loading && <div className="mt-4"><TextButton onClick={() => void everything()}>{t('crates.btn.all')}</TextButton></div>}
      </div>
      {element}
    </Frame>
  );
}
