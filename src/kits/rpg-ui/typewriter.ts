import { useEffect, useMemo, useState } from 'react';

const PER_SECOND = 45;
/** Text as the units a reader sees: an emoji with its modifiers is one of them. */
export function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text);
  return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
}

/** When each grapheme shows, in ms: 45 a second, a rest of 180 ms after a sentence and 90 ms after a comma. */
export function typeTimes(units: readonly string[]): number[] {
  let t = 0;
  return units.map((u) => {
    t += 1000 / PER_SECOND;
    const shown = t;
    t += /^[.?!]$/.test(u) ? 180 : u === ',' ? 90 : 0;
    return shown;
  });
}

/** `shown` is the visible part and `rest` the part still to come; `finish` shows everything at once. */
export function useTypewriter(text: string, key: string, on: boolean): { shown: string; rest: string; done: boolean; finish(): void } {
  const units = useMemo(() => graphemes(text), [text]);
  const [pos, setPos] = useState<{ key: string; n: number }>({ key, n: 0 });
  const [full, setFull] = useState<string | null>(null);
  const done = !on || full === key || (pos.key === key && pos.n >= units.length);
  useEffect(() => {
    if (done) return undefined;
    const times = typeTimes(units);
    const started = performance.now();
    setPos({ key, n: 0 });
    const timer = setInterval(() => {
      const at = performance.now() - started;
      let n = times.findIndex((t) => t > at);
      if (n < 0) n = units.length;
      setPos({ key, n });
      if (n >= units.length) setFull(key);
    }, 33);
    return () => clearInterval(timer);
  }, [key, units, done]);
  const n = done ? units.length : pos.key === key ? pos.n : 0;
  return { shown: units.slice(0, n).join(''), rest: units.slice(n).join(''), done, finish: () => setFull(key) };
}
