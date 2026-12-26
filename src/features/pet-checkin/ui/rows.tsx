// One entry of mine as a list row: Home's "Today" and the calendar's day sheet.
import type { ReactNode } from 'react';
import { Badge, ListRow } from '@/core/ui';
import { clock } from './clock';
import { STATES } from '../content/states';
import { wordLabel } from '../content/words';
import type { EntryRow, ShareLevel } from '../types';
import { SeaBadge } from './SeaGlyph';
import { TagRow } from './SharedCard';

/** "Just me" wears no badge: private is the ordinary case, not a mark. */
export function ShareBadge({ share }: { share: ShareLevel }): ReactNode {
  if (share === 'me') return null;
  return <Badge tone="pearl">{share === 'sky' ? 'Sky' : 'Shared'}</Badge>;
}

export function EntryListRow({ entry, detail = false, onClick }: { entry: EntryRow; detail?: boolean; onClick(): void }): ReactNode {
  const state = STATES[entry.state].name;
  const word = wordLabel(entry.word, entry.wordCustom);
  const line = [clock(entry.at), word ? state : ''].filter(Boolean).join(' · ');
  return (
    <ListRow leading={<SeaBadge state={entry.state} size={40} />} title={detail ? <span className="wrap-anywhere">{word || state}</span> : word || state} chevron clamp={!detail} onClick={onClick}
      subtitle={detail && (entry.note || entry.tags.length) ? <>{line}{entry.note && <span className="mt-1 block wrap-anywhere text-ink">“{entry.note}”</span>}<TagRow tags={entry.tags} className="mt-1.5" /></> : line}
      trailing={<ShareBadge share={entry.share} />} />
  );
}
