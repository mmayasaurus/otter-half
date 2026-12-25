// Stand-ins for the neighbours' visual parts (Paw Hold pad, Tide Goal card, reward chips) in the demo and tests.
import { useState } from 'react';
import { Button, Card, Currency, ProgressBar } from '@/core/ui';
import type { PartsPort } from '../ports';

let press: (() => void) | null = null;
/** The demo decides what holding a paw does. */
export function onDemoPaw(fn: (() => void) | null): void {
  press = fn;
}

export const FakeParts: PartsPort = {
  Hold: ({ label, onConfirm }) => <Button block variant="secondary" onClick={onConfirm}>{label}</Button>,
  PawPad: function DemoPawPad({ size = 200 }) {
    const [held, setHeld] = useState(false);
    return (
      <button
        type="button"
        aria-label="Hold paws"
        onClick={() => { setHeld(true); press?.(); }}
        className={`grid place-items-center rounded-pill border-4 text-primary transition-colors ${held ? 'border-pearl bg-primary-soft' : 'border-line bg-surface'}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" width={size * 0.5} height={size * 0.5} fill="currentColor" aria-hidden="true">
          <ellipse cx="32" cy="42" rx="14" ry="11" />
          <circle cx="13" cy="28" r="6" /><circle cx="25" cy="17" r="6.5" /><circle cx="40" cy="17" r="6.5" /><circle cx="51" cy="28" r="6" />
        </svg>
      </button>
    );
  },
  TideGoal: function DemoTideGoal() {
    return (
      <Card variant="outline">
        <p className="font-bold text-ink">This week's Tide Goal</p>
        <div className="mt-2"><ProgressBar value={3} max={16} label="Tide Goal" /></div>
      </Card>
    );
  },
  Chips: function DemoChips({ receipt }) {
    if (!receipt || (!receipt.shells && !receipt.pearls)) return null;
    return (
      <span className="inline-flex gap-2">
        {receipt.shells > 0 && <Currency kind="shells" amount={receipt.shells} signed pill />}
        {receipt.pearls > 0 && <Currency kind="pearls" amount={receipt.pearls} signed pill />}
      </span>
    );
  },
};
