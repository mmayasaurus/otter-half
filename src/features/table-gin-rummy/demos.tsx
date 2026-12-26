// Six small pictures for the rules pages (spec 6.1). Each loops slowly; with reduced motion it stands still at its last frame.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { MeldRow, PlayingCard, parseCards, type CardId } from '@/kits/table-cards-kit';
import { RaceTrack } from '@/kits/table-shell-kit';
import { DEMO, UI, type DemoId } from './content';

/** Counts 0 … steps - 1 and starts over. */
function useLoop(steps: number, ms: number): number {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % steps), ms);
    return () => clearInterval(timer);
  }, [still, steps, ms]);
  return still ? steps - 1 : at;
}

const cards = (text: string): CardId[] => parseCards(text);
const GLIDE = { duration: 0.55, ease: [0.22, 1, 0.36, 1] } as const;

function Moving({ id, x, y, z = 0, rotate = 0, size = 40, faceDown, delay = 0 }: {
  id: CardId; x: number; y: number; z?: number; rotate?: number; size?: number; faceDown?: boolean; delay?: number;
}): ReactElement {
  return (
    <motion.div className="absolute top-0 left-0" style={{ zIndex: z }} initial={false} animate={{ x, y, rotate }} transition={{ ...GLIDE, delay }}>
      <PlayingCard id={id} size={size} faceDown={faceDown} />
    </motion.div>
  );
}

const Stage = ({ children }: { children: ReactNode }): ReactElement => <div className="relative h-[180px] w-[300px]">{children}</div>;

const HAND = cards('7H 7S 7C 4D 5D 6D KS JH 9C 2S');
const MESS: readonly (readonly [number, number, number])[] = [
  [18, 20, -9], [196, 84, 7], [104, 100, -5], [62, 74, 10], [232, 14, -8], [140, 26, 6], [20, 104, 5], [88, 10, -12], [250, 96, 11], [168, 60, -4],
];

function Melds(): ReactElement {
  const tidy = useLoop(2, 2600) === 1;
  return (
    <Stage>
      {HAND.map((card, i) => {
        const [x, y, rotate] = tidy
          ? i < 3 ? [28 + i * 24, 16, 0] : i < 6 ? [160 + (i - 3) * 24, 16, 0] : [66 + (i - 6) * 42, 104, 0]
          : MESS[i]!;
        return <Moving key={card} id={card} x={x!} y={y!} rotate={rotate} z={i} delay={i * 0.03} />;
      })}
    </Stage>
  );
}

const GO_HAND = cards('3C 4C 5C 9H 9D QS');
const [DRAWN, OLD] = cards('9S 6H') as [CardId, CardId];

function Go(): ReactElement {
  // 0 the table, 1 a nine comes in, 2 the queen goes
  const at = useLoop(3, 1500);
  const inHand = (i: number): { x: number; y: number } => ({ x: 60 + i * 27, y: 112 });
  return (
    <Stage>
      <div className="absolute top-2 left-[92px]"><PlayingCard id={DRAWN} size={46} faceDown /></div>
      <div className="absolute top-2 left-[162px]"><PlayingCard id={OLD} size={46} /></div>
      {GO_HAND.slice(0, 5).map((card, i) => <Moving key={card} id={card} {...inHand(i)} z={i} size={46} />)}
      <Moving id={DRAWN} {...(at === 0 ? { x: 92, y: 8 } : inHand(5))} z={20} size={46} faceDown={at === 0} />
      <Moving id={GO_HAND[5]!} {...(at === 2 ? { x: 162, y: 8 } : inHand(at === 0 ? 5 : 6))} z={at === 2 ? 30 : 6} size={46} />
    </Stage>
  );
}

function Offer(): ReactElement {
  const at = useLoop(3, 1300);
  const bubble = (shown: boolean, place: string): ReactElement => (
    <motion.span
      initial={false} animate={{ opacity: shown ? 1 : 0, scale: shown ? 1 : 0.7 }}
      className={cx('absolute left-1/2 -translate-x-1/2 rounded-pill bg-surface px-4 py-1 font-display font-bold text-ink shadow-card ring-1 ring-line', place)}
    >
      {UI.pass}
    </motion.span>
  );
  return (
    <Stage>
      {bubble(at >= 2, 'top-1')}
      <div className="absolute top-1/2 left-[90px] -translate-y-1/2"><PlayingCard id={OLD} size={52} faceDown /></div>
      <div className="absolute top-1/2 left-[158px] -translate-y-1/2"><PlayingCard id={cards('8D')[0]!} size={52} glow={at === 0} /></div>
      {bubble(at >= 1, 'bottom-1')}
    </Stage>
  );
}

function Knock(): ReactElement {
  // 0 the knocker lays down, 1 the other hand, 2 its strays join, 3 the sum
  const at = useLoop(4, 1500);
  const strays = cards('7H QD');
  const joined = at >= 2;
  return (
    <div className="flex w-full flex-col gap-1.5 px-2">
      <div className={cx('transition-opacity duration-300', at === 0 && 'opacity-0')}>
        <MeldRow melds={[cards('8S 8C 8H')]} owner={1} size="sm" loose={{ cards: cards(joined ? 'KC 9S 2C' : 'KC 9S 7H QD 2C'), label: UI.unmatched }} />
      </div>
      <p className={cx('text-center text-sm leading-5 font-extrabold text-ink transition-opacity duration-300', at < 3 && 'opacity-0')}>{DEMO.sum}</p>
      <MeldRow melds={[cards(joined ? '4H 5H 6H 7H' : '4H 5H 6H'), cards(joined ? 'QS QH QC QD' : 'QS QH QC')]} owner={0} size="sm" fresh={joined ? strays : undefined} loose={{ cards: cards('3D'), label: UI.unmatched }} />
    </div>
  );
}

function Bonuses(): ReactElement {
  return (
    <div className="grid w-full grid-cols-2 gap-2 px-3">
      {[DEMO.gin, DEMO.undercut].map((c) => (
        <div key={c.title} className="flex flex-col gap-1 rounded-control border border-line bg-surface p-2.5 text-left">
          <p className="font-display text-lg leading-tight">{c.title}</p>
          {[[c.cards, c.cardsValue], [c.bonus, DEMO.bonus]].map(([label, value]) => (
            <p key={label} className="flex items-baseline justify-between gap-1 text-xs leading-tight text-ink-2"><span>{label}</span><b className="nums text-sm text-ink">{value}</b></p>
          ))}
          <p className="flex items-baseline justify-between border-t border-line pt-1 text-sm font-bold"><span>{DEMO.points}</span><b className="nums font-display text-xl text-good">{c.total}</b></p>
        </div>
      ))}
    </div>
  );
}

function Race(): ReactElement {
  const there = useLoop(2, 2200) === 1;
  return <div className="w-full px-4"><RaceTrack target={100} scores={there ? [72, 55] : [40, 55]} previous={[40, 55]} /></div>;
}

const DEMOS: Record<DemoId, () => ReactElement> = { melds: Melds, go: Go, offer: Offer, knock: Knock, bonuses: Bonuses, race: Race };

export function Demo({ id }: { id: DemoId }): ReactElement {
  const Picture = DEMOS[id];
  return (
    <div role="img" aria-label={DEMO.alt[id]} className="flex size-full items-center justify-center">
      <div aria-hidden="true" inert className="contents"><Picture /></div>
    </div>
  );
}
