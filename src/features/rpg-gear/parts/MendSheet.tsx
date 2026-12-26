// One step sturdier: what it is, what it will be, what it costs.
import { useRef, useState } from 'react';
import { ArrowRight, Hammer } from 'lucide-react';
import { go } from '@/core/nav';
import { Button, cx, Sheet, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { getFeature } from '@/core/registry';
import type { ItemInstance } from '@/kits/rpg-engine';
import { ItemIcon } from '@/kits/rpg-art';
import { rpg, rpgLinks } from '@/kits/rpg-save';
import { STAT_LABEL } from '@/kits/rpg-ui';
import { useChanges } from '../actions';
import { COPY, MEND_LINES, pick, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { mendStep, ONE_KEY_MAX, viewItem } from '../logic/adapt';
import { affordable } from '../logic/craft';
import { CostChips, DiffLines } from './bits';

/** "Needs Workbench level 2", and the way there once the Lodge exists. */
export function NeedsBench({ level }: { level: number }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="font-bold">{say(COPY.needsBench, { n: level })}</p>
      {getFeature('rpg-lodge') && <Button variant="secondary" size="sm" onClick={() => go(rpgLinks.lodge('workbench'))}>{COPY.benchVisit}</Button>}
    </div>
  );
}

export function MendSheet({ item, open, onClose }: { item: ItemInstance; open: boolean; onClose(): void }) {
  const g = useGear();
  const { busy, run } = useChanges();
  const [stamped, setStamped] = useState(0);
  const [shakes, setShakes] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useHold(open);
  const v = viewItem(item, g.c);
  const step = mendStep(item, g.c);
  const low = step !== null && g.workbench < step.workbench;
  const worn = g.mine.wornSet.has(item.uid);
  const after = { ...item, plus: Math.min(5, item.plus + 1) as ItemInstance['plus'] };

  const mend = async (): Promise<void> => {
    if (!step) return;
    const short = (): void => {
      setShakes((n) => n + 1);
      sfx.play('fail');
      toast(COPY.notEnough, { key: 'rpg-gear.short' });
    };
    if (!affordable(step.mats, g.mine.stock)) { short(); return; }
    const ok = await run('mend', () => rpg.upgrade(item.uid));
    if (ok === undefined) return;
    if (!ok) { short(); return; }
    setStamped((n) => n + 1);
    // the button may be gone with the next step, and the focus must not go with it
    body.current?.focus({ preventScroll: true });
    sfx.play('place');
    haptics.medium();
    toast(step.to === ONE_KEY_MAX ? COPY.mendMax : say(pick(MEND_LINES, `${item.uid}${step.to}`), { n: step.to }), { tone: 'good', key: 'rpg-gear.mend' });
  };

  const side = (head: string, one: ItemInstance, cls?: string) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <span className="text-xs font-bold text-ink-2">{head}</span>
      <span key={one.plus} className={cx('inline-block', cls)}><ItemIcon baseId={one.baseId} art={v.art} rarity={one.rarity} plus={one.plus} twin={Boolean(one.twinOf)} size={72} /></span>
      <span className="nums font-bold">{STAT_LABEL[one.stat.id]} +{viewItem(one, g.c).stat}%</span>
    </div>
  );
  return (
    <Sheet
      open={open} onClose={onClose} title={COPY.mendTitle} description={item.plus ? `${v.name} +${item.plus}` : v.name} tone="adventure"
      footer={step && (low ? <NeedsBench level={step.workbench} /> : (
        <Button block icon={Hammer} loading={busy === 'mend'} disabled={!g.online} onClick={() => void mend()}>{COPY.mendIt}</Button>
      ))}
    >
      <div ref={body} tabIndex={-1} className="flex flex-col gap-4 pb-2 outline-none" data-testid="mend">
        {step ? (
          <>
            <div className="flex items-center gap-2 rounded-card bg-surface-2 p-4">
              {side(COPY.mendNow, item, stamped ? 'gear-a-stamp' : undefined)}
              <ArrowRight size={24} aria-hidden="true" className="flex-none text-ink-3" />
              {side(COPY.mendAfter, after)}
            </div>
            {worn && v.slot && <DiffLines lines={g.diff('mine', v.slot, after)} />}
            <CostChips key={shakes} cost={step.mats} stock={g.mine.stock} c={g.c} shaking={shakes > 0} />
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <span className={cx(stamped > 0 && 'gear-a-stamp')}><ItemIcon baseId={item.baseId} art={v.art} rarity={item.rarity} plus={item.plus} twin={Boolean(item.twinOf)} size={92} /></span>
            <p className="font-display text-lg leading-snug">{COPY.topped}</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
