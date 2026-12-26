import { useEffect, useRef, useState, type JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import type { ContentIndex, Signal } from '@/kits/rpg-engine';
import { FrayBanner, SealedPairPanel, SignalBadge } from '@/kits/rpg-ui';
import { PlanRows, type Row } from '../parts/PlanRows';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface RevealProps {
  revealKey: string; mine: readonly Row[]; theirs: readonly Row[]; mySignals: readonly Signal[]; theirSignals: readonly Signal[]; partnerName: string; myName: string;
  c: ContentIndex; names: Record<string, string>; caption: string; links: number;
  /** Fray had the other end: no shell, one card that turns over. */
  fray: { heroName: string; rule?: string; ruleIndex?: number } | null;
  held?: string; onDone(): void;
}
const HOLD_MS = 1500;
const PER_ROUND = 700;

/** The shared "oh!". Both plans side by side, and the thread between them. */
export function Reveal(p: RevealProps): JSX.Element {
  const calm = useReducedMotion();
  const [open, setOpen] = useState(p.fray !== null);
  const { onDone } = p;
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const rounds = Math.max(p.mine.length, p.theirs.length, 1);
  useEffect(() => {
    // with calm motion on, nothing moves on by itself
    if (!open || calm) return undefined;
    const timer = setTimeout(() => done.current(), HOLD_MS + PER_ROUND * (rounds - 1));
    return () => clearTimeout(timer);
  }, [open, calm, rounds]);
  const column = (rows: readonly Row[], signals: readonly Signal[]): JSX.Element => (
    <div className="flex flex-col gap-1.5">{signals.map((s) => <SignalBadge key={s} signal={s} />)}<PlanRows rows={rows} c={p.c} names={p.names} /></div>
  );
  return (
    <PhaseBody label={say(T.bothPlans)}>
      {p.held && <p className="text-center text-sm font-semibold" role="status">{p.held}</p>}
      <div data-testid="reveal" data-links={p.links || undefined} onClick={open ? () => done.current() : undefined}>
        {p.fray ? (
          <div className="flex flex-col gap-2.5">
            <div className="rpgb-flip -mx-3"><FrayBanner tone="acted" heroName={p.fray.heroName} {...(p.fray.rule && { rule: p.fray.rule })} {...(p.fray.ruleIndex !== undefined && { ruleIndex: p.fray.ruleIndex })} /></div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rpgb-column"><h2 className="font-display text-base font-semibold">{p.myName}</h2>{column(p.mine, p.mySignals)}</div>
              <div className="rpgb-column rpgb-flip"><h2 className="font-display text-base font-semibold">{p.fray.heroName}</h2>{column(p.theirs, [])}</div>
            </div>
          </div>
        ) : (
          <SealedPairPanel
            state="both" layout="split" what="plan" partnerName={p.partnerName} revealKey={p.revealKey} onRevealed={() => setOpen(true)}
            mine={column(p.mine, p.mySignals)} theirs={column(p.theirs, p.theirSignals)}
          />
        )}
      </div>
      <p className="rpgb-caption" data-on={(open && p.caption !== '') || undefined} role="status">{open ? p.caption : ''}</p>
      <PhaseFooter><Button block size="lg" disabled={!open} onClick={() => done.current()}>{say(T.watch)}</Button></PhaseFooter>
    </PhaseBody>
  );
}
