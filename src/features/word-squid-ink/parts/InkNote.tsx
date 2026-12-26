// The paper both seals are played on (spec 3.8): words that wrap whole, cells that hold a letter, a blank or a mark.
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { cx } from '@/core/ui';
import { pieces, wordLabel } from '../cells';
import type { InkCell, InkWord } from '../cells';

const REM = { tide: 1.375, cipher: 1.5 } as const;
const REACH_PX = 24;
const PACE = { tide: { step: 40, most: 480 }, cipher: { step: 15, most: 300 } } as const;

/** How many cells fit side by side, kept right when the paper or the text size changes. */
function useColumns(layout: 'tide' | 'cipher') {
  const box = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setColumns(Math.floor(el.clientWidth / (REM[layout] * rem)));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [layout]);
  return { box, columns };
}

export interface InkNoteProps {
  words: readonly InkWord[];
  layout: 'tide' | 'cipher';
  label: string;
  /** cipher letter */
  selected?: string | null;
  onPick?: (cipherLetter: string, word: number) => void;
  /** plain letters standing in for two */
  conflicts?: ReadonlySet<string>;
  /** cipher letters that are settled */
  locked?: ReadonlySet<string>;
  /** words that settle together */
  complete?: ReadonlySet<number>;
  /** Text that was there from the start ('e', or cipher + plain) and does not need to arrive. `true`: nothing moves. */
  calm?: ReadonlySet<string> | true;
}

export function InkNote({ words, layout, label, selected, onPick, conflicts, locked, complete, calm }: InkNoteProps) {
  const { box, columns } = useColumns(layout);

  const pick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onPick) return;
    let best: HTMLElement | null = null;
    let reach = REACH_PX;
    for (const el of event.currentTarget.querySelectorAll<HTMLElement>('[data-c]')) {
      const r = el.getBoundingClientRect();
      const dx = Math.max(r.left - event.clientX, 0, event.clientX - r.right);
      const dy = Math.max(r.top - event.clientY, 0, event.clientY - r.bottom);
      const away = Math.hypot(dx, dy);
      if (away < reach) [best, reach] = [el, away];
    }
    if (best?.dataset.c) onPick(best.dataset.c, Number(best.dataset.w));
  };

  const cell = (c: InkCell, word: InkWord) => {
    if (!c.letter) return <span key={c.id} className="sq-cell" data-layout={layout} data-mark="true"><span className="sq-glyph text-ink">{c.text}</span></span>;
    const plain = c.text.toLowerCase();
    const tag = layout === 'cipher' ? `${c.cipher}${plain}` : plain;
    const moves = plain !== '' && calm !== true && !calm?.has(tag);
    const { step, most } = PACE[layout];
    return (
      <span
        key={c.id} className="sq-cell text-ink" data-layout={layout} data-open={plain !== ''} data-c={c.cipher} data-w={word.id}
        data-selected={c.cipher !== undefined && c.cipher === selected} data-conflict={plain !== '' && conflicts?.has(plain)}
      >
        {plain && (
          <span key={tag} className={cx('sq-glyph', moves && (layout === 'tide' ? 'sq-wick' : 'sq-drop'))} style={{ '--sq-i': Math.min(most, c.nth * step) } as CSSProperties}>{c.text}</span>
        )}
        <span className="sq-blank" />
        {layout === 'cipher' && <span className="sq-under">{c.cipherText}</span>}
        {c.cipher !== undefined && locked?.has(c.cipher) && <span className="sq-dot" />}
      </span>
    );
  };

  return (
    // The letter strip is the full-size, focusable way to do what a tap on the paper does.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div ref={box} role="group" aria-label={label} onClick={onPick && pick} className="w-full select-none">
      <div className="sq-words">
        {words.map((word) => (
          <span key={word.id} className="contents">
            <span className="sr-only">{wordLabel(word, words.length, layout)} </span>
            {pieces(word.cells, columns).map((row, i, rows) => (
              <span key={i} aria-hidden="true" className={cx('sq-word', complete?.has(word.id) && 'sq-settle')}>
                {row.map((c) => cell(c, word))}
                {i < rows.length - 1 && <span className="sq-break" data-break>≀</span>}
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
