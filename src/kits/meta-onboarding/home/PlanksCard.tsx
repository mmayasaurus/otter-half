// Home: a little raft of ten planks, five each. Facts, not a to-do list: an open plank just says "whenever".
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, Menu, Sheet } from '@/core/ui';
import { Figure } from '../art/scene';
import { KeyCharm } from '../art/things';
import { useCrew, useMine, usePlanksDocs, type Crew } from '../hooks';
import { PLANKS_TUCK_FROM, plankCount } from '../logic/planks';
import { useNudges } from '../nudges';
import { useEnv } from '../ports';
import { t, type StringKey } from '../strings';
import type { Plank, PlankId } from '../types';
import { useHomeState } from './state';

/** Mine in front, theirs behind; a plank that is down is solid wood, an open one a dotted outline. */
function RaftArt({ planks, paired, bob }: { planks: Plank[]; paired: boolean; bob: boolean }): ReactElement {
  const reduced = useReducedMotion();
  const w = 300 / planks.length;
  const row = (own: boolean) => planks.map((p, i) => {
    const down = own ? p.mine : p.theirs;
    const y = own ? 62 : 14;
    return down ? (
      <motion.g key={p.id} initial={false} animate={{ y: 0, opacity: 1 }}>
        <rect x={10 + i * w + 3} y={y} width={w - 6} height="42" rx="6" fill={own ? '#d7a56d' : '#bd8750'} />
        <path d={`M${10 + i * w + 12} ${y + 13}h${w - 28}M${10 + i * w + 18} ${y + 28}h${w - 36}`} stroke="#8f5f35" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
      </motion.g>
    ) : <rect key={p.id} x={10 + i * w + 5} y={y + 2} width={w - 10} height="38" rx="6" fill="none" stroke="var(--oh-line-strong)" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" opacity={own || paired ? 1 : 0.7} />;
  });
  return (
    <motion.svg viewBox="0 0 320 132" className="w-full" aria-hidden="true" animate={bob && !reduced ? { y: [0, -7, 2, 0] } : { y: 0 }} transition={{ duration: 0.9 }}>
      {row(false)}
      {row(true)}
      <path d="M4 58h312" stroke="#ecd9ae" strokeWidth="6" strokeLinecap="round" />
      <path d="M4 58h312" stroke="#a5834f" strokeWidth="1.5" strokeDasharray="7 6" />
      <path d="M0 116q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v16H0z" fill="var(--oh-primary)" opacity=".85" />
    </motion.svg>
  );
}

function Mark({ down }: { down: boolean }): ReactElement {
  return down
    ? <span className="inline-flex items-center gap-1 text-sm font-bold text-good"><Check size={17} strokeWidth={3} aria-hidden="true" /><span className="sr-only">{t('planks.laid')}</span></span>
    : <span className="text-sm text-ink-2">{t('planks.open')}</span>;
}

function Head({ who, charm }: { who: Crew['me']; charm: boolean }): ReactElement {
  return (
    <span className="relative inline-block">
      <Figure look={who.otter} size={38} />
      {charm && <span className="absolute -bottom-2 -right-3"><KeyCharm color={who.color} size={17} /></span>}
    </span>
  );
}

export function PlanksCard(): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const state = useHomeState();
  const docs = usePlanksDocs(crew?.raft);
  const { patch } = useMine();
  const nudges = useNudges('settings');
  const [paws, setPaws] = useState(false);
  const planks = state?.journey.planks ?? [];
  const mineDown = planks.filter((p) => p.mine).length;
  const known = useRef<number | null>(null);
  useEffect(() => {
    if (!state) return;
    // Two hammer taps for a plank of mine that just went down; my person's slide in silently.
    if (known.current !== null && mineDown > known.current) [0, 0.16].forEach((delay) => sfx.play('place', { delay, pitch: 0.8 }));
    known.current = mineDown;
  }, [mineDown, state]);
  if (!crew || !state || state.planks === 'hidden') return null;
  const { me, partner } = crew;
  const built = state.planks === 'built';
  const { n, total } = plankCount(planks);

  const act: Record<PlankId, (() => void) | null> = {
    installed: () => env.nav.go('/install'),
    otter: null,
    nudges: nudges.available ? (nudges.open ? nudges.ask : () => env.nav.go('/settings')) : null,
    'first-touch': () => setPaws(true),
    'raft-key': () => env.nav.go('/welcome/raft-key'),
  };
  return (
    <Card data-planks={state.planks}>
      <div className="-mt-1 flex min-h-11 items-center justify-between gap-2">
        <div>
          <h2 className="text-lg text-ink">{t('planks.title')}</h2>
          {!built && <p className="text-sm text-ink-2">{t('planks.count', { n, total })}</p>}
        </div>
        {!built && state.journey.journeyDay >= PLANKS_TUCK_FROM && (
          <Menu label={t('planks.menu')} items={[{ label: t('planks.tuck'), onSelect: () => void patch({ hidden: { planks: true } }) }]} />
        )}
      </div>
      <div className="mt-2"><RaftArt planks={planks} paired={Boolean(partner)} bob={built} /></div>
      {built ? <p className="mt-2 text-center font-bold text-ink" role="status">{t('planks.built')}</p> : (
        <table className="mt-2 w-full border-separate border-spacing-y-0.5 text-left">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{t('planks.title')}</span></th>
              <th scope="col" className="w-[7.25rem] text-center align-bottom"><Head who={me} charm={docs.mine?.charm === true} /><span className="sr-only">{t('planks.mine')}</span></th>
              <th scope="col" className="w-[4.75rem] text-center align-bottom">
                {partner ? <><Head who={partner} charm={docs.theirs?.charm === true} /><span className="sr-only">{partner.name}</span></> : <span className="mx-auto block h-9 w-9 rounded-pill border-2 border-dashed border-line-strong"><span className="sr-only">{t('planks.spot')}</span></span>}
              </th>
            </tr>
          </thead>
          <tbody>
            {planks.map((p) => {
              const run = p.mine ? null : act[p.id];
              return (
                <tr key={p.id} data-plank={p.id} data-mine={p.mine} data-theirs={p.theirs}>
                  <th scope="row" className="h-11 pr-2 text-[0.98rem] font-semibold leading-tight text-ink">{t(`planks.${p.id}`)}</th>
                  <td className="text-center">{run ? <Button size="sm" variant="secondary" className="!px-2.5" onClick={run}>{t(`planks.${p.id}.btn` as StringKey)}</Button> : <Mark down={p.mine} />}</td>
                  <td className="text-center">{partner ? <Mark down={p.theirs} /> : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {!built && !partner && <p className="mt-2 text-center text-sm text-ink-2">{t('planks.spot')}</p>}
      {nudges.element}
      <Sheet open={paws} onClose={() => setPaws(false)} title={t('aboard.paw.title')}>
        <div className="flex flex-col items-center gap-4 pb-4 text-center">
          <p className="text-ink-2">{t('aboard.paw.body')}</p>
          {paws && <env.parts.PawPad size={190} />}
        </div>
      </Sheet>
    </Card>
  );
}
