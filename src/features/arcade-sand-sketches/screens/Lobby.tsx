import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { CloudOff } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Badge, Button, Card, ListRow, Section } from '@/core/ui';
import { ArcadeLobby, type ModeCard } from '@/kits/arcade-kit';
import { COPY, HOW_TO, describeComfort } from '../content/copy';
import { puzzleLabel } from '../content/pack';
import { boardLabel } from '../data/model';
import { nextPuzzle, useBoards, useDraft, useGifts, usePeople, useSolves, type GiftRow } from '../data/store';
import { GAME_ID, VARIANT_ID } from '../logic/constants';
import { Parcel } from '../ui/Parcel';
import { useGallery, type GalleryItem } from '../ui/gallery';
import { Thumb } from '../render/Thumb';
import { askTakeBack } from './GiftScreen';
import { Pinned } from './GalleryScreen';
import { BoardListRow } from './TogetherScreen';

export function Lobby() {
  const nav = useNav();
  const people = usePeople();
  const { partner, partnerName } = people;
  const { online } = useConnection();
  const solves = useSolves();
  const boards = useBoards();
  const gifts = useGifts();
  const { draft } = useDraft();
  const { items } = useGallery();

  const next = nextPuzzle(solves.has);
  const waiting = gifts.waiting[0];
  const board = boards.open[0];
  const main = waiting ? { label: `Unwrap ${partnerName}'s sketch`, path: `/gift/${waiting.id}` }
    : board ? { label: 'Back to our sketch', path: `/board/${board.id}` }
      : next ? { label: `Next sketch · ${puzzleLabel(next)}`, path: `/play/${next.id}` }
        : { label: 'A fresh tide pattern', path: '/pattern' };

  const go = nav.go;
  const modes = useMemo<ModeCard[]>(() => [
    { id: 'pack', title: 'The Sketchbook', blurb: `120 pictures in the sand · ${solves.count} uncovered`, model: 'solo', onSelect: () => go('/pack') },
    { id: 'together', title: 'Sketch Together', blurb: 'One grid, two paws', model: 'async-coop', onSelect: () => go('/together') },
    {
      id: 'gift', title: partner ? `Draw One for ${partner.name}` : 'Draw One for Me', blurb: 'Paint a picture, we check it\'s fair, they uncover it',
      // The editor works alone; only the wrapping waits for two.
      model: 'async-coop', needsPartner: false, onSelect: () => go('/draw'),
    },
    { id: VARIANT_ID, title: 'Tide Pattern', blurb: 'A fresh 10×10 against the clock', model: 'async-duel', variantId: VARIANT_ID, needsPartner: false, onSelect: () => go('/pattern') },
    { id: 'split', title: 'Half the Clues', blurb: 'You hold the rows, they hold the columns', model: 'live-coop', badge: 'Best together', onSelect: () => go('/together?split=1') },
  ], [go, partner, solves.count]);

  const shore: ReactNode[] = [
    ...gifts.waiting.map((g) => (
      <ListRow
        key={g.id} leading={<Parcel ribbon={g.data.ribbon} size={40} />} title={COPY.giftCard(partnerName, g.data.ribbon)} clamp={false}
        subtitle={`10×10, ${g.data.grade}`} chevron onClick={() => go(`/gift/${g.id}`)} data-testid="ss-shore-gift"
      />
    )),
    ...boards.open.map((b) => <BoardListRow key={b.id} row={b} people={people} />),
    ...gifts.sent.map((g) => <SentRow key={g.id} gift={g} partnerName={partnerName} onOpen={() => go(`/gift/${g.id}`)} />),
    ...(draft && draft.updatedAt ? [
      <ListRow key="draft" leading="🎨" title={partner ? `Your drawing for ${partnerName}, unfinished` : 'Your drawing, unfinished'} subtitle="Only you can see it" chevron clamp={false} onClick={() => go('/draw')} />,
    ] : []),
  ];

  return (
    <ArcadeLobby
      gameId={GAME_ID} modes={modes} howTo={[...HOW_TO]} describeComfort={describeComfort}
      hero={(
        <div className="flex flex-col gap-3">
          {!online && <Badge className="self-center" tone="neutral" icon={<CloudOff size={14} />}>Offline. Your sketches will sync.</Badge>}
          <ShoreStrip items={items.slice(0, 3)} />
          <Button block size="lg" onClick={() => go(main.path)} data-testid="ss-main" title={board && !waiting ? boardLabel(board.data) : undefined}>{main.label}</Button>
        </div>
      )}
      extras={(shore.length > 0 || items.length > 0) && (
        <>
          {shore.length > 0 && <Section title="On the shore"><Card padded={false} data-testid="ss-shore">{shore}</Card></Section>}
          {items.length > 0 && (
            <Section title="Lately uncovered" action={<Button size="sm" variant="ghost" onClick={() => go('/gallery')}>Gallery</Button>}>
              <div className="flex gap-2 py-1">
                {items.slice(0, 6).map((item, i) => <Pinned key={item.key} small item={item} tilt={i % 2 ? 2 : -2} onClick={() => go(`/gallery/${item.key}`)} />)}
              </div>
            </Section>
          )}
        </>
      )}
    />
  );
}

function SentRow({ gift, partnerName, onOpen }: { gift: GiftRow; partnerName: string; onOpen: () => void }) {
  return (
    <div className="flex items-center gap-1 border-b border-line py-2 pl-2 pr-1 last:border-0">
      <button type="button" onClick={onOpen} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control px-1 text-left font-bold active:bg-surface-2">
        <Parcel ribbon={gift.data.ribbon} size={36} />Your sketch for {partnerName} is still wrapped
      </button>
      <Button size="sm" variant="ghost" onClick={() => void askTakeBack(gift, partnerName)}>Take back</Button>
    </div>
  );
}

/** The last three pictures, half buried where the water stops. */
function ShoreStrip({ items }: { items: GalleryItem[] }) {
  return (
    <div className="relative h-24 overflow-hidden rounded-card" aria-hidden="true">
      <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <rect width="360" height="96" fill="#F0DDB2" />
        {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 67) % 360} cy={8 + ((i * 41) % 60)} r={0.9 + (i % 3) * 0.4} fill="#D2B67C" />)}
        {items.length === 0 && (
          <g fill="none" stroke="#B48A50" strokeWidth="5" strokeLinecap="round">
            <path d="M118 26 q22 -16 44 0 t44 0 t44 0" /><path d="M142 46 q19 -12 38 0 t38 0" />
          </g>
        )}
      </svg>
      <div className="absolute inset-x-0 top-3 flex justify-center gap-6">
        {items.map((item, i) => <span key={item.key} className="block" style={{ rotate: `${[-7, 4, -3][i]}deg`, translate: `0 ${[4, 0, 7][i]}px` }}><Thumb picture={item.picture} className="w-16 rounded-lg shadow-card" /></span>)}
      </div>
      <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <path d="M0 72 q15 -12 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V96 H0Z" fill="#FFFDF5" opacity="0.85" />
        <path d="M0 78 q15 -12 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V96 H0Z" fill="#46A9B8" />
      </svg>
    </div>
  );
}
