// Up to eight things the two of you have done here, added together (spec 3.7, 4.8).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { floatText } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { Button, Card, Section } from '@/core/ui';
import { COPY } from '../content/copy';
import { useOurNumbers } from '../hooks';
import { labelFor, pickTiles, type NumberKey, type NumberRow } from '../numbers';
import { CONTRACTS, NUMBER_SOURCES, useInstalled, useLoaded } from '../platform';
import { figure } from '../words';
import { FunFact } from './FunFact';
import { useCountUp } from './useCountUp';

/** Counts the questions both have answered, once the page has painted. Renders nothing. */
function QuestionDays({ onValue }: { onValue(n: number): void }): null {
  const { docs } = useCollection<{ pairedAt?: number | null }>(CONTRACTS.questionDays);
  const n = useMemo(() => docs.filter((d) => d.data?.pairedAt != null).length, [docs]);
  useEffect(() => onValue(n), [n, onValue]);
  return null;
}

/** The figures, and a probe the caller renders to feed them. */
export function useNumbers(): { values: Record<NumberKey, number>; ready: boolean; probe: ReactElement | null } {
  const [questions, setQuestions] = useState(0);
  const values = useOurNumbers(questions);
  const ready = useLoaded(NUMBER_SOURCES);
  const installed = useInstalled();
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPainted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return { values, ready, probe: painted && installed.has('us-tide-question') ? <QuestionDays onValue={setQuestions} /> : null };
}

export function NumbersGrid(): ReactElement | null {
  const nav = useNav();
  const installed = useInstalled();
  const { values, ready, probe } = useNumbers();
  const tiles = pickTiles(values);
  if (tiles.length === 0 && !ready) return probe;
  const start = COPY.numbers.starts.find((s) => installed.has(s.feature));
  return (
    <Section
      title={COPY.numbers.title}
      description={COPY.numbers.sub}
      action={tiles.length > 0 ? <Button size="sm" variant="ghost" onClick={() => nav.go('/numbers')}>{COPY.numbers.all}</Button> : undefined}
    >
      {probe}
      {ready ? <FunFact values={values} /> : null}
      {tiles.length === 0 ? (
        <Card variant="flat" tone="together" className="flex flex-col items-start gap-3">
          <p className="text-ink-2">{COPY.numbers.empty}</p>
          {start ? <Button variant="secondary" onClick={() => nav.open(start.feature)}>{start.label}</Button> : null}
        </Card>
      ) : (
        <div className="@container">
          {/* Large text gets one column: below 13.5rem of width a pair no longer fits. */}
          <div className="grid grid-cols-1 gap-3 @min-[13.5rem]:grid-cols-2">
            {tiles.map((t) => <Tile key={t.key} tile={t} onOpen={t.opens && installed.has(t.opens) ? () => nav.open(t.opens!) : undefined} />)}
          </div>
        </div>
      )}
    </Section>
  );
}

function Tile({ tile, onOpen }: { tile: NumberRow; onOpen?(): void }): ReactElement {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useCountUp(tile.key, tile.value, el);
  const last = useRef(tile.value);
  useEffect(() => {
    const grew = tile.value - last.current;
    last.current = tile.value;
    if (grew > 0 && document.visibilityState === 'visible') floatText(`+${figure(grew)}`, el.current);
  }, [tile.value]);
  return (
    <Card padded="sm" onClick={onOpen} className="flex h-full flex-col gap-0.5 text-left" data-number={tile.key}>
      <span className="flex items-center justify-between gap-2">
        <span className="nums font-display text-3xl font-semibold leading-tight text-ink" ref={el}>
          <span aria-hidden="true">{figure(shown)}</span>
          <span className="sr-only">{figure(tile.value)}</span>
        </span>
        <span aria-hidden="true" className="text-2xl leading-none">{tile.emoji}</span>
      </span>
      <span className="text-sm font-bold text-ink-2">{labelFor(tile, tile.value)}</span>
    </Card>
  );
}
