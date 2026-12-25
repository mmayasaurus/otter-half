// Tide Chart — Together Days and gentle rituals. Public face of the kit, re-exported as `@/core/days`.
// First cut: the complete API surface with safe defaults, so dependents compile. Bodies are being filled in.
import type { ReactElement } from 'react';
import type {
  AshoreView, DayKey, DayRecord, GentleTally, MemberId, Pace, PaceCounts, PawHoldView, RhythmEvent, RhythmPorts,
  StampKind, TideChartView, TideGoalView, TuckedInView,
} from './types';

export type {
  AshoreView, ChartDay, DayKey, DayMark, DayRecord, DeepLink, GentleTally, IconSpec, MemberId, Pace, PaceCounts,
  PawHoldView, PawPadState, RewardReceipt, RhythmEvent, RhythmPorts, StampKind, TideChartView, TideGoalView,
  TuckReason, TuckedInView,
} from './types';

const pad = (n: number): string => String(n).padStart(2, '0');
const fmt = (d: Date): DayKey => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (day: DayKey): Date => new Date(`${day}T00:00:00Z`);

export function dayKeyAt(ms: number, timeZone: string): DayKey {
  void timeZone;
  return fmt(new Date(ms - 4 * 3_600_000));
}
export function localDay(memberId?: MemberId, atMs?: number): DayKey {
  void memberId;
  return dayKeyAt(atMs ?? Date.now(), 'UTC');
}
export function useLocalDay(): DayKey {
  return localDay();
}
export function addDays(day: DayKey, n: number): DayKey {
  return fmt(new Date(parse(day).getTime() + n * 86_400_000));
}
export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((parse(a).getTime() - parse(b).getTime()) / 86_400_000);
}
export function weekdayOf(day: DayKey): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  return ((parse(day).getUTCDay() + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}
export function isoWeekOf(day: DayKey): string {
  const thursday = parse(addDays(day, 3 - weekdayOf(day)));
  const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.floor((thursday.getTime() - jan1) / (7 * 86_400_000)) + 1;
  return `${thursday.getUTCFullYear()}-W${pad(week)}`;
}
export function daysOfIsoWeek(week: string): DayKey[] {
  const [y, w] = week.split('-W').map(Number);
  const jan4 = fmt(new Date(Date.UTC(y, 0, 4)));
  const monday = addDays(jan4, -weekdayOf(jan4) + (w - 1) * 7);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));
}

export async function stampDay(kind: StampKind, moduleId: string, opts?: { together?: boolean }): Promise<void> {
  void kind;
  void moduleId;
  void opts;
}
export function useTideChart(): TideChartView {
  const today = localDay();
  return {
    days: [6, 5, 4, 3, 2, 1, 0].map((i) => ({ day: addDays(today, -i), mark: 'none', isToday: i === 0, before: false })),
    togetherDays: 0,
    nextMilestone: 10,
    loading: true,
  };
}
export function useDayRecords(from: DayKey, to: DayKey): DayRecord[] {
  void from;
  void to;
  return [];
}
export async function fetchDayRecords(from: DayKey, to: DayKey): Promise<DayRecord[]> {
  void from;
  void to;
  return [];
}
export function useTogetherDays(): number {
  return 0;
}
export function myDaysSinceLastStamp(): number | null {
  return null;
}

export function usePawHold(): PawHoldView {
  return {
    mine: false, theirs: false, complete: false, live: false, press: async () => {}, state: 'open', canPress: true,
    metToday: false, partnerHolding: false, pending: false, holds: 0,
  };
}

export function useTideGoal(week?: string): TideGoalView {
  const w = week ?? isoWeekOf(localDay());
  const days = daysOfIsoWeek(w);
  return { week: w, points: 0, tiers: [4, 9, 16], reached: 0, open: false, next: 4, range: { from: days[0], to: days[6] } };
}
export function useAshore(memberId?: MemberId): AshoreView {
  void memberId;
  return { ashore: false, set: async () => {} };
}
export function isAshore(memberId: MemberId): boolean {
  void memberId;
  return false;
}
export function sharedLoopsPaused(): boolean {
  return false;
}
export function shouldHoldAppNotice(kind: string): boolean {
  void kind;
  return false;
}
export function usePace(): [Pace, (p: Pace) => void] {
  return ['regular', () => {}];
}
export function paceCounts(p: Pace): PaceCounts {
  if (p === 'light') return { todayItems: 3, suggestedGoals: 2 };
  if (p === 'lots') return { todayItems: 5, suggestedGoals: 5 };
  return { todayItems: 4, suggestedGoals: 3 };
}
export function useTuckedIn(): TuckedInView {
  return { tuckedIn: false, tuckIn: async () => {}, partnerTuckedIn: false, bothTuckedIn: false };
}

export function useTally(scope: string, who?: 'me' | 'raft'): GentleTally {
  void scope;
  void who;
  return { total: 0, daysTakenPart: 0, last7: ['none', 'none', 'none', 'none', 'none', 'none', 'none'], bump: async () => {} };
}
export async function bumpTally(scope: string, who?: 'me' | 'raft', n?: number): Promise<void> {
  void scope;
  void who;
  void n;
}

export function onRhythm<T extends RhythmEvent['type']>(
  type: T,
  cb: (e: Extract<RhythmEvent, { type: T }>) => void,
): () => void {
  void type;
  void cb;
  return () => {};
}
export function configureRhythm(ports: RhythmPorts): void {
  void ports;
}

export function TideChart(props: { compact?: boolean }): ReactElement | null {
  void props;
  return null;
}
export function TogetherDays(props: { size?: 'sm' | 'lg' }): ReactElement | null {
  void props;
  return null;
}
export function PawHoldPad(props: { size?: number }): ReactElement | null {
  void props;
  return null;
}
export function TideGoalCard(): ReactElement | null {
  return null;
}
export function AshoreBadge(props: { memberId: MemberId }): ReactElement | null {
  void props;
  return null;
}
export function AshoreSheet(props: { open: boolean; onClose(): void }): ReactElement | null {
  void props;
  return null;
}
export function PacePicker(props: { onDone?(): void }): ReactElement | null {
  void props;
  return null;
}
export function TuckInButton(props: { variant?: 'chip' | 'row' }): ReactElement | null {
  void props;
  return null;
}
export function RhythmHost(): ReactElement | null {
  return null;
}
