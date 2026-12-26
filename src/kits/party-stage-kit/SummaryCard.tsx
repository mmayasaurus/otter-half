import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { Button, Currency } from '@/core/ui';
import { authorMark } from './logic';
import { cx, tintStyle, useCopyGuard, useMotion, Wrap } from './parts';
import type { SummaryCardProps } from './types';

const COUNT_MS = 600;

/** Counts from 0 to the amounts once, on this row's first mount; later changes show at once. */
function RewardsRow(p: { shells: number; pearls: number }): JSX.Element {
  const motion = useMotion();
  const [t, setT] = useState(motion ? 0 : 1);
  const announced = useRef(false);
  const start = useRef({ motion, shells: p.shells, pearls: p.pearls });

  useEffect(() => {
    const from = start.current;
    if (!announced.current) {
      announced.current = true;
      if (from.shells > 0) sfx.play('coin');
      if (from.pearls > 0) sfx.play('pearl', { delay: from.shells > 0 ? 0.3 : 0 });
    }
    if (!from.motion) return undefined;
    let frame = 0;
    const began = performance.now();
    const tick = () => {
      const f = Math.min(1, Math.max(0, (performance.now() - began) / COUNT_MS));
      setT(f);
      if (f < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const eased = 1 - (1 - t) ** 3;
  const at = (n: number) => (t >= 1 ? n : Math.round(n * eased));
  return (
    <div data-rewards="" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-[1rem] bg-surface-2 px-4 py-3">
      {p.shells > 0 ? <Currency kind="shells" amount={at(p.shells)} size="lg" showLabel signed /> : null}
      {p.pearls > 0 ? <Currency kind="pearls" amount={at(p.pearls)} size="lg" showLabel signed /> : null}
    </div>
  );
}

export function SummaryCard(p: SummaryCardProps): JSX.Element {
  useCopyGuard('SummaryCard', [p.title, ...p.lines]);
  const shells = p.rewards?.shells ?? 0;
  const pearls = p.rewards?.pearls ?? 0;
  const { people } = p;
  return (
    <section data-stage="SummaryCard" className="psk-driftwood flex flex-col gap-4 rounded-card bg-surface p-5 text-ink shadow-card">
      <h2 className="font-display text-[1.5rem] font-semibold leading-tight [overflow-wrap:anywhere]">{p.title}</h2>
      {p.lines.length > 0 ? (
        <ul className="flex flex-col gap-2 text-[1rem] leading-snug">
          {p.lines.map((line, i) => <li key={i} className="[overflow-wrap:anywhere]">{line}</li>)}
        </ul>
      ) : null}
      {p.splits && p.splits.length > 0 ? (
        <table className="w-full table-fixed border-collapse text-left text-[0.875rem] leading-snug">
          {people ? (
            <thead>
              <tr>
                <td className="w-[32%]" />
                {people.map((who, i) => (
                  <th key={i} scope="col" className="px-1.5 pb-2 align-bottom font-extrabold [overflow-wrap:anywhere]">
                    <span className={`psk-mark-${authorMark(people, who)}`} style={tintStyle(who, 'textDecorationColor')}>{who.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {p.splits.map((s, i) => (
              <tr key={i} className="border-t border-line">
                <th scope="row" className={cx('py-2 pr-1.5 align-top font-semibold text-ink-2 [overflow-wrap:anywhere]', 'w-[32%]')}>{s.label}</th>
                <td className="px-1.5 py-2 align-top font-bold [overflow-wrap:anywhere]">{s.a}</td>
                <td className="py-2 pl-1.5 align-top font-bold [overflow-wrap:anywhere]">{s.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {shells > 0 || pearls > 0 ? <RewardsRow shells={Math.max(0, shells)} pearls={Math.max(0, pearls)} /> : null}
      {p.children}
      <div className="flex flex-col gap-1.5">
        <Button size="lg" block onClick={p.primary.onPress}><Wrap>{p.primary.label}</Wrap></Button>
        {p.secondary ? <Button variant="ghost" block onClick={p.secondary.onPress}><Wrap>{p.secondary.label}</Wrap></Button> : null}
      </div>
    </section>
  );
}
