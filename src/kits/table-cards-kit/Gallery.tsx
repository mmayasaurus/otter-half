// Every part of the kit in every state. A dev tool: see CardsGallery.tsx.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Chip, Section, SegmentedControl, Stepper, Switch } from '@/core/ui';
import { CardChips } from './CardChips';
import { CardGrid } from './CardGrid';
import { Hand } from './Hand';
import { MeldRow } from './MeldRow';
import { OpponentHand } from './OpponentHand';
import { Pile } from './Pile';
import { PlayingCard } from './PlayingCard';
import { Sandbox } from './Sandbox';
import { SandboxTable } from './SandboxTable';
import { useCardAnimator } from './animator';
import { CARD_BACKS } from './art/backs';
import { cardSfx } from './sfx';
import { deal, freshDeck, topOf } from './deck';
import { bestMelds } from './melds';
import { pipValue } from './model';
import { dealTable, moveTable, viewTable, type TableMove } from './sandboxTable';
import { CardStyleProvider } from './style';
import { parseCards } from './text';
import { HIDDEN, type CardAnim, type CardId, type CardStyle } from './types';
import { useHandOrder } from './useHandOrder';
import { useHandSelection } from './useHandSelection';

const c = (text: string): CardId[] => parseCards(text);

/** The gallery opens in the state its address asks for: ?tab=hand&cards=14&on=melds,left,large */
const query = new URLSearchParams(location.search);
const asked = new Set((query.get('on') ?? '').split(','));
const START: CardStyle = {
  back: query.get('back') ?? 'kelp-weave', fourColour: asked.has('four'), largeIndex: asked.has('large'), leftHanded: asked.has('left'),
  drag: !asked.has('nodrag'), speed: asked.has('slow') ? 0.5 : 1,
};

function Shelf({ children, tight }: { children: ReactNode; tight?: boolean }) {
  return <div className={`flex flex-wrap items-end ${tight ? 'gap-1.5' : 'gap-3'}`}>{children}</div>;
}

function Faces() {
  const suits = ['S', 'H', 'C', 'D'];
  return (
    <>
      <Section title="Faces">
        <Shelf>{c('AS 7H 10C JS QH KD X1 X2').map((id) => <PlayingCard key={id} id={id} size="lg" />)}</Shelf>
      </Section>
      <Section title="The pack">
        <div className="flex flex-col gap-1.5">
          {suits.map((s) => (
            <div key={s} className="flex">
              {['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'].map((r) => (
                <div key={r} className="w-[7.4%] flex-none">
                  <PlayingCard id={c(r + s)[0]!} size="sm" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </Section>
      <Section title="States">
        <Shelf>
          <PlayingCard id={c('9H')[0]!} />
          <PlayingCard id={c('9H')[0]!} selected />
          <PlayingCard id={c('9H')[0]!} dimmed />
          <PlayingCard id={c('9H')[0]!} glow />
          <PlayingCard id={c('9H')[0]!} mark="new" />
          <PlayingCard id={c('9H')[0]!} mark="pair" />
          <PlayingCard id={HIDDEN} glow />
          <FlipCard />
        </Shelf>
      </Section>
      <Section title="Backs">
        <Shelf>
          {CARD_BACKS.map((b) => (
            <figure key={b.id} className="flex flex-col items-center gap-1.5">
              <PlayingCard id={HIDDEN} size="lg" back={b.id} />
              <figcaption className="w-24 text-center text-xs text-ink-2">
                <b className="block text-ink">{b.name}</b>
                {b.blurb}
              </figcaption>
            </figure>
          ))}
        </Shelf>
      </Section>
      <Section title="In a line of text">
        <p className="text-ink-2">
          Run <CardChips cards={c('7D 8D 9D')} /> and a set <CardChips cards={c('KS KH KC')} />, plus <CardChips cards={c('10S X1 X2')} />
        </p>
      </Section>
    </>
  );
}

function FlipCard() {
  const [up, setUp] = useState(true);
  return <PlayingCard id={c('QS')[0]!} faceDown={!up} onTap={() => setUp(!up)} label="Turn this card over" />;
}

function HandLab({ drag }: { drag: boolean }) {
  const [n, setN] = useState(Number(query.get('cards') ?? 10));
  const [grouped, setGrouped] = useState(asked.has('melds'));
  const [multi, setMulti] = useState(asked.has('multi'));
  const [limited, setLimited] = useState(asked.has('limited'));
  const [log, setLog] = useState('Tap a card to lift it, tap again to play it.');
  const all = useMemo(() => deal({ seed: 'gallery-hand', n: 0 }, freshDeck(), [30]).hands[0]!, []);
  const cards = useMemo(() => all.slice(0, n), [all, n]);
  const order = useHandOrder('gallery', cards);
  const playable = limited ? cards.filter((x) => pipValue(x) < 8) : undefined;
  const groups = useMemo(() => (grouped ? bestMelds(cards, pipValue).melds : undefined), [grouped, cards]);
  const sel = useHandSelection({
    mode: multi ? 'multi' : 'single',
    cards: order.ordered,
    playable,
    onPlay: (x) => setLog(`Played: ${x}`),
    onIllegal: () => setLog('That one has to wait.'),
  });
  return (
    <Section title="Hand" description={`Up to 30 cards.${drag ? ' Drag up to play, sideways to arrange.' : ' Dragging is off.'}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Stepper label="Cards" value={n} min={0} max={30} onChange={setN} />
        <Chip selected={grouped} onClick={() => setGrouped(!grouped)}>Melds</Chip>
        <Chip selected={multi} onClick={() => setMulti(!multi)}>Multi</Chip>
        <Chip selected={limited} onClick={() => setLimited(!limited)}>Some playable</Chip>
      </div>
      <div className="-mx-4">
        <Hand
          cards={order.ordered}
          selected={sel.selected}
          playable={playable}
          onTap={sel.onTap}
          onPlay={sel.onPlay}
          onReorder={order.setOrder}
          sortButton
          sortMode={order.mode}
          onSort={order.sortBy}
          newest={order.newest}
          multi={multi}
          groups={groups}
        />
      </div>
      <p className="mt-1 text-center text-sm text-ink-2" data-testid="hand-log">{log}</p>
    </Section>
  );
}

function Zones() {
  const [cells, setCells] = useState(() => c('?? 4H ?? ?? 4C KD'));
  const under = c('9S 2D 6H');
  const [talk, setTalk] = useState(false);
  const [open, setOpen] = useState(asked.has('open'));
  return (
    <>
      <Section title="Piles">
        <div className="flex flex-wrap items-start justify-around gap-y-4">
          <Pile label="Stock" zone="g-stock" faceDown count={31} action="Draw" glow onTap={cardSfx.land} />
          <Pile label="Thin" faceDown count={6} />
          <Pile label="Last one" faceDown count={1} />
          <Pile label="Discard" zone="g-discard" cards={under} count={6} action="Take" onTap={cardSfx.land} />
          <Pile label="Fanned" cards={under} fan={3} count={3} />
          <Pile label="Empty" count={0} />
          <Pile label="Small" size="sm" top={c('AD')[0]} count={2} />
        </div>
      </Section>
      <Section title="The other hand">
        <div className="-mx-4 flex flex-col gap-2">
          <OpponentHand zone="g-opp-1" count={10} name="Robin" thinking={talk} revealed={open ? c('3S 4S 5S 9H 9D 9C KS QD 2H 7C') : undefined} />
          <OpponentHand zone="g-opp-2" count={0} name="Robin" />
          <OpponentHand zone="g-opp-3" count={21} rotated />
        </div>
        <div className="mt-2 flex gap-2">
          <Chip selected={talk} onClick={() => setTalk(!talk)}>Thinking</Chip>
          <Chip selected={open} onClick={() => setOpen(!open)}>Showdown</Chip>
        </div>
      </Section>
      <Section title="Melds">
        <div className="flex flex-col gap-4">
          <MeldRow zone="g-melds-1" owner={0} melds={[c('5S 5H 5D'), c('6S 7S 8S 9S'), c('QC KC JC').sort((a, b) => a - b)]} highlight={[1]} onMeldTap={() => cardSfx.land()} fresh={c('9S')} loose={{ cards: c('2D 4H KS'), label: 'Left over' }} />
          <MeldRow zone="g-melds-2" owner={1} size="md" melds={[c('AH 2H 3H'), c('10S 10D 10C')]} />
        </div>
      </Section>
      <Section title="Grid">
        <CardGrid
          zone="g-grid"
          rows={2}
          cols={3}
          cards={cells}
          marks={{ 1: 'pair', 4: 'pair' }}
          selectable={cells.flatMap((x, i) => (x === HIDDEN ? [i] : []))}
          onTap={(i) => setCells(cells.map((x, k) => (k === i ? c('AS 4H 8D JC 4C KD')[i]! : x)))}
        />
        <div className="mt-3 flex justify-center">
          <Button variant="secondary" size="sm" onClick={() => setCells(c('?? 4H ?? ?? 4C KD'))}>Turn them back</Button>
        </div>
      </Section>
    </>
  );
}

interface Spread {
  hand: CardId[];
  stock: CardId[];
  discard: CardId[];
  melds: CardId[][];
  crib: CardId;
}
const SPREAD: Spread = { hand: c('6D 7D 8D 9S KC'), stock: c('2C 5S AH 4D JS 3H'), discard: c('4S 5C QH'), melds: [c('9H 9C 9D')], crib: HIDDEN };
const RUN = c('6D 7D 8D');
const [NINE, LADY] = c('9S QS') as [CardId, CardId];

/** Every kind of flight, one button each. Wired as the README says: the next position comes when the cards have landed. */
function MotionLab({ speed }: { speed: CardStyle['speed'] }) {
  const { run, skip, release, busy, layer } = useCardAnimator(speed);
  const [at, setAt] = useState(SPREAD);
  const [move, setMove] = useState<{ steps: CardAnim[]; next: Spread } | null>(null);
  useLayoutEffect(() => {
    if (!move) return;
    let live = true;
    void run(move.steps).then(() => {
      if (!live) return;
      setAt(move.next);
      setMove(null);
    });
    return () => {
      live = false;
      skip();
      release();
    };
  }, [move, run, skip, release]);

  const drawn = topOf(at.stock);
  const top = topOf(at.discard);
  const last = at.hand[at.hand.length - 1];
  const without = (...cards: CardId[]): CardId[] => at.hand.filter((x) => !cards.includes(x));
  const go = (steps: CardAnim[], next: Partial<Spread>) => () => setMove({ steps, next: { ...at, ...next } });
  const button = (label: string, ready: boolean, act: () => (() => void) | false) => (
    <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => (act() || skip)()}>
      {label}
    </Button>
  );
  return (
    <Section title="Motion">
      <div className="relative -mx-4 flex flex-col gap-3 bg-surface-2 py-3">
        <div className="flex items-start justify-center gap-6">
          <Pile label="Stock" zone="m-stock" faceDown count={at.stock.length} />
          <Pile label="Discard" zone="m-discard" cards={at.discard} count={at.discard.length} />
          <div className="p-1">
            <CardGrid zone="m-crib" label="Crib" rows={1} cols={1} size="md" cards={[at.crib]} />
          </div>
        </div>
        <MeldRow zone="m-melds" owner={0} melds={at.melds} />
        <Hand zone="m-hand" label="Practice hand" cards={at.hand} />
        {layer}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {button('Draw', at.hand.length < 10, () => drawn !== undefined && go([{ t: 'draw', card: drawn, from: 'm-stock', to: 'm-hand' }], { stock: at.stock.slice(0, -1), hand: [...at.hand, drawn] }))}
        {button('Take', at.discard.length > 0, () => top !== undefined && go([{ t: 'draw', card: top, from: 'm-discard', to: 'm-hand' }], { discard: at.discard.slice(0, -1), hand: [...at.hand, top] }))}
        {button('Discard', at.hand.length > 0, () => last !== undefined && go([{ t: 'discard', card: last, from: { zone: 'm-hand', card: last }, to: 'm-discard' }], { hand: without(last), discard: [...at.discard, last] }))}
        {button('Lay a run', RUN.every((x) => at.hand.includes(x)), () =>
          go(RUN.map((card) => ({ t: 'play', card, from: { zone: 'm-hand', card }, to: 'm-melds', stagger: true })), { hand: without(...RUN), melds: [...at.melds, RUN] }))}
        {button('Lay off', at.hand.includes(NINE), () =>
          go([{ t: 'play', card: NINE, from: { zone: 'm-hand', card: NINE }, to: { zone: 'm-melds', card: c('9H')[0]! } }], { hand: without(NINE), melds: at.melds.map((m, i) => (i === 0 ? c('9S 9H 9C 9D') : m)) }))}
        {button('Turn over', true, () =>
          go([{ t: 'flip', card: LADY, faceUp: at.crib === HIDDEN, from: { zone: 'm-crib', slot: 0 }, to: 'm-crib' }], { crib: at.crib === HIDDEN ? LADY : HIDDEN }))}
        {button('Gather', at.discard.length > 0, () => top !== undefined && go([{ t: 'collect', card: top, from: 'm-discard', to: 'm-stock' }], { discard: [], stock: [...at.discard, ...at.stock] }))}
        <Button size="sm" variant="ghost" disabled={busy || at === SPREAD} onClick={() => setAt(SPREAD)}>Start over</Button>
      </div>
    </Section>
  );
}

/** The sandbox table for one phone: the other seat draws and lets go by itself. */
function LocalTable() {
  const [state, setState] = useState(() => dealTable('gallery-1', 0));
  const deals = useRef(1);
  const view = useMemo(() => viewTable(state, 0), [state]);
  useEffect(() => {
    if (state.turn !== 1) return;
    const t = setTimeout(() => {
      const move: TableMove = state.drew ? { t: 'discard', card: state.hands[1][0]! } : { t: 'draw', from: 'stock' };
      setState((s) => moveTable(s, 1, move) ?? s);
    }, 1100);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Section title="A little table" description="Draw, then let one go. Your neighbour copes alone.">
      <div className="-mx-4">
        <SandboxTable view={view} me={0} tableKey="gallery-table" otherName="Robin" onMove={(m) => setState((s) => moveTable(s, 0, m) ?? s)} onDeal={() => setState(dealTable(`gallery-${++deals.current}`, 0))} />
      </div>
    </Section>
  );
}

const TABS = [
  { value: 'hand', label: 'Hand' },
  { value: 'table', label: 'Table' },
  { value: 'cards', label: 'Cards' },
  { value: 'zones', label: 'Zones' },
  { value: 'phones', label: 'Duo' },
] as const;
type Tab = (typeof TABS)[number]['value'];

function firstTab(): Tab {
  const wanted = query.get('tab');
  return TABS.find((t) => t.value === wanted)?.value ?? 'hand';
}

export default function Gallery() {
  const [tab, setTab] = useState(firstTab);
  const [style, setStyle] = useState(START);
  const set = (patch: Partial<CardStyle>): void => setStyle((s) => ({ ...s, ...patch }));
  return (
    <CardStyleProvider value={style}>
      <div className="flex flex-col gap-6">
        <SegmentedControl label="View" size="sm" value={tab} onChange={setTab} options={[...TABS]} />
        {tab === 'phones' && (
          <div className="-mx-4">
            <Sandbox />
          </div>
        )}
        {tab === 'cards' && <Faces />}
        {tab === 'zones' && <Zones />}
        {tab === 'table' && <LocalTable />}
        {tab === 'table' && <MotionLab speed={style.speed} />}
        {tab === 'hand' && <HandLab drag={style.drag} />}
        {tab !== 'phones' && (
          <Section title="Comfort">
            <div className="flex flex-col gap-1">
              <SegmentedControl label="Speed" size="sm" value={String(style.speed)} onChange={(v) => set({ speed: v === 'off' ? 'off' : (Number(v) as 0.5 | 1 | 2) })} options={['0.5', '1', '2', 'off']} />
              <SegmentedControl label="Back" size="sm" value={style.back} onChange={(back) => set({ back })} options={CARD_BACKS.map((b) => ({ value: b.id, label: b.name }))} />
              <Switch label="Four-colour suits" value={style.fourColour} onChange={(fourColour) => set({ fourColour })} />
              <Switch label="Large index" value={style.largeIndex} onChange={(largeIndex) => set({ largeIndex })} />
              <Switch label="Left-handed" value={style.leftHanded} onChange={(leftHanded) => set({ leftHanded })} />
              <Switch label="Drag" value={style.drag} onChange={(drag) => set({ drag })} />
            </div>
          </Section>
        )}
      </div>
    </CardStyleProvider>
  );
}
