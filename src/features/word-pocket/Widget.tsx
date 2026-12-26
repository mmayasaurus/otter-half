// Home: today's stone, and a word about words that wait for my verdict (spec 3.6). Reads only.
import { useNav } from '@/core/nav';
import { Card } from '@/core/ui';
import { useVouchCount } from '@/kits/word-play-kit';
import { SOLO, STONE_QUESTIONS, copy } from './content';
import { MODULE } from './logic/pocket';
import { wordPath } from './logic/route';
import { usePocketData } from './store';

export default function Widget() {
  const nav = useNav();
  const { stone, partner } = usePocketData();
  const waiting = useVouchCount();
  if (!stone && waiting === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {stone && (
        <Card padded="sm" className="w-full text-left" onClick={() => nav.open(MODULE, wordPath(stone.word))}>
          <span className="block text-sm text-ink-2">{copy.stone}</span>
          <span className="block font-display text-2xl leading-tight font-semibold wrap-anywhere text-ink">{stone.word}</span>
          <span className="mt-0.5 line-clamp-2 wrap-anywhere text-ink-2">{stone.current ? `“${stone.current.text}”` : partner ? STONE_QUESTIONS[0] : SOLO.stone}</span>
        </Card>
      )}
      {waiting > 0 && (
        <Card padded="sm" tone="play" className="w-full text-left" onClick={() => nav.open(MODULE, '/vouches')}>
          <span className="font-bold text-ink">{copy.widgetVerdicts(waiting)}</span>
        </Card>
      )}
    </div>
  );
}
