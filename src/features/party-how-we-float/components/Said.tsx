// An answer as its author gave it. Typed words stand in quotation marks; a ranking keeps its order.
import { cx } from '@/core/ui';
import { answerParts } from '../logic/words';
import type { FloatAnswer, Question } from '../types';
import { PlaceShell } from './PickThree';

export function Said(p: { q: Question; a: FloatAnswer; note?: string; small?: boolean }) {
  const parts = answerParts(p.q, p.a) ?? [];
  return (
    <>
      {parts.length > 1 ? (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {parts.map((text, i) => (
            <li key={text} className="flex items-start gap-2 text-[0.9375rem] font-bold leading-snug"><PlaceShell n={i + 1} /><span className="min-w-0 pt-1 [overflow-wrap:anywhere]">{text}</span></li>
          ))}
        </ol>
      ) : (
        <p className={cx('font-bold leading-snug [overflow-wrap:anywhere]', p.small ? 'text-[0.9375rem]' : 'text-[1.0625rem]')}>{parts[0]}</p>
      )}
      {p.note ? (
        <p className="mt-2 rounded-[1rem] rounded-tl-[0.25rem] bg-surface-2 px-3 py-2 text-[0.9375rem] leading-snug text-ink [overflow-wrap:anywhere]">
          <span className="psk-sr-only">Note: </span>{p.note}
        </p>
      ) : null}
    </>
  );
}
