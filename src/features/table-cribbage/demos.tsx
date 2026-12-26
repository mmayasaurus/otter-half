// The little tables on the rules pages. Points and counts come from the real scorer, so they cannot be wrong.
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HIDDEN } from '@/kits/table-core-kit';
import { PlayingCard, parseCards, type CardId } from '@/kits/table-cards-kit';
import { SeatMark } from './art';
import { DEMO, SHOW, fill, type DemoId } from './content';
import { countOf, groupCombos, pegPoints, pegTotal, showScore } from './score';
import './cribbage.css';

/** Counts 0 … steps-1 for ever; under reduced motion it stays on the last picture. */
function useBeat(steps: number, ms: number): number {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % steps), ms);
    return () => clearInterval(timer);
  }, [still, steps, ms]);
  return still ? steps - 1 : at;
}

const Stage = ({ label, children }: { label: string; children: ReactNode }): ReactElement => (
  <div role="img" aria-label={label} className="relative flex h-[200px] w-full max-w-[328px] flex-col items-center justify-center gap-3" data-crib-demo="">
    <div aria-hidden="true" className="contents">{children}</div>
  </div>
);

function CribDemo(): ReactElement {
  const at = useBeat(5, 1000);
  const six = parseCards(DEMO.crib.six);
  const away = parseCards(DEMO.crib.away);
  const gone = at >= 2;
  return (
    <Stage label={DEMO.crib.label}>
      <div className="flex w-full items-center justify-around">
        <Spot name={DEMO.crib.crib}>
          <div className="relative h-14 w-14">{[0, 1].map((i) => <span key={i} className={cx('absolute top-0 transition-opacity duration-300', gone ? 'opacity-100' : 'opacity-0')} style={{ left: i * 12 }}><PlayingCard id={HIDDEN} size="sm" /></span>)}</div>
        </Spot>
        <Spot name={DEMO.crib.cut_}><PlayingCard id={at >= 3 ? parseCards(DEMO.crib.cut)[0]! : HIDDEN} size="sm" flip /></Spot>
      </div>
      <div className="flex gap-1.5">
        {six.map((c) => {
          const out = away.includes(c);
          return (
            <span key={c} className="transition-[transform,opacity] duration-300" style={{ transform: out && at >= 1 ? `translateY(${gone ? -60 : -12}px)` : undefined, opacity: out && gone ? 0 : 1 }}>
              <PlayingCard id={c} size="sm" />
            </span>
          );
        })}
      </div>
    </Stage>
  );
}

const Spot = ({ name, children }: { name: string; children: ReactNode }): ReactElement => (
  <div className="flex flex-col items-center gap-1">{children}<span className="text-sm text-ink-2">{name}</span></div>
);

/** Cards laid one by one with the count beside them, and what each one earned. */
function LayDemo({ cards, label, end }: { cards: CardId[]; label: string; end?: string }): ReactElement {
  const at = useBeat(cards.length + 2, 1100);
  const shown = cards.slice(0, Math.min(cards.length, at + 1));
  const pts = pegTotal(pegPoints(shown));
  const last = end !== undefined && at >= cards.length;
  return (
    <Stage label={label}>
      <div className="flex w-full items-center justify-center gap-4">
        <div className="flex" style={{ width: 62 + 34 * (cards.length - 1) }}>
          {shown.map((c, i) => <span key={c} className="crib-in" style={{ marginLeft: i ? -28 : 0, marginTop: i % 2 ? 12 : 0 }}><PlayingCard id={c} size="md" /></span>)}
        </div>
        <span key={shown.length} className="crib-roll nums w-14 text-center font-display text-4xl">{countOf(shown)}</span>
      </div>
      <span key={`${shown.length}${last}`} className={cx('crib-pop rounded-pill px-3 py-1 font-display text-lg', last || pts ? 'bg-accent text-accent-ink' : 'invisible')}>{last ? end : `+${pts}`}</span>
    </Stage>
  );
}

function CountDemo(): ReactElement {
  const four = useMemo(() => parseCards(DEMO.count.four), []);
  const cut = parseCards(DEMO.count.cut)[0]!;
  const groups = useMemo(() => groupCombos(showScore(four, cut, false).combos), [four, cut]);
  const steps = useMemo(() => groups.flatMap((g, i) => g.combos.map((c) => ({ g: i, c }))), [groups]);
  const at = useBeat(steps.length + 2, 750);
  const now = steps[at];
  const total = steps.slice(0, at + 1).reduce((sum, x) => sum + x.c.pts, 0);
  return (
    <Stage label={DEMO.count.label}>
      <div className="flex items-end gap-1.5">
        {[...four, cut].map((c, i) => (
          <span key={c} className={cx('transition-transform duration-150', i === 4 && 'ml-2')} style={{ transform: now?.c.cards.includes(c) ? 'translateY(-8px)' : undefined }}>
            <PlayingCard id={c} size="sm" glow={now?.c.cards.includes(c)} />
          </span>
        ))}
        <span className="nums ml-2 w-10 self-center text-center font-display text-3xl">{total}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {groups.map((g, i) => (
          <span key={g.key} className={cx('inline-flex h-8 items-center gap-1 rounded-pill px-2.5 text-sm font-semibold', now?.g === i ? 'bg-primary text-primary-ink' : 'bg-primary-soft')}>
            {fill(SHOW.chip[g.kind]![g.combos.length === 1 ? 0 : 1], { k: g.size })}<b className="nums">{`· ${g.pts}`}</b>
          </span>
        ))}
      </div>
    </Stage>
  );
}

function OrderDemo(): ReactElement {
  const at = useBeat(4, 1100);
  const home = at >= 2;
  return (
    <Stage label={DEMO.order.label}>
      {([0, 1] as const).map((seat) => (
        <div key={seat} className="relative h-11 w-[280px]">
          <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-pill bg-line" />
          <span className="absolute top-1/2 right-0 h-9 w-1 -translate-y-1/2 rounded-pill bg-line-strong" />
          <span className="absolute top-1/2 transition-[left] duration-500" style={{ left: seat === 0 ? (home ? 262 : 190) : 214, transform: 'translateY(-50%)' }}><SeatMark seat={seat} size={24} /></span>
          {seat === 0 && <span className="absolute -top-2 left-0 text-sm font-semibold text-ink-2">{DEMO.order.first}</span>}
        </div>
      ))}
      <span className={cx('rounded-pill bg-accent px-3 py-1 font-display text-lg text-accent-ink transition-opacity', home ? 'opacity-100' : 'opacity-0')}>{DEMO.order.home}</span>
    </Stage>
  );
}

const CLIMB = parseCards(DEMO.climb.cards);
const POINTS = parseCards(DEMO.points.cards);
export const demos: Record<DemoId, () => ReactElement> = {
  crib: CribDemo,
  climb: () => <LayDemo cards={CLIMB} label={DEMO.climb.label} end={DEMO.climb.go} />,
  points: () => <LayDemo cards={POINTS} label={DEMO.points.label} />,
  count: CountDemo,
  order: OrderDemo,
};
