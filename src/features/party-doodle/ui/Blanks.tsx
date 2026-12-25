// One box per letter, wrapping only between words. Screen readers get the whole row as one sentence.
import type { MaskCell } from '../logic/words';

function wordsOf(cells: MaskCell[]): MaskCell[][] {
  const out: MaskCell[][] = [[]];
  for (const c of cells) {
    if (c.kind === 'gap') out.push([]);
    else out.at(-1)!.push(c);
  }
  return out;
}

export function Blanks({ cells, label }: { cells: MaskCell[]; label: string }) {
  const words = wordsOf(cells);
  // the longest word must fit a 360 px phone
  const longest = Math.max(...words.map((w) => w.length));
  const width = longest > 11 ? '1.25rem' : longest > 9 ? '1.5rem' : '1.75rem';
  return (
    <div role="img" aria-label={label} data-testid="blanks" className="flex flex-wrap items-end justify-center gap-x-5 gap-y-2">
      {words.map((word, i) => (
        <span key={i} aria-hidden="true" className="flex items-end gap-1">
          {word.map((c, j) => (c.kind === 'mark'
            ? <span key={j} className="px-0.5 pb-1 text-xl font-extrabold text-ink-2">{c.ch}</span>
            : (
              <span key={j} data-kind={c.kind} style={{ width }}
                className={`grid h-9 place-items-center rounded-lg border-b-[3px] font-display text-xl ${c.kind === 'shown'
                  ? 'border-shell bg-shell-soft text-ink' : 'border-line-strong bg-surface-2'}`}>
                {c.ch.toUpperCase()}
              </span>
            )))}
        </span>
      ))}
    </div>
  );
}
