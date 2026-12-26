// The little boards on the rules pages: a fixed script, played once, then still.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { EdgeGrid } from '@/kits/table-board-kit';
import type { DemoScript } from './content';
import { game, shownOf, topology } from './rules';
import type { Shown } from './rules';

const BEAT_MS = 1200;

/** Every picture of a demo, the opening one first. What was there before shows as plain border lines. */
export function frames(script: DemoScript): Shown[] {
  let s = game.setup({ size: 3, border: false }, { seed: 'demo', n: 0 }, { firstSeat: 0 });
  s = { ...s, lines: topology(3).ids.map((id) => (script.before.includes(id) ? 3 : 0)) };
  return [shownOf(s), ...script.steps.map((text) => {
    s = game.apply(s, game.decode!(text), s.turn).state;
    return shownOf(s);
  })];
}

export function Demo({ script, label }: { script: DemoScript; label: string }): ReactElement {
  const reduced = useReducedMotion();
  const all = useMemo(() => frames(script), [script]);
  const [at, setAt] = useState(0);
  const last = all.length - 1;
  const frame = all[reduced ? last : at]!;
  useEffect(() => {
    if (reduced || at >= last) return;
    const timer = setTimeout(() => setAt(at + 1), BEAT_MS);
    return () => clearTimeout(timer);
  }, [at, last, reduced]);
  return <div className="w-[180px]"><EdgeGrid rows={3} cols={3} edges={frame.edges} boxes={frame.boxes} last={frame.last} label={label} /></div>;
}
