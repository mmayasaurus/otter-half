// A split scene: my half on torn paper, and three ways to pass it on. The other half never reaches this file.
import type { JSX } from 'react';
import { Lock, MessageCircle, PencilLine, Quote } from 'lucide-react';
import { TextField, cx, renderIcon } from '@/core/ui';
import type { IconLike } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { SAY_MAX, fill, sayAnswer, visibleHalf } from '../logic/text';
import { READER, tell } from '../strings';
import type { ReaderModel } from '../hooks/model';
import type { StopAnswer, TextSize } from '../types';
import { PageText } from './PageText';

export type Telling = 'told' | 0 | 1 | 'say';

/** The half that is mine, with the edge where the other one came off. */
export function MyHalf({ model, size, tearing }: { model: ReaderModel; size: TextSize; tearing: boolean }): JSX.Element | null {
  const still = useReducedMotion();
  const half = visibleHalf(model.node, model.seat);
  if (!half) return null;
  return (
    <div className="relative">
      {tearing && !still ? (
        <span aria-hidden="true" className={cx('pt-float-off pointer-events-none absolute inset-y-3 w-1/3 bg-surface-2 shadow-card', model.seat === 'a' ? 'right-0' : 'left-0')} />
      ) : null}
      <section data-half={model.seat} className={cx('relative bg-surface py-5', tearing && 'pt-half',
        model.seat === 'a' ? 'pt-half-a rounded-l-card pl-5 pr-7' : 'pt-half-b rounded-r-card pl-7 pr-5')}>
        <h2 className="mb-3 flex items-center gap-2 font-body text-[0.8125rem] font-extrabold uppercase tracking-[0.06em] text-tone">
          <Lock size={15} strokeWidth={2.6} aria-hidden="true" />{READER.onlyYou}
        </h2>
        <PageText paragraphs={[fill(half.text, model.names)]} size={size} />
      </section>
    </div>
  );
}

function Way({ icon, on, title, hint, onPick }: { icon: IconLike; on: boolean; title: string; hint?: string; onPick: () => void }): JSX.Element {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={() => { sfx.play('tap'); haptics.tap(); onPick(); }}
      className={cx('flex min-h-[3.25rem] w-full items-center gap-3 rounded-control border-2 px-3.5 py-2 text-left', on ? 'border-tone bg-tone-soft' : 'border-line bg-surface')}>
      <span aria-hidden="true" className={cx('flex-none text-[1.25rem]', on ? 'text-tone' : 'text-ink-3')}>{renderIcon(icon)}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="block text-[1rem] font-bold leading-snug text-ink">{title}</span>
        {hint ? <span className="block text-[0.8125rem] font-semibold leading-snug text-ink-2">{hint}</span> : null}
      </span>
    </button>
  );
}

export function SplitPanel({ model, way, text, onWay, onText }: {
  model: ReaderModel; way: Telling | undefined; text: string; onWay: (w: Telling) => void; onText: (t: string) => void;
}): JSX.Element | null {
  const half = visibleHalf(model.node, model.seat);
  if (!half) return null;
  const title = tell.title(model.other.name);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-center font-display text-[1.1875rem] font-semibold leading-snug">{title}</h2>
      <div role="radiogroup" aria-label={title} className="flex flex-col gap-2">
        <Way icon={MessageCircle} on={way === 'told'} title={READER.told} hint={READER.toldHint} onPick={() => onWay('told')} />
        {([0, 1] as const).map((i) => (
          <Way key={i} icon={Quote} on={way === i} title={fill(half.gists[i], model.names)} onPick={() => onWay(i)} />
        ))}
        <Way icon={PencilLine} on={way === 'say'} title={READER.own} onPick={() => onWay('say')} />
      </div>
      {way === 'say' ? (
        <TextField label={READER.ownLabel} value={text} onChange={(t) => { model.touch(); onText(t); }} maxLength={SAY_MAX} showCount autoFocus />
      ) : null}
    </section>
  );
}

export function tellingAnswer(n: string, way: Telling | undefined, text: string): StopAnswer | null {
  if (way === undefined) return null;
  return way === 'say' ? sayAnswer(n, text) : { n, s: way };
}
