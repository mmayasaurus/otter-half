import { useEffect, useMemo, useState } from 'react';
import { Gift } from 'lucide-react';
import { useNav } from '@/core/nav';
import { notify } from '@/core/services';
import { Avatar, Button, Card, Chip, EmptyState, Screen, Stack, cx, formatDay } from '@/core/ui';
import { COPY } from '../content/copy';
import { puzzleLabel, type PackPuzzle } from '../content/pack';
import { boardDoneKey, boardPuzzle, finishedGrid, giftSolvedKey } from '../data/model';
import { later, usePeople, type People } from '../data/store';
import { Thumb } from '../render/Thumb';
import { pawPicture } from '../render/palette';
import { Blank } from '../ui/Frame';
import { Knot } from '../ui/Parcel';
import { PictureSheet } from '../ui/PictureSheet';
import { openedGift, useGallery, type GalleryItem } from '../ui/gallery';
import { NoteCard, ReplyBox } from './GiftScreen';
import { seatColors } from './TogetherScreen';

type Filter = 'all' | 'together' | 'gifts' | 'mine' | 'theirs';

export function GalleryScreen() {
  const nav = useNav();
  const people = usePeople();
  const { items, theirs, loading } = useGallery();
  const [filter, setFilter] = useState<Filter>('all');
  const [picked, setPicked] = useState<PackPuzzle | null>(null);
  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: 'All' }, { id: 'together', label: 'Together' }, { id: 'gifts', label: 'Gifts' }, { id: 'mine', label: 'Mine' },
    ...(people.partner ? [{ id: 'theirs' as const, label: `${people.partner.name}'s` }] : []),
  ];
  const kind = { all: null, together: 'together', gifts: 'gift', mine: 'solo', theirs: null }[filter];
  const shown = items.filter((i) => !kind || i.kind === kind);
  if (loading && !items.length) return <Blank />;
  return (
    <Screen
      title="Gallery" subtitle={items.length ? `${items.length} uncovered` : undefined}
      headerExtra={(items.length > 0 || theirs.length > 0) && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-2 pt-1 scrollbar-none" role="group" aria-label="Show">
          {filters.map((f) => <Chip key={f.id} selected={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</Chip>)}
        </div>
      )}
    >
      {filter === 'theirs' ? (theirs.length ? (
        <div className="grid grid-cols-3 gap-4 pt-4">
          {theirs.map((p) => (
            <button key={p.id} type="button" onClick={() => setPicked(p)} aria-label={`${puzzleLabel(p)}, uncovered by ${people.partnerName}`} className="relative flex aspect-square items-center justify-center rounded-control bg-shell-soft bg-speckle shadow-card active:scale-95">
              <span className="px-1 text-center text-sm font-bold">{puzzleLabel(p)}</span>
              <span className="absolute -bottom-1 -right-1"><Avatar member={people.partner} size={26} decorative /></span>
            </button>
          ))}
        </div>
      ) : <EmptyState compact icon="🏖️" title="Nothing you haven't seen" body={`Pictures only ${people.partnerName} has uncovered wait here, still under the sand.`} />)
        : shown.length ? (
          <div className="grid grid-cols-3 gap-4 pt-4" data-testid="ss-gallery">
            {shown.map((item, i) => <Pinned key={item.key} item={item} tilt={[-2, 1.5, -1, 2, -1.5][i % 5]!} onClick={() => nav.go(`/gallery/${item.key}`)} />)}
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon="🖼️" title="Nothing uncovered yet" body={COPY.galleryEmpty} action={<Button onClick={() => nav.go('/pack')}>Open the Sketchbook</Button>} />
        ) : <EmptyState compact icon="🖼️" title="None of these yet" body={filter === 'gifts' ? 'Draw one for each other and they land here.' : filter === 'together' ? COPY.togetherEmpty : COPY.galleryEmpty} />}
      <PictureSheet puzzle={picked} onClose={() => setPicked(null)} />
    </Screen>
  );
}

const KIND_WORDS = { solo: 'uncovered by you', together: 'uncovered together', gift: 'a gift' } as const;

export function Pinned({ item, tilt, onClick, small }: { item: GalleryItem; tilt: number; onClick: () => void; small?: boolean }) {
  return (
    <button
      type="button" onClick={onClick} aria-label={`${item.title}, ${KIND_WORDS[item.kind]}`}
      className={cx('relative bg-surface shadow-card transition-transform ease-squish active:scale-95', small ? 'size-12 flex-none rounded-lg p-0.5' : 'rounded-control p-1.5 pb-2')}
      style={{ rotate: `${tilt}deg` }}
    >
      <Thumb picture={item.picture} className={cx('w-full', small ? 'rounded-md' : 'rounded-lg')} />
      {!small && <span className="mt-1 block truncate text-center text-xs font-bold">{item.title}</span>}
      {!small && item.kind !== 'solo' && (
        <span className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-pill bg-surface shadow-card">
          {item.kind === 'gift' ? <Gift size={15} className="text-accent" /> : <Knot size={20} />}
        </span>
      )}
    </button>
  );
}

const who = (item: GalleryItem, people: People): string => {
  if (item.kind === 'together') return 'Uncovered together';
  if (item.gift) return item.gift.data.from === people.me.id ? `Drawn by you, uncovered by ${people.partnerName}` : `Drawn by ${people.partnerName}, uncovered by you`;
  return 'Uncovered by you';
};

export function GalleryItemScreen({ itemKey }: { itemKey: string }) {
  const nav = useNav();
  const people = usePeople();
  const { items, loading } = useGallery();
  const [tinted, setTinted] = useState(false);
  const item = items.find((i) => i.key === itemKey);
  const boardId = item?.board?.id;
  const giftId = item?.gift?.id;
  useEffect(() => {
    if (boardId) later(notify.clear(boardDoneKey(boardId)));
    // Only the author's notification: theirs to clear once they have looked.
    if (giftId && item?.gift?.data.from === people.me.id) later(notify.clear(giftSolvedKey(giftId)));
  }, [boardId, giftId, item?.gift?.data.from, people.me.id]);
  const paws = useMemo(() => {
    const board = item?.board?.data;
    const puzzle = board && boardPuzzle(board);
    return puzzle ? pawPicture(item.picture, finishedGrid(board, puzzle.mask).owners, seatColors(people)) : null;
  }, [item, people]);
  if (!item) {
    if (loading) return <Blank />;
    return (
      <Screen title="Gallery">
        <EmptyState icon="🖼️" title="That picture isn't here" body="It may still be under the sand." action={<Button onClick={() => nav.go('/gallery', { replace: true })}>Open the gallery</Button>} />
      </Screen>
    );
  }
  const gift = item.gift && openedGift(item.gift);
  return (
    <Screen title={item.title} subtitle={`${who(item, people)} · ${formatDay(item.at)}`}>
      <Stack gap={4} align="center" className="pb-6 pt-5">
        <div className="relative w-full max-w-80 rounded-card bg-surface p-3 shadow-card" data-testid="ss-item">
          <Thumb picture={item.picture} className="w-full rounded-control" label={item.title} />
          {paws && (
            <Thumb
              picture={paws} label={tinted ? 'The same picture, in the colours of who traced what' : undefined}
              className={cx('absolute inset-3 !w-[calc(100%-1.5rem)] rounded-control transition-opacity duration-500 motion-reduce:transition-none', tinted ? 'opacity-100' : 'opacity-0')}
            />
          )}
        </div>
        {paws && (
          <>
            <Chip selected={tinted} onClick={() => setTinted((v) => !v)} icon="🐾">See our paw prints</Chip>
            {tinted && (
              <div className="flex justify-center gap-4 text-sm font-bold">
                {[people.me, people.partner].map((m) => m && (
                  <span key={m.id} className="flex items-center gap-1.5"><span className="size-4 rounded-pill" style={{ background: m.color }} />{m.name}</span>
                ))}
              </div>
            )}
          </>
        )}
        {gift && item.gift && (
          <Stack gap={3} className="w-full max-w-md">
            {gift.prompt && <p className="text-center text-sm text-ink-2">Prompt: {gift.prompt}</p>}
            {gift.note && <NoteCard name={item.gift.data.from === people.me.id ? people.me.name : people.partnerName} note={gift.note} still />}
            {item.gift.data.to === people.me.id ? <ReplyBox gift={item.gift} title={item.title} />
              : item.gift.data.reply && <Card variant="outline" data-testid="ss-reply">{people.partnerName} said: “{item.gift.data.reply}”</Card>}
          </Stack>
        )}
        {item.puzzle && (
          <>
            <p className="text-sm text-ink-2">{puzzleLabel(item.puzzle)} · {item.puzzle.size}×{item.puzzle.size}</p>
            <Button variant="secondary" onClick={() => nav.go(`/play/${item.puzzle!.id}`)}>Sketch it again</Button>
          </>
        )}
      </Stack>
    </Screen>
  );
}
