// The home-screen card: a gift waiting for me, a sketch we have open, or the front door.
import { useNav } from '@/core/nav';
import { boardLabel } from './data/model';
import { useBoards, useGifts, usePeople } from './data/store';
import { ribbonName } from './content/copy';
import { GAME_ID } from './logic/constants';
import { Parcel } from './ui/Parcel';

export default function Widget() {
  const nav = useNav();
  const { partnerName } = usePeople();
  const { waiting } = useGifts();
  const { open } = useBoards();
  const gift = waiting[0];
  const board = open[0];
  const [title, detail, path] = gift
    ? [`A sketch from ${partnerName} is waiting`, `Tied with ${ribbonName(gift.data.ribbon)}`, `/gift/${gift.id}`]
    : board
      ? ['Our sketch is still in the sand', boardLabel(board.data), `/board/${board.id}`]
      : ['Uncover a picture', 'Number clues, no guessing', '/'];
  return (
    <button type="button" data-testid="ss-widget" onClick={() => nav.open(GAME_ID, path)} className="flex min-h-11 w-full items-center gap-3 text-left">
      {gift ? <Parcel ribbon={gift.data.ribbon} size={44} /> : <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">🏖️</span>}
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block font-bold">{title}</span>
        <span className="block truncate text-sm text-ink-2">{detail}</span>
      </span>
    </button>
  );
}
