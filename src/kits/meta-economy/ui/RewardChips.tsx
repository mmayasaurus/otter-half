// What a receipt looks like: small chips, either floating under the header or in a row inside a results panel.
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { CurrencyIcon, cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useDoc, useMe, useSpace } from '@/core/sdk';
import { useTone } from '@/core/copy';
import { pairReceipt } from '../engine';
import { useBond } from '../hooks';
import { today } from '../ports';
import { COLL, markSeen, seenId } from '../store';
import type { PairDoc, RewardReceipt, SeenDoc } from '../types';
import { anchorFor } from './anchors';
import { announce } from './announce';
import { chipsFor, claimRest, float, floatingChips, watchPair, type ChipKind, type ChipSpec, type FloatingChip } from './chips';
import { BondMark, HalfPearl, RestingOtter } from './icons';
import { juice, useChipMode } from './juice';
import './economy.css';

const TONE: Record<ChipKind, string> = { shells: 'shell', pearls: 'pearl', bond: 'accent', half: 'pearl', rest: 'neutral' };

function ChipIcon({ kind }: { kind: ChipKind }): ReactElement {
  if (kind === 'shells' || kind === 'pearls') return <CurrencyIcon kind={kind} size={18} />;
  if (kind === 'bond') return <BondMark />;
  return kind === 'half' ? <HalfPearl /> : <RestingOtter />;
}

export function ChipView({ chip, className }: { chip: ChipSpec; className?: string }): ReactElement {
  return (
    <span className={cx('eco-chip', chip.kind === 'pearls' && 'eco-chip--pearl', className)} data-tone={TONE[chip.kind]} data-words={chip.amount === 0}>
      <ChipIcon kind={chip.kind} />
      <span aria-hidden="true">{chip.text}</span>
      <span className="oh-sr">{chip.aria}</span>
    </span>
  );
}

function sound(kinds: readonly ChipKind[]): void {
  if (kinds.includes('pearls')) juice.pearl();
  else if (kinds.includes('shells')) juice.shells();
  else if (kinds.includes('half')) juice.half();
}

export function RewardChips({ receipt, anchor = 'top' }: { receipt: RewardReceipt; anchor?: 'top' | 'inline' }): ReactElement | null {
  const id = useId();
  const me = useMe();
  const solo = (useSpace()?.members.length ?? 1) < 2;
  const { introduced } = useBond();
  const [mode] = useChipMode();
  const calm = useTone() === 'calm';
  const [day] = useState(today);

  // A half, or a pair that was still on its way, turns into a Pearl while it is on screen.
  const open = !receipt.duplicate && !receipt.quiet && Boolean(receipt.pair) && receipt.pearls === 0 && receipt.bondXp === 0 && Boolean(receipt.grantId);
  const { data: pair } = useDoc<PairDoc>(COLL.pairs, open ? receipt.grantId : null);
  useEffect(() => (open && !calm && mode !== 'off' ? watchPair(receipt.grantId) : undefined), [open, calm, mode, receipt.grantId]);
  const now = open && pair?.settled ? pairReceipt(receipt.grantId, pair.settled) : receipt;

  const { data: seen, loading } = useDoc<SeenDoc>(COLL.seen, me ? seenId(me.id) : null);
  const rests = receipt.resting && !receipt.pair && !receipt.duplicate && !receipt.quiet && !calm && mode !== 'off';
  const [sayResting, setSayResting] = useState(false);
  useEffect(() => {
    if (!rests || loading || seen?.restDay === day || !claimRest(day, id)) return;
    setSayResting(true);
    markSeen({ restDay: day }).catch(() => undefined);
    // `seen` changes because of the line above; the line stays on screen for this receipt.
  }, [rests, loading, seen?.restDay, day, id]);

  const chips = useMemo(
    () => (calm || mode === 'off' ? [] : chipsFor(now, { introduced, solo, sayResting, day })),
    [calm, mode, now.grantId, now.shells, now.pearls, now.bondXp, now.pair, now.duplicate, now.quiet, introduced, solo, sayResting, day],
  );

  // Each chip is announced, sounded and floated once, however often this renders.
  const told = useRef(new Set<string>());
  useEffect(() => {
    const fresh = chips.filter((chip) => !told.current.has(chip.kind));
    if (fresh.length === 0) return;
    for (const chip of fresh) {
      told.current.add(chip.kind);
      announce(chip.aria);
    }
    if (anchor === 'top') sound(float(fresh));
    else sound(fresh.map((chip) => chip.kind));
  }, [chips, anchor]);

  if (chips.length === 0) return null;
  if (anchor === 'top') return <ChipLayer />;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => <ChipView key={chip.kind} chip={chip} className={mode === 'lively' ? 'eco-chip--pop' : 'eco-chip--fade'} />)}
    </span>
  );
}

// ----- the floating layer: one for the whole page, drawn by whoever mounted first ---------------------------------------

const layers: symbol[] = [];
const layerListeners = new Set<() => void>();
function useLayerLead(): boolean {
  const [token] = useState(() => Symbol('layer'));
  useEffect(() => {
    layers.push(token);
    layerListeners.forEach((fn) => fn());
    return () => {
      layers.splice(layers.indexOf(token), 1);
      layerListeners.forEach((fn) => fn());
    };
  }, [token]);
  return useSyncExternalStore(
    (cb) => {
      layerListeners.add(cb);
      return () => {
        layerListeners.delete(cb);
      };
    },
    () => layers[0] === token,
    () => false,
  );
}

/** The host mounts one too, so chips finish their flight after the screen that asked for them has gone. */
export function ChipLayer(): ReactElement | null {
  const lead = useLayerLead();
  const chips = useSyncExternalStore(floatingChips.subscribe, floatingChips.get, floatingChips.get);
  if (!lead || chips.length === 0) return null;
  return createPortal(
    <div className="eco-layer" aria-hidden="true">
      {chips.map((chip) => <Floating key={chip.id} chip={chip} />)}
    </div>,
    document.body,
  );
}

function Floating({ chip }: { chip: FloatingChip }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [mode] = useChipMode();
  const [flight, setFlight] = useState('');
  useEffect(() => {
    if (!chip.leaving || reduced || mode !== 'lively' || !ref.current || (chip.kind !== 'shells' && chip.kind !== 'pearls')) return;
    const target = anchorFor(chip.kind)?.getBoundingClientRect();
    if (!target) return;
    const from = ref.current.getBoundingClientRect();
    setFlight(`translate(${target.x + target.width / 2 - from.x - from.width / 2}px, ${target.y + target.height / 2 - from.y - from.height / 2}px) scale(0.5)`);
  }, [chip.leaving, chip.kind, reduced, mode]);
  return (
    <span ref={ref} className={mode === 'lively' ? 'eco-rise' : 'eco-chip--fade'} style={{ transform: flight || undefined, opacity: chip.leaving ? 0 : 1 }}>
      <ChipView chip={chip} />
    </span>
  );
}
