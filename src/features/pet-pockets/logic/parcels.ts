// Paper parcels and the tray (spec 4.4, 4.5). Pure: time and day keys come in as arguments.
import type { Gift } from '@/kits/pet-goods-kit';
import { PAPER_PER_DAY, POCKET_SHOWN } from '../limits';
import type { ArrivalTrigger, ItemId, LocalDay, MemberId, OpenedDoc, PaperKind, ParcelDoc, Row, Slip } from '../types';

export type ParcelState = 'sent' | 'opened' | 'in-pocket' | 'wrapped';
type Timed = Pick<ParcelDoc, 'deliver' | 'sentAt'>;

const timedAt = (deliver: ParcelDoc['deliver']): number | null => (typeof deliver === 'object' && deliver !== null ? deliver.at : null);

export function arrivalOf(parcel: Timed, opened: OpenedDoc | undefined, nowMs: number): number | null {
  if (opened?.arrivedAt !== undefined) return opened.arrivedAt;
  if (parcel.deliver === 'now') return parcel.sentAt;
  const at = timedAt(parcel.deliver);
  return at !== null && at <= nowMs ? at : null;
}

/** 'sent' is the only thing the sender's phone can ever work out. */
export function parcelState(parcel: ParcelDoc, opened: OpenedDoc | undefined, viewerId: MemberId, nowMs: number): ParcelState {
  if (viewerId === parcel.from) return 'sent';
  if (opened?.openedAt !== undefined) return 'opened';
  return arrivalOf(parcel, opened, nowMs) !== null ? 'in-pocket' : 'wrapped';
}

export const triggerOf = (parcel: Timed, opened: OpenedDoc | undefined): ArrivalTrigger => opened?.trigger ?? (parcel.deliver === 'now' ? 'now' : 'time');

export interface TrayEntry { key: string; kind: 'gift' | 'paper'; id: string; wrap: ItemId; rainy: boolean; arrived: number }

/** What is in my pocket: rainy-day arrivals first, then by arrival. Three at most, and nothing says there are more. */
export function buildTray(
  gifts: readonly Gift[], parcels: readonly Row<ParcelDoc>[], openedById: ReadonlyMap<string, OpenedDoc>, meId: MemberId, nowMs: number,
): TrayEntry[] {
  const entries: TrayEntry[] = gifts.map((g) => ({
    key: `g.${g.id}`, kind: 'gift', id: g.id, wrap: g.wrap, rainy: g.deliver === 'rainy-day', arrived: timedAt(g.deliver) ?? g.sentAt,
  }));
  for (const { id, data } of parcels) {
    const opened = openedById.get(id);
    if (data.to !== meId || data.giftId || parcelState(data, opened, meId, nowMs) !== 'in-pocket') continue;
    entries.push({ key: `p.${id}`, kind: 'paper', id, wrap: data.wrap, rainy: opened?.trigger === 'rainy', arrived: arrivalOf(data, opened, nowMs) ?? data.sentAt });
  }
  return entries
    .sort((a, b) => Number(b.rainy) - Number(a.rainy) || a.arrived - b.arrived || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, POCKET_SHOWN);
}

/** Counts only my own documents, so it holds offline and says nothing about the partner. */
export function paperLeftToday(parcels: readonly Row<ParcelDoc>[], meId: MemberId, today: LocalDay, dayKey: (ts: number) => LocalDay): number {
  const sent = parcels.filter((p) => p.data.from === meId && dayKey(p.data.sentAt) === today).length;
  return Math.max(0, PAPER_PER_DAY - sent);
}

export type OpenKey = { kind: 'gift' | 'paper'; id: string };
export function parseOpenKey(key: string): OpenKey | null {
  const m = /^([gp])\.([A-Za-z0-9._-]+)$/.exec(key);
  return m ? { kind: m[1] === 'g' ? 'gift' : 'paper', id: m[2] as string } : null;
}

export const keptId = (parcelId: string, index: number): string => `${parcelId}.${index}`;
export const slipText = (s: Slip): string => (s.k === 'pointer' ? s.label : s.text);
/** What a thank-you calls the parcel. */
export const paperNoun = (slips: readonly Slip[]): PaperKind => (slips[0]?.k === 'coupon' ? 'coupon' : 'note');
