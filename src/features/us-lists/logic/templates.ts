// Templates (spec 4.12): an immutable snapshot of a list in a single document, and turning one back into adds.
import type { Who } from '@/kits/us-common-kit';
import { TEMPLATE_MAX_ITEMS } from '../constants';
import type { ListDoc, MemberId, TemplateDoc, TemplateItem, TripTag } from '../types';
import type { AddInput } from './add';
import type { ItemRow } from './itemState';
import { sortRows } from './itemState';
import { scaleFresh, scaleFromTrip } from './packing';

/**
 * Snapshot every visible row (ticked or not, at most 150) in display order. A to-do that is finished is not part of
 * the list any more, so it stays out. `dated` keeps days and times: for a copy to use now, not for a template.
 */
export function snapshotTemplate(
  list: Pick<ListDoc, 'title' | 'emoji' | 'kind' | 'trip'>,
  rows: readonly ItemRow[],
  source: 'saved' | 'trip',
  now: number,
  { title = list.title, dated = false }: { title?: string; dated?: boolean } = {},
): TemplateDoc {
  const items: TemplateItem[] = sortRows(rows.filter((r) => r.view.visible && !(list.kind === 'todo' && r.data.done)))
    .slice(0, TEMPLATE_MAX_ITEMS)
    .map((r) => {
      const it: TemplateItem = { title: r.data.title };
      if (r.data.section) it.section = r.data.section;
      if (r.view.qty != null) it.qty = r.view.qty;
      if (r.view.unit) it.unit = r.view.unit;
      if (r.view.more) it.more = r.view.more;
      if (typeof r.data.note === 'string' && r.data.note) it.note = r.data.note;
      if (r.data.col) it.col = r.data.col;
      if (r.data.perNight) it.perNight = true;
      if (r.data.who) it.who = r.data.who;
      if (r.data.repeat) it.repeat = r.data.repeat;
      if (dated && r.data.due) it.due = r.data.due;
      if (dated && r.data.time) it.time = r.data.time;
      return it;
    });
  const doc: TemplateDoc = { title, emoji: list.emoji, kind: list.kind, source, items, at: now };
  if (list.kind === 'packing' && list.trip) {
    doc.tags = [...list.trip.tags];
    doc.nights = list.trip.nights;
  }
  return doc;
}

/** Starter data uses the placeholders '@me' and '@them' for panes; snapshots hold real member ids. */
export function resolveWho(col: Who | undefined, me: MemberId, partner: MemberId | null): Who | null | undefined {
  if (col === undefined) return undefined;
  if (col === '@me') return me;
  if (col === '@them') return partner;
  if (col === 'both') return 'both';
  if (col === me || col === partner) return col;
  return partner ? col : me; // an id from an older Raft member set: keep it readable rather than lose the row
}

export interface InstantiateOpts {
  me: MemberId;
  partner: MemberId | null;
  /** packing: the new trip length; countables are rescaled from the template's nights (or computed fresh) */
  nights?: number;
  countableRate?(title: string): 1 | 0.5 | undefined;
}

/** Template items → add inputs, in template order, all unticked, quantities as stored (countables rescaled). */
export function instantiate(template: Pick<TemplateDoc, 'items' | 'nights' | 'kind'>, opts: InstantiateOpts): AddInput[] {
  const out: AddInput[] = [];
  for (const it of template.items ?? []) {
    if (!it || typeof it.title !== 'string' || !it.title.trim()) continue;
    const input: AddInput = { title: it.title };
    if (it.section) input.section = it.section;
    if (it.unit) input.unit = it.unit;
    if (it.more) input.more = it.more;
    if (it.note) input.note = it.note;
    if (it.repeat) input.repeat = it.repeat;
    if (it.due) input.day = it.due;
    if (it.time) input.time = it.time;
    const who = resolveWho(it.who, opts.me, opts.partner);
    if (who) input.who = who;
    if (template.kind === 'packing') {
      const col = resolveWho(it.col ?? '@me', opts.me, opts.partner);
      if (col === null) continue; // a "Yours" row with nobody to pack it yet
      input.col = col ?? opts.me;
      const rate = opts.countableRate?.(it.title);
      const perNight = it.perNight ?? rate != null;
      input.perNight = perNight;
      if (perNight && opts.nights != null) {
        if (it.qty != null && template.nights) input.qty = scaleFromTrip(it.qty, template.nights, opts.nights);
        else input.qty = scaleFresh(opts.nights, rate ?? 1);
      } else if (it.qty != null) input.qty = it.qty;
    } else if (it.qty != null) input.qty = it.qty;
    out.push(input);
  }
  return out;
}

/** The bundled packing starter: Bare essentials plus the add-on pack of every chosen tag, without repeats. */
export function starterPacking(essentials: readonly TemplateItem[], packs: Record<TripTag, TemplateItem[]>, tags: readonly TripTag[]): TemplateItem[] {
  const seen = new Set<string>();
  const out: TemplateItem[] = [];
  const push = (it: TemplateItem): void => {
    const key = `${it.col ?? ''}|${it.title.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(it);
  };
  essentials.forEach(push);
  for (const t of tags) (packs[t] ?? []).forEach(push);
  return out;
}

/** "24 things, scaled for 4 nights" */
export function previewLine(count: number, nights: number, scaled: boolean): string {
  const things = `${count} ${count === 1 ? 'thing' : 'things'}`;
  return scaled ? `${things}, scaled for ${nights} ${nights === 1 ? 'night' : 'nights'}` : things;
}
