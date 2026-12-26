// Which inbox items lead somewhere from the Today tab (spec 4.13).
import type { InboxItem } from '@/core/services';

const MAX_ROWS = 8;

export function forYou(items: readonly InboxItem[], installed: ReadonlySet<string>): InboxItem[] {
  return items
    .filter((item) => item.feature.startsWith('word-') && item.feature !== 'word-pocket' && installed.has(item.feature))
    // Turns and gifts stay until their game clears them; news goes once it is read; vouch asks have their own tab.
    .filter((item) => item.kind === 'turn' || item.kind === 'gift' || (item.kind === 'info' && item.readAt === null))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
    .slice(0, MAX_ROWS);
}
