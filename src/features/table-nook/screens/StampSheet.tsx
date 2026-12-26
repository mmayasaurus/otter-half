import { useNav } from '@/core/nav';
import { Button, Sheet } from '@/core/ui';
import { stampArt } from '../content/stamps';
import { useHub } from '../data/useHub';
import { lobbyLink } from '../links';
import { tiltOf } from '../logic/passport';
import { outcomeLine } from '../logic/records';
import { StampArt, StampSlot } from '../parts/StampArt';
import { stampDate } from './Passport';

export function StampSheet({ game, onClose }: { game: string; onClose(): void }) {
  const hub = useHub();
  const nav = useNav();
  const title = hub.titleOf(game);
  const art = stampArt(game, title);
  const stamp = hub.stamps[game];
  return (
    <Sheet open onClose={onClose} title={title} footer={<Button block onClick={() => nav.open(game, lobbyLink())}>Play {title}</Button>}>
      <div className="flex flex-col items-center gap-2 pb-2 text-center" data-testid="stamp-sheet">
        <div className="size-52 max-w-full" style={{ rotate: stamp ? `${tiltOf(game)}deg` : undefined }}>
          {stamp ? <StampArt art={art} className="size-full" /> : <StampSlot art={art} icon={hub.iconOf(game)} className="size-full" />}
        </div>
        {stamp ? (
          <>
            <p className="font-display text-2xl leading-tight font-semibold">{art.port}</p>
            {art.caption && <p className="text-ink-2 italic">{art.caption}</p>}
            <p className="mt-2">First finished together on {stampDate(stamp.stampedAt)}. {outcomeLine(stamp.first, hub.names)}.</p>
            {stamp.playedSince > 0 && <p className="font-bold">Played {stamp.playedSince === 1 ? 'once' : `${stamp.playedSince} times`} since</p>}
          </>
        ) : (
          <p className="text-balance text-ink-2">Finish one game of {title} together and this page gets its stamp.</p>
        )}
      </div>
    </Sheet>
  );
}
