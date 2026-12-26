// Two jobs meet over the fire and become a third thing. Then the heroes talk about it.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import { rpgSfx, SceneFrame, useRpgUiPrefs } from '@/kits/rpg-ui';
import { Badge, gainText } from './Actions';
import { COMBOS } from './content/combos';
import { fraySnores } from './deal';
import { ACTION_COPY, t } from './strings';
import type { CampResult, NightDoc, Seat } from './types';
import type { Hero, NightView } from './useNight';

const SPARKS = 10;
const LAND = 0.42;

export const comboLine = (seed: string, runId: string, comboId: string): string =>
  COMBOS[comboId]?.lines[rollInt(seed, rollKey('camp', runId, 0, `combo.${comboId}`, 'pick'), 2)] ?? '';
/** No earlier night on this Raft turned into this. */
export const isNewCombo = (nights: readonly NightDoc[], night: NightDoc): boolean =>
  !nights.some((n) => n.runId !== night.runId && n.camp?.comboId === night.camp?.comboId && n.openedAt < night.openedAt);

function Combine({ camp, fresh, calm, instant, onSkip }: { camp: CampResult; fresh: boolean; calm: boolean; instant: boolean; onSkip(): void }) {
  const still = calm || instant;
  return (
    <div className="relative flex h-20 items-center justify-center" onClick={onSkip}>
      {(['a', 'b'] as const).map((s) => (
        <motion.span
          key={s} className={s === 'a' ? '-mr-2' : '-ml-2'}
          initial={instant ? false : calm ? { opacity: 0 } : { x: s === 'a' ? -120 : 120, rotate: s === 'a' ? -30 : 30, opacity: 0.4 }}
          animate={still ? { opacity: 1 } : { x: s === 'a' ? [-120, 10, -6, 0] : [120, -10, 6, 0], rotate: 0, opacity: 1 }}
          transition={{ duration: calm ? 0.15 : LAND, times: still ? undefined : [0, 0.62, 0.82, 1] }}
        >
          <Badge action={camp[s].action} big />
        </motion.span>
      ))}
      {fresh && !still && Array.from({ length: SPARKS }, (_, i) => {
        const angle = (i / SPARKS) * Math.PI * 2;
        return (
          <motion.span
            key={i} aria-hidden="true" className={cx('absolute size-2 rounded-pill', i % 2 ? 'bg-accent' : 'bg-warn')}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }} animate={{ x: Math.cos(angle) * 92, y: Math.sin(angle) * 40, opacity: [0, 1, 0], scale: [0.4, 1.3, 0.5] }}
            transition={{ delay: LAND * 0.62, duration: 0.7, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

interface Said { who: Seat | 'fray'; text: string }
function Banter({ v, lines, onEnd }: { v: NightView; lines: Said[]; onEnd(): void }) {
  const [at, setAt] = useState(0);
  const line = lines[at];
  if (!line) return null;
  const hero: Hero = line.who === 'fray' ? { name: t('fray') } : v.heroes[line.who];
  const last = at === lines.length - 1;
  return (
    <div className="flex flex-col gap-1" data-testid="banter">
      <SceneFrame
        regionId={v.regionId} text={line.text} textKey={`${v.runId}.${at}`} side={line.who === 'b' ? 'right' : 'left'}
        speaker={{ name: hero.name, ...(hero.build ? { hero: hero.build.look } : {}) }}
        portrait={hero.build ? undefined : <FrayMascot mood={line.who === 'fray' ? 'asleep' : 'proud'} size={64} decorative />}
        onNext={() => (last ? onEnd() : setAt(at + 1))}
      />
      {!last && <Button variant="ghost" size="sm" className="self-center" onClick={onEnd}>{t('outcome.skip')}</Button>}
    </div>
  );
}

export function Outcome({ v, camp, banterRead, onRead, onNext, onAgain }: {
  v: NightView; camp: CampResult; banterRead: boolean; onRead(): void; onNext(): void; onAgain?(): void;
}) {
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  const [skipped, setSkipped] = useState(false);
  const [talked, setTalked] = useState(banterRead);
  const instant = quickReveals || skipped;
  const combo = COMBOS[camp.comboId];
  const fresh = v.night ? isNewCombo(v.nights, v.night) : false;

  const landed = useRef<string | null>(null);
  useEffect(() => {
    if (landed.current === camp.comboId) return undefined;
    const timer = setTimeout(() => {
      landed.current = camp.comboId;
      rpgSfx.reveal();
      haptics.light();
    }, calm || quickReveals ? 0 : LAND * 620);
    return () => clearTimeout(timer);
  }, [camp.comboId, calm, quickReveals]);

  // the other side spoke up after all: this phone is watching the result change
  const first = useRef(camp);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (first.current[v.other].action !== camp[v.other].action) setChanged(true);
    first.current = camp;
  }, [camp, v.other]);

  const spoken: Said[] = v.night?.banter?.lines ?? [];
  const lines: Said[] = spoken.length && fraySnores(v.seed, v.runId) ? [...spoken, { who: 'fray', text: t('outcome.snore') }] : spoken;
  const wait = instant ? 0 : calm ? 0.1 : LAND;
  return (
    <section className="flex flex-col gap-3" data-testid="stage-outcome">
      <div className="flex flex-col items-center gap-2 text-center">
        <Combine key={camp.comboId} camp={camp} fresh={fresh} calm={calm} instant={instant} onSkip={() => setSkipped(true)} />
        <motion.div
          key={`t.${camp.comboId}`} className="flex flex-col items-center gap-2" role="status"
          initial={instant ? false : calm ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={calm ? { duration: 0.15 } : { delay: wait, type: 'spring', stiffness: 420, damping: 17 }}
        >
          {fresh && <span className="rounded-pill bg-warn-soft px-3 py-0.5 text-sm font-bold">{t('outcome.new')}</span>}
          <h2 className="font-display text-2xl leading-tight font-semibold wrap-anywhere">{combo?.name ?? camp.comboId}</h2>
          <p className="text-ink-2">{comboLine(v.seed, v.runId, camp.comboId)}</p>
        </motion.div>
        {changed && <p role="status" className="text-sm font-bold text-ink-2">{t('outcome.changed', { hero: v.heroes[v.other].name })}</p>}
        <ul className="flex flex-wrap justify-center gap-2">
          {v.gains.map((g) => <li key={'id' in g ? g.id : g.k} className="rounded-pill border border-line bg-good-soft px-3 py-1 text-sm font-bold" data-testid="gain">{gainText(g, v)}</li>)}
        </ul>
        {v.gains.map((g) => (g.k === 'buff' && v.buff(g.id) ? <p key={g.id} className="text-sm leading-snug">{v.buff(g.id)!.desc}</p> : null))}
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-ink-2">
          {(['a', 'b'] as const).map((s) => (
            <li key={s}>
              {t('outcome.did', { hero: v.heroes[s].name, action: ACTION_COPY[camp[s].action].name })}
              {camp[s].by === 'stance' && <span className="ml-1.5 rounded-pill bg-surface-2 px-2 py-0.5 font-semibold">{v.heroes[s].build ? t('outcome.usual', { hero: v.heroes[s].name }) : t('outcome.usual.fray')}</span>}
            </li>
          ))}
        </ul>
        {onAgain && <Button variant="ghost" size="sm" onClick={onAgain}>{t('outcome.other')}</Button>}
      </div>
      {lines.length > 0 && !talked
        ? <Banter v={v} lines={lines} onEnd={() => { setTalked(true); onRead(); }} />
        : <Button block size="lg" onClick={() => { onRead(); onNext(); }}>{t('outcome.next')}</Button>}
    </section>
  );
}
