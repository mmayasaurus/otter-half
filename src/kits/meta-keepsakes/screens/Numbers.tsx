// Numbers that only ever go up, the same on both phones (spec 4.14).
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Card, Screen, Section, Stack, formatCount, formatDuration } from '@/core/ui';
import { useLogbook, useWorld } from '../context';
import { t } from '../strings';
import type { NumberDef } from '../types';
import { linesOf, matchesOf, type NumberLine } from './numbers.logic';
import { PILLARS, pillarName, pillarOf } from './pillars';

const COUNT_MS = 900;

/** Runs from the number this phone showed last time up to the one it is now. */
function useCountUp(from: number, to: number): number {
  const still = useReducedMotion();
  const [value, setValue] = useState(from);
  const at = useRef(from);
  useEffect(() => {
    const start = at.current;
    if (still || start === to) {
      at.current = to;
      setValue(to);
      return;
    }
    let frame = 0;
    const begin = performance.now();
    const step = (time: number): void => {
      const p = Math.min(1, (time - begin) / COUNT_MS);
      at.current = Math.round(start + (to - start) * (1 - (1 - p) ** 3));
      setValue(at.current);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, still]);
  return value;
}

const show = (def: NumberDef, n: number): string => (def.format === 'minutes' ? formatDuration(n * 60_000) : formatCount(n));

function Line({ line }: { line: NumberLine }) {
  const value = useCountUp(line.from, line.value);
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-xl" aria-hidden="true">{line.def.icon}</span>
      <dt className="min-w-0 flex-1 font-semibold text-ink">{line.def.label}</dt>
      <dd className="font-display text-2xl font-semibold text-ink tabular-nums" aria-label={show(line.def, line.value)}>{show(line.def, value)}</dd>
    </div>
  );
}
const Lines = ({ lines }: { lines: readonly NumberLine[] }) => (
  <Card><dl className="divide-y divide-line">{lines.map((line) => <Line key={line.def.id} line={line} />)}</dl></Card>
);

export function Numbers() {
  const world = useWorld();
  const { core: { registry }, remember } = useLogbook();
  // The largest value shown on this phone so far; a line never steps back.
  const top = useRef<Record<string, number>>({});
  const [first] = useState(() => ({ ...world?.seen.maxShown }));
  const defs = registry.numbers();
  const lines = world ? linesOf(world, defs, { first, top: top.current }) : [];
  const behind = lines.filter((line) => line.behind).map((line) => line.def.id).join(', ');
  useEffect(() => {
    if (import.meta.env.DEV && behind) console.warn(`[keepsakes] these numbers read lower than before: ${behind}`);
  }, [behind]);
  const now = JSON.stringify(Object.fromEntries(lines.map((line) => [line.def.id, line.value])));
  useEffect(() => {
    const values = JSON.parse(now) as Record<string, number>;
    Object.assign(top.current, values);
    const fresh = Object.entries(values).filter(([id, n]) => n > (first[id] ?? 0));
    if (fresh.length === 0) return;
    const timer = setTimeout(() => {
      remember({ maxShown: Object.fromEntries(fresh) });
      for (const [id, n] of fresh) first[id] = n;
    }, 1500);
    return () => clearTimeout(timer);
  }, [now, first, remember]);
  if (!world) return null;
  const own = lines.filter((line) => line.def.moduleId === 'meta-keepsakes');
  const rest = lines.filter((line) => line.def.moduleId !== 'meta-keepsakes');
  const matches = matchesOf(world, defs);
  return (
    <Screen title={t('numbers.title')} subtitle={t('numbers.sub')}>
      <Stack gap={6}>
        <Section title={t('numbers.ours')}><Lines lines={own} /></Section>
        {PILLARS.map((pillar) => {
          const some = rest.filter((line) => pillarOf(line.def.moduleId) === pillar);
          return some.length > 0 && <Section key={pillar} title={pillarName(pillar)}><Lines lines={some} /></Section>;
        })}
        {matches.length > 0 && (
          <Section title={t('numbers.h2h')} description={t('numbers.h2h.sub')}>
            <Stack gap={3}>
              {matches.map((m) => (
                <Card key={m.def.id}>
                  <p className="flex items-center gap-2 font-bold text-ink"><span aria-hidden="true">{m.def.icon}</span>{m.def.label}</p>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-ink-2">
                    <span>{t('numbers.played', { n: m.played })}</span>
                    {m.sides.map((side) => <span key={side.id}>· {side.name} {side.wins}</span>)}
                    <span>· {t('numbers.drawn', { n: m.draws })}</span>
                  </p>
                </Card>
              ))}
            </Stack>
          </Section>
        )}
      </Stack>
    </Screen>
  );
}
