// Tide Question — the line in Home's "Today" row (docs/specs/meta/meta-home.md 3.2). It is part of the manifest, which
// every phone loads at start, so it reads one document and imports nothing of the feature but its constants.
import { link } from '@/core/nav';
import type { TodayItem } from '@/core/registry';
import { useDoc, useMe, usePartner } from '@/core/sdk';
import { useMySetting, useToday } from '@/core/services';
import { DAYS, FEATURE, SET_INVITE } from './model';
import type { MemberId, TideDay } from './model';

/** 'done' once both answers are in, 'saved-for-partner' while only mine is. The earliest answer pins the question. */
export function todayState(d: Partial<TideDay> | undefined, me: MemberId, partner: MemberId | null): TodayItem['state'] {
  if (d?.pairedAt) return 'done';
  const mine = d?.answered?.[me];
  const theirs = partner ? d?.answered?.[partner] : null;
  if (!mine?.p) return 'open';
  if (!theirs?.p) return 'saved-for-partner';
  if (mine.p === theirs.p) return 'done';
  const pinned = mine.at < theirs.at || (mine.at === theirs.at && me < (partner ?? ''));
  return pinned ? 'saved-for-partner' : 'open';
}

export function useTodayItem(): TodayItem | null {
  const me = useMe();
  const partner = usePartner();
  const { data } = useDoc<Partial<TideDay>>(DAYS, useToday());
  const [invite] = useMySetting<boolean>(SET_INVITE, true);
  const state = todayState(data ?? undefined, me.id, partner?.id ?? null);
  // With the invitation off nothing asks for an answer; an answer that is in still counts.
  if (!invite && state === 'open') return null;
  return { id: `${FEATURE}.today`, label: 'Tide Question', icon: '🐚', order: 20, link: link(FEATURE), state };
}
