// Handoffs — pure rules (spec 4.4): the route table, draft limits, and the expiry filter.
import { snapshotRef } from './keepRules';
import { clip } from './text';
import type { Handoff, HandoffAction, UsModuleId, UsRef } from './types';

export const HANDOFF_TTL_MS = 10 * 60_000;

export const HANDOFF_ROUTES: Record<HandoffAction, { to: UsModuleId; route: string }> = {
  'new-event': { to: 'us-calendar', route: '/new' },
  'add-items': { to: 'us-lists', route: '/add' },
  'new-memory': { to: 'us-memories', route: '/new' },
  'new-pick': { to: 'us-picks', route: '/new' },
  compose: { to: 'us-chat', route: '/' },
  'new-note': { to: 'us-bottles', route: '/new' },
  'new-thanks': { to: 'us-jar', route: '/new' },
};

export interface HandoffDoc {
  to: UsModuleId;
  action: HandoffAction;
  draft: Record<string, unknown>;
  at: number;
  expiresAt: number;
}

/** Does the table send `action` to `to`? (Without an action: is `to` a handoff target at all? Any feature id is.) */
export function routeMatches(to: UsModuleId, action?: HandoffAction): boolean {
  if (action === undefined) return true;
  return HANDOFF_ROUTES[action]?.to === to;
}

const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' ? clip(v, max) : undefined);
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 100).map((x) => clip(x, 120)) : [];
const ref = (v: unknown): UsRef | undefined => {
  const r = v as UsRef | undefined;
  return r && typeof r === 'object' && r.module && r.kind && r.id != null ? snapshotRef(r) : undefined;
};

/** A draft cut to the limits: long strings truncated, extra entries dropped, unknown keys removed. */
export function sanitizeDraft(h: Handoff): Record<string, unknown> {
  const d = h.draft as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const put = (key: string, value: unknown): void => {
    if (value !== undefined) out[key] = value;
  };
  switch (h.action) {
    case 'new-event':
      put('title', str(d.title, 120) ?? '');
      put('day', str(d.day, 10));
      if (typeof d.minutes === 'number' && Number.isFinite(d.minutes)) put('minutes', Math.max(0, Math.round(d.minutes)));
      put('kind', str(d.kind, 40));
      put('from', ref(d.from));
      break;
    case 'add-items':
      put('listKind', d.listKind === 'groceries' || d.listKind === 'todo' || d.listKind === 'packing' ? d.listKind : undefined);
      put('items', list(d.items));
      put('from', ref(d.from));
      break;
    case 'new-memory':
      put('title', str(d.title, 120) ?? '');
      put('day', str(d.day, 10) ?? '');
      if (Array.isArray(d.photos)) put('photos', d.photos.filter((p) => typeof p === 'string' && p).slice(0, 6));
      put('from', ref(d.from));
      break;
    case 'new-pick':
      put('question', str(d.question, 120) ?? '');
      put('options', list(d.options));
      put('from', ref(d.from));
      break;
    case 'compose':
      put('text', str(d.text, 2000));
      put('share', ref(d.share));
      break;
    case 'new-note':
      put('text', str(d.text, 2000));
      put('label', str(d.label, 120));
      put('from', ref(d.from));
      break;
    case 'new-thanks':
      put('to', str(d.to, 80) ?? '');
      put('about', ref(d.about));
      put('current', str(d.current, 20));
      break;
  }
  return out;
}

/** The newest live draft for an action, or null. */
export function pickDraft<R extends { id: string; data: HandoffDoc | null }>(rows: R[], action: HandoffAction, nowMs: number): R | null {
  let best: R | null = null;
  for (const r of rows) {
    if (!r.data || r.data.action !== action || !(r.data.expiresAt > nowMs)) continue;
    if (!best || r.data.at > best.data!.at || (r.data.at === best.data!.at && r.id > best.id)) best = r;
  }
  return best;
}

export function expiredDraftIds(rows: Array<{ id: string; data: HandoffDoc | null }>, nowMs: number): string[] {
  return rows.filter((r) => !r.data || !(r.data.expiresAt > nowMs)).map((r) => r.id);
}
