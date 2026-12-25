// The tide-breaker, drawn: two guesses afloat on a number line and the true value dropped between them.
import { cx } from '@/core/ui';
import { PartnerOtter, type Who } from '@/kits/party-stage-kit';
import type { TieBreak } from '../logic/types';
import { withUnit } from './PayoffPanel';
import './trivia.css';

export function Buoys({ tb, people, me }: { tb: TieBreak; people: readonly [Who, Who]; me: string }) {
  const guesses = [tb.x, tb.y] as const;
  const known = [tb.value, ...guesses.filter((n): n is number => n !== null)];
  const lo = Math.min(...known);
  const span = Math.max(...known) - lo || 1;
  const at = (n: number): number => 12 + (76 * (n - lo)) / span;
  const away = guesses.map((n) => (n === null ? Infinity : Math.abs(n - tb.value)));
  const nearer = away[0] === away[1] ? null : away[0]! < away[1]! ? 0 : 1;
  const name = (seat: 0 | 1): string => (people[seat].id === me ? 'You' : people[seat].name);
  const words = ([0, 1] as const).map((seat) => `${name(seat)}: ${guesses[seat] === null ? 'no guess' : withUnit(guesses[seat]!)}`).join(' · ');
  return (
    <figure className="rounded-card bg-surface p-4 shadow-card" data-tide-breaker={nearer === null ? 'level' : nearer}>
      <div aria-hidden="true" className="relative mb-1 h-24">
        <span className="absolute inset-x-2 top-[3.6rem] h-1 rounded-full bg-tone-soft" />
        {([0, 1] as const).map((seat) => (guesses[seat] === null ? null : (
          <span key={seat} className={cx('absolute top-1 -translate-x-1/2', seat === 1 && guesses[0] === guesses[1] && 'ml-5')} style={{ left: `${at(guesses[seat]!)}%` }}>
            <span className={cx('flex flex-col items-center', nearer === seat && 'tt-bob')}>
              <PartnerOtter who={people[seat]} size={36} silent />
              <span className="h-4 w-0.5 bg-line-strong" />
            </span>
          </span>
        )))}
        <span className="absolute top-[3.2rem] flex -translate-x-1/2 flex-col items-center" style={{ left: `${at(tb.value)}%` }}>
          <span className="h-4 w-4 rotate-45 rounded-sm bg-good" />
          <span className="nums mt-1.5 whitespace-nowrap text-sm font-extrabold text-ink">{tb.value.toLocaleString('en-GB')}</span>
        </span>
      </div>
      <figcaption className="text-center text-sm font-bold leading-snug text-ink">
        {words} · it was {withUnit(tb.value, tb.unit)}.
        <span className="block font-semibold text-ink-2">{nearer === null ? 'Nothing between you.' : `${name(nearer)} ${name(nearer) === 'You' ? 'were' : 'was'} nearer.`}</span>
      </figcaption>
    </figure>
  );
}
