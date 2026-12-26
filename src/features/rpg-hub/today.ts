// The Adventure's line for today and its notice filter. The registry loads this file at every app start, so it imports
// nothing from the rpg kits (a test checks it): it only asks whether two documents exist and reads the hub's own hint.
import { useEffect } from 'react';
import { link } from '@/core/nav';
import { useInbox } from '@/core/notify';
import type { TodayItem } from '@/core/registry';
import { useDoc, useMe } from '@/core/sdk';
import { day, useMySetting, useToday } from '@/core/services';

type DayKey = string;
/** rpg-hub.today/{memberId}, private to its member; Home rewrites it when a field changes. */
export interface TodayHint { v: 1; day: DayKey; steps: number; cap: number; played: boolean; forTwo: string | null }

export const TODAY_LABELS = {
  hero: 'Make a Tender for the Adventure',
  turn: 'Your half of a plan is ready',
  done: 'Lines tended today',
  forTwo: 'Saved for two: {title}',
  step: '1 Step ready',
  steps: '{n} Steps ready',
  walk: 'A line wants walking',
} as const;

const STEPS_A_DAY = 3;
export function todayFrom(i: {
  hasCampaign: boolean; hasMyHero: boolean; turnLink: string | null; hint: TodayHint | null; today: DayKey;
  dayDiff(a: DayKey, b: DayKey): number; hubLink: string;
}): TodayItem | null {
  if (!i.hasCampaign) return null;
  const item = (label: string, state: TodayItem['state'] = 'open', to = i.hubLink): TodayItem =>
    ({ id: 'rpg-hub.today', icon: '🪢', order: 400, label, state, link: to });
  if (!i.hasMyHero) return item(TODAY_LABELS.hero);
  if (i.turnLink) return item(TODAY_LABELS.turn, 'open', i.turnLink);
  const { hint } = i;
  if (!hint) return item(TODAY_LABELS.walk);
  if (hint.day === i.today && hint.played) return item(TODAY_LABELS.done, 'done');
  if (hint.forTwo) return item(TODAY_LABELS.forTwo.replace('{title}', () => hint.forTwo!), 'saved-for-partner');
  const steps = Math.min(hint.cap, hint.steps + STEPS_A_DAY * Math.max(0, i.dayDiff(hint.day, i.today)));
  if (steps >= 1) return item(steps === 1 ? TODAY_LABELS.step : TODAY_LABELS.steps.replace('{n}', String(steps)));
  return null;
}

/** Platform setting `rpg-hub.notices`: private to its member, on all of their devices. */
export interface NoticePrefs { turn: boolean; gifts: boolean; news: boolean }
export const NOTICE_DEFAULTS: NoticePrefs = { turn: true, gifts: true, news: true };
export const useNoticePrefs = (): [NoticePrefs, (next: NoticePrefs) => Promise<void>] =>
  useMySetting<NoticePrefs>('rpg-hub.notices', NOTICE_DEFAULTS);

type NoticeClass = 'turn' | 'partner' | 'app';
interface SomeNotice { id: string; moduleId: string; cls: NoticeClass; readAt?: number; resolvedAt?: number }
const GROUP: Record<NoticeClass, keyof NoticePrefs> = { turn: 'turn', partner: 'gifts', app: 'news' };
const ours = (n: Pick<SomeNotice, 'moduleId'>): boolean => n.moduleId.startsWith('rpg-');
/** The unread notices of the Adventure whose group is switched off here. */
export const toMute = (items: readonly SomeNotice[], prefs: NoticePrefs): string[] =>
  items.filter((n) => n.readAt === undefined && ours(n) && !prefs[GROUP[n.cls]]).map((n) => n.id);
/** The newest turn that is still mine to take, read or not. Once it is taken the kit marks it resolved. */
export const openTurn = <T extends SomeNotice>(items: readonly T[]): T | undefined =>
  items.find((n) => n.cls === 'turn' && ours(n) && n.resolvedAt === undefined);

/** Marks what I switched off as read, on this phone only. Neither the sender nor the sending phone learns of it. */
export function useNoticeFilter(): void {
  const { items, markRead } = useInbox();
  const [prefs] = useNoticePrefs();
  const muted = toMute(items, prefs).join('\n');
  useEffect(() => {
    for (const id of muted ? muted.split('\n') : []) markRead(id);
    // markRead may be a new function every render; the list of ids says when there is something to do
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted]);
}

export function useTodayItem(): TodayItem | null {
  const me = useMe()?.id ?? '';
  const today = useToday();
  const campaign = useDoc('rpg-save.campaign', 'main');
  const hero = useDoc('rpg-save.heroes', me);
  const hint = useDoc<TodayHint>('rpg-hub.today', me);
  const { items } = useInbox();
  useNoticeFilter();
  if (!me || campaign.loading || hero.loading || hint.loading) return null;
  return todayFrom({
    hasCampaign: campaign.data != null, hasMyHero: hero.data != null, turnLink: openTurn(items)?.link ?? null, hint: hint.data ?? null, today,
    dayDiff: (a, b) => day.diff(a, b), hubLink: link('rpg-hub'),
  });
}
