// Looking closely: a wearable on either otter, or the thing itself (spec 3.3).
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { SegmentedControl } from '@/core/ui';
import { Otter, useOtter } from '@/kits/pet-otter-kit';
import { ItemArt, itemName, playItemSound } from '@/kits/pet-goods-kit';
import type { ItemDef } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';

export type TryWho = 'me' | 'partner';
export interface TryOnStageProps { def: ItemDef; variant?: string; me: Member; partner: Member | null; who: TryWho; onWho(who: TryWho): void }

export function TryOnStage(props: TryOnStageProps): ReactNode {
  const { def, variant } = props;
  if (def.wearable) return def.duo && props.partner ? <DuoStage {...props} partner={props.partner} /> : <WearStage {...props} />;
  const art = <ItemArt itemId={def.id} size={def.kind === 'decor' ? 196 : 180} animate {...(variant ? { variant } : {})} />;
  return (
    <div className="flex h-[220px] items-center justify-center rounded-card bg-surface-2">
      {def.decor?.sound
        ? <button type="button" aria-label={COPY.item.sound(def.name)} onClick={() => playItemSound(def.id)} className="rounded-card transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">{art}</button>
        : art}
    </div>
  );
}

const nameOf = (otter: { name: string } | undefined, member: Member | null): string => otter?.name || `${member?.name ?? ''}'s otter`;

/** Two quiet waves for the otter to stand in. */
function Water(): ReactNode {
  return (
    <svg viewBox="0 0 360 90" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="absolute inset-x-0 bottom-0 h-24 w-full text-cove">
      <path d="M0 22c30-14 60-14 90 0s60 14 90 0 60-14 90 0 60 14 90 0v68H0Z" fill="currentColor" opacity="0.16" />
      <path d="M0 44c22 12 45 12 67 0s46-12 68 0 45 12 67 0 46-12 68 0 60 12 90 0v46H0Z" fill="currentColor" opacity="0.16" />
    </svg>
  );
}

function WearStage({ def, variant, me, partner, who, onWho }: TryOnStageProps): ReactNode {
  const reduced = useReducedMotion();
  const mine = nameOf(useOtter(me.id), me);
  const theirs = nameOf(useOtter(partner?.id ?? ''), partner);
  const [on, setOn] = useState(true);
  const [glad, setGlad] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const active: TryWho = who === 'partner' && partner ? 'partner' : 'me';
  const otterName = active === 'partner' ? theirs : mine;
  const item = itemName(def.id, variant);
  const slot = def.wearable?.slot;

  const toggle = (): void => {
    const next = !on;
    setOn(next);
    clearTimeout(timer.current);
    setGlad(next);
    if (next) { sfx.play('pop'); timer.current = setTimeout(() => setGlad(false), 1000); }
  };
  const slide = active === 'partner' ? 60 : -60;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative flex h-[220px] items-center justify-center overflow-hidden rounded-card bg-surface-2">
        <Water />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={active} initial={reduced ? { opacity: 0 } : { x: slide, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { x: -slide, opacity: 0 }} transition={{ duration: reduced ? 0.15 : 0.18 }}>
            <Otter memberId={active === 'partner' && partner ? partner.id : me.id} pose="float" face={glad ? 'delighted' : 'curious'} size={230} onTap={toggle}
              label={COPY.item.compareLabel(otterName)} {...(on && slot ? { preview: { [slot]: def.wearable?.wearableId } } : {})} />
          </motion.div>
        </AnimatePresence>
        <span aria-hidden="true" className="absolute right-3 bottom-2 text-xs text-ink-3">{COPY.item.compare}</span>
        <span className="absolute top-3 left-3 rounded-control bg-surface p-1 shadow-card"><ItemArt itemId={def.id} size={40} decorative {...(variant ? { variant } : {})} /></span>
      </div>
      <p className="sr-only" role="status">{on ? COPY.item.wearing(otterName, item) : COPY.item.asNow(otterName)}</p>
      {partner && (
        <SegmentedControl<TryWho> label={COPY.item.tryOn} value={active} onChange={(v) => { sfx.play('whoosh', { volume: 0.4 }); onWho(v); }}
          options={[{ value: 'me', label: COPY.item.on(mine) }, { value: 'partner', label: COPY.item.on(theirs) }]} />
      )}
    </div>
  );
}

function DuoStage({ def, me, partner }: TryOnStageProps & { partner: Member }): ReactNode {
  const mine = nameOf(useOtter(me.id), me);
  const theirs = nameOf(useOtter(partner.id), partner);
  const preview = def.wearable ? { [def.wearable.slot]: def.wearable.wearableId } : {};
  return (
    <div className="relative flex h-[220px] items-center justify-center overflow-hidden rounded-card bg-surface-2">
      <Water />
      <Otter memberId={me.id} pose="float" face="happy" size={130} facing="right" preview={preview} label={COPY.item.wearing(mine, def.name)} />
      <Otter memberId={partner.id} pose="float" face="happy" size={130} facing="left" preview={preview} label={COPY.item.wearing(theirs, def.name)} />
    </div>
  );
}
