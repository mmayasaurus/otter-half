// The monthly Raft Day card: `full` on its own screen, `home` as a tile.
import { useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { celebrate } from '@/core/fx';
import { go } from '@/core/nav';
import { LABEL } from '@/core/copy';
import { Button, Card, ListRow } from '@/core/ui';
import { RECAP_CONFIG } from '../config';
import { useRaftDay } from '../hooks';
import { openKey } from '../store';
import { text } from '../strings';
import { useFirstOpenReceipt } from './FirstSeasonBody';
import { PennantScene } from './Scenes';
import { ReactionRow, useParts } from './parts';

const ICON: Readonly<Record<string, string>> = { together: '🦦', game: '🎲', 'kept-question': '💬' };

export function RaftDayCard({ month, variant = 'full' }: { month?: string; variant?: 'home' | 'full' }) {
  const { card } = useRaftDay(month);
  if (!card) return null;
  if (variant === 'full') return <FullCard month={card.month} />;
  const first = card.rows[0];
  return (
    <Card padded={false} tone="together" onClick={() => go(`/report/raft-day/${card.month}`)} className="text-left">
      <span className="flex items-center gap-3 p-4">
        <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true" className="shrink-0">
          <path d="M10 4v45" className="stroke-ink-2" strokeWidth="4" strokeLinecap="round" />
          <path d="M12 7h36l-9 13 9 13H12Z" className="fill-together" />
          <text x="25" y="26" textAnchor="middle" fontSize={card.n > 99 ? 12 : 17} className="fill-together-ink font-display font-semibold">{card.n}</text>
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-tight font-semibold text-ink">{card.title}</span>
          <span className="block text-ink-2">{first ? `${first.label}: ${first.text}` : text('raftday.home.fallback')}</span>
        </span>
        <span className="flex shrink-0 items-center font-bold text-tone">
          {LABEL.open}
          <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" />
        </span>
      </span>
    </Card>
  );
}

function FullCard({ month }: { month: string }) {
  const { card, reactions, react, opened, markOpened } = useRaftDay(month);
  const { RewardChips } = useParts();
  const receipt = useFirstOpenReceipt(openKey.raftDay(month), RECAP_CONFIG.raftDay.rewardKey, card !== null);
  useEffect(() => {
    if (!opened) markOpened();
  }, [opened, markOpened]);
  useEffect(() => {
    if (receipt) celebrate('pearls', { count: 24, sound: 'pearl' });
  }, [receipt]);
  if (!card) return null;
  return (
    <div className="flex flex-col gap-5" data-tone="together">
      <article className="oh-card overflow-hidden" data-variant="raised" data-pad="none">
        <PennantScene n={card.n} />
        <h2 className="px-5 pt-5 pb-2 text-center font-display text-3xl font-semibold text-balance text-ink">{card.title}</h2>
        {receipt && <div className="flex justify-center pb-2"><RewardChips receipt={receipt} anchor="inline" /></div>}
        {card.rows.map((row) => (
          <ListRow
            key={row.key}
            leading={ICON[row.key] ?? '🌊'}
            title={row.text}
            subtitle={row.label}
            clamp={false}
            onClick={row.link ? () => go(row.link!) : undefined}
          />
        ))}
        <div className="m-4 rounded-card border-2 border-dashed border-shell bg-shell-soft px-5 py-4 text-center">
          <h3 className="text-sm font-bold text-shell">{text('raftday.question.heading')}</h3>
          <p className="mt-1 font-display text-xl leading-snug text-pretty text-ink">{card.question.text}</p>
        </div>
      </article>
      <ReactionRow reactions={reactions} onReact={react} />
      <Button block variant="ghost" size="lg" icon="📖" onClick={() => go('/logbook')}>{text('report.kept')}</Button>
    </div>
  );
}
