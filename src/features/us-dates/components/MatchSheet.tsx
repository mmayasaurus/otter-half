// "You both said yes": what matched while I was away, dealt in one by one (spec 4.3, 8).
import { useEffect, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Sheet } from '@/core/ui';
import { tagLine } from '../copy';
import { useDates } from '../context';
import { Announce, useLast } from './bits';
import { DateCardFace, EmojiTile } from './DateCardFace';

export function MatchSheet({ ids, onClose }: { ids: readonly string[]; onClose(): void }): ReactElement {
  const shown = useLast(ids.length > 0 ? ids : null);
  return (
    <Sheet open={ids.length > 0} onClose={onClose} title="You both said yes">
      {shown && <Matches ids={shown} onClose={onClose} />}
    </Sheet>
  );
}

function Matches({ ids, onClose }: { ids: readonly string[]; onClose(): void }): ReactElement {
  const { cardOf } = useDates();
  const nav = useNav();
  const still = useReducedMotion();
  const cards = ids.flatMap((id) => cardOf(id) ?? []);
  useEffect(() => {
    celebrate('hearts');
    sfx.play('match');
    haptics.success();
  }, []);
  const open = (path: string): void => {
    onClose();
    nav.go(path);
  };
  return (
    <div className="flex flex-col gap-4">
      <Announce>{cards.map((c) => `You both said yes to ${c.title}.`).join(' ')}</Announce>
      {cards.length === 1 ? (
        <div className="mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-card border border-line shadow-card"><DateCardFace card={cards[0]} /></div>
      ) : (
        <ul className="flex flex-col gap-2">
          {cards.map((card, i) => (
            <motion.li key={card.id} initial={still ? { opacity: 0 } : { opacity: 0, y: 24, rotate: i % 2 ? 3 : -3 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: still ? 0 : i * 0.08, duration: still ? 0.2 : 0.3 }}>
              <button type="button" onClick={() => open(`/idea/${card.id}`)} className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3 text-left shadow-card">
                <EmojiTile card={card} />
                <span className="min-w-0"><span className="block font-display text-lg leading-tight font-semibold">{card.title}</span><span className="text-sm text-ink-2">{tagLine(card)}</span></span>
              </button>
            </motion.li>
          ))}
        </ul>
      )}
      <Button block onClick={() => open('/pile')}>See the Yes pile</Button>
    </div>
  );
}
