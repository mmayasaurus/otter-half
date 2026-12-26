// The little tables on the rules pages. The real cards, the real badge and the real rules; nothing is played for good.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { PlayingCard, cardName, parseCards, type CardId, type Suit } from '@/kits/table-cards-kit';
import { SuitBadge } from './SuitPicker';
import { DEMO, type DemoId } from './content';
import { points, total } from './rules';

const cards = (codes: string): CardId[] => parseCards(codes);
const one = (code: string): CardId => cards(code)[0]!;

/** Counts 0 .. steps−1 and starts again. Under reduced motion it stays on the last picture. */
function useSteps(steps: number, everyMs: number): number {
  const still = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setN((x) => (x + 1) % steps), everyMs);
    return () => clearInterval(timer);
  }, [still, steps, everyMs]);
  return still ? steps - 1 : n;
}

function Stage({ id, label, children }: { id: DemoId; label: string; children: ReactNode }): ReactElement {
  return <div role="img" aria-label={label} data-demo={id} className="flex h-full min-h-44 w-full items-center justify-center gap-5">{children}</div>;
}
const Quiet = ({ id, ...rest }: { id: CardId; size?: number; glow?: boolean; dimmed?: boolean; faceDown?: boolean }): ReactElement => (
  <span aria-hidden="true" className="block"><PlayingCard id={id} label={cardName(id)} {...rest} /></span>
);

function Match(): ReactElement {
  const n = useSteps(3, 1100);
  const hand: [string, boolean][] = [['7C', true], ['2H', true], ['KS', false]];
  return (
    <Stage id="match" label={DEMO.match}>
      <Quiet id={one('7H')} />
      <span className="flex gap-2">
        {hand.map(([code, fits], i) => (
          <span key={code} className="block transition-transform duration-200" style={{ transform: fits && n > i ? 'translateY(-14px)' : undefined }}>
            <Quiet id={one(code)} size={54} dimmed={!fits && n === 2} />
          </span>
        ))}
      </span>
    </Stage>
  );
}

function Eights(): ReactElement {
  const n = useSteps(3, 1200);
  const laid = n > 0;
  const suit: Suit = n > 1 ? 'diamonds' : laid ? 'clubs' : 'hearts';
  return (
    <Stage id="eights" label={DEMO.eights}>
      <span className="relative block h-[87px] w-24">
        <span className="absolute top-0 left-0"><Quiet id={one('5H')} /></span>
        <span className="absolute top-0 left-7 transition-all duration-300" style={{ transform: laid ? undefined : 'translateY(70px)', opacity: laid ? 1 : 0 }}><Quiet id={one('8C')} /></span>
      </span>
      <SuitBadge suit={suit} by={n > 1 ? 'you' : null} />
    </Stage>
  );
}

function Drawing(): ReactElement {
  const n = useSteps(5, 950);
  const drawn = cards('9C 5H');
  const played = n >= 3;
  return (
    <Stage id="drawing" label={DEMO.drawing}>
      <Quiet id={drawn[0]!} faceDown />
      <Quiet id={played ? drawn[1]! : one('5S')} />
      <span className="flex gap-2">
        {drawn.map((c, i) => (
          <span key={c} className="block transition-all duration-300" style={{ opacity: n > i && !(played && i === 1) ? 1 : 0, transform: n > i ? undefined : 'translateX(-40px)' }}>
            <Quiet id={c} size={54} />
          </span>
        ))}
      </span>
    </Stage>
  );
}

function Scoring(): ReactElement {
  const held = cards('8S KD 3C');
  const n = useSteps(held.length + 2, 800);
  const up = held.slice(0, n);
  return (
    <Stage id="scoring" label={DEMO.scoring}>
      {held.map((c, i) => (
        <span key={c} className="flex flex-col items-center" aria-hidden="true">
          <Quiet id={c} size={54} faceDown={i >= n} />
          <span className="nums mt-1 font-bold text-ink-2" style={{ visibility: i < n ? 'visible' : 'hidden' }}>{points(c)}</span>
        </span>
      ))}
      <span className="nums w-14 font-display text-3xl font-bold" aria-hidden="true">{total(up)}</span>
    </Stage>
  );
}

export const demos: Record<DemoId, () => ReactElement> = {
  match: () => <Match />,
  eights: () => <Eights />,
  drawing: () => <Drawing />,
  scoring: () => <Scoring />,
};
