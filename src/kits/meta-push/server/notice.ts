// From the documents to a bottle: core.inbox/{id} is the store of record (PLATFORM.md section 16) and
// meta-notify.notices/{id} adds what that item cannot say. Items sent straight through the core service (the match
// kit does) have no extra, so class, sealing and "needs a tap" are read off their kind.
import { PUSH_CONFIG } from './config';
import type { NoticeClass, NotifyPrefs, PushNotice } from './types';

export const COLL = {
  inbox: 'core.inbox',
  extras: 'meta-notify.notices',
  prefs: 'meta-notify.prefs',
  state: 'meta-notify.state',
  acks: 'meta-notify.acks',
  away: 'meta-rhythm.away',
  days: 'meta-rhythm.days',
} as const;

type Rec = Record<string, unknown>;
export const rec = (v: unknown): Rec | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Rec) : null);
export const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

/** Items without an extra. Mirrors hydrate() of meta-notify, which the Worker cannot import; change both together. */
const BY_CORE_KIND: Record<string, { kind: string; sealed: boolean }> = {
  turn: { kind: 'core.turn', sealed: false },
  // meta-notify calls it 'core.nudge'. A gentle poke is a quick touch: here it takes part in the touch budget.
  nudge: { kind: 'touch.nudge', sealed: false },
  gift: { kind: 'gift.core', sealed: true },
  info: { kind: 'core.info', sealed: false },
};

const isClass = (v: unknown): v is NoticeClass => v === 'partner' || v === 'turn' || v === 'app';

/** Join one inbox item with its extra; null when the item is unusable. */
export function toNotice(id: string, itemData: unknown, extraData: unknown): PushNotice | null {
  const item = rec(itemData);
  const title = str(item?.title);
  const to = str(item?.to);
  const at = num(item?.at);
  if (!item || !title || !to || at === undefined) return null;
  const from = str(item.from) ?? to;
  const readAt = num(item.readAt);
  const itemBody = str(item.body);

  // The extra speaks only for the send it was written with, not for one that replaced it through the core service.
  let extra = rec(extraData);
  const extraAt = num(extra?.at);
  const fits =
    extra !== null && extra.v === 1 && extra.to === to && extraAt !== undefined &&
    (extra.adopted === true ? extraAt === at : isClass(extra.cls) && extra.key === (str(item.key) ?? null) && at <= extraAt + PUSH_CONFIG.extraToleranceMs);
  if (!fits) extra = null;
  const resolvedAt = num(extra?.resolvedAt);
  const moduleId = str(extra?.moduleId) ?? str(item.feature);
  const common = { id, from, to, at, ...(moduleId ? { moduleId } : {}), ...(readAt !== undefined ? { readAt } : {}), ...(resolvedAt !== undefined ? { resolvedAt } : {}) };

  if (!extra || extra.adopted === true) {
    const coreKind = str(item.kind) ?? 'info';
    const base = BY_CORE_KIND[coreKind] ?? BY_CORE_KIND.info!;
    const cls: NoticeClass = coreKind === 'turn' ? 'turn' : from === to ? 'app' : 'partner';
    return {
      ...common, cls, kind: base.kind, displayTitle: title, sealed: base.sealed,
      actionable: cls !== 'app' && (coreKind === 'turn' || (coreKind === 'gift' && readAt === undefined)),
      ...(itemBody ? { body: itemBody } : {}),
    };
  }
  const sealed = extra.sealed === true;
  return {
    ...common,
    cls: extra.cls as NoticeClass,
    kind: str(extra.kind) ?? BY_CORE_KIND.info!.kind,
    // The core item always carries words fit for a plain reader: the counted title of a repeat, and the sealed line
    // of a sealed bottle. What is really inside a sealed one is never even read here.
    displayTitle: title,
    actionable: extra.actionable === true,
    sealed,
    ...(itemBody && !sealed ? { body: itemBody } : {}),
  };
}

/** Whose settings a document's id says it holds: `<member>` or `<member>.<random>`. Not who made it. */
export const isPrefsIdOf = (id: string, memberId: string): boolean => id === memberId || id.startsWith(`${memberId}.`);

/**
 * The member's own settings document. Anybody aboard can write under any id, so only one that nobody else can read
 * counts: a private document is always its author's. Of several the newest speaks, as in ownPrefs() of meta-notify.
 */
export function ownPrefsOf(memberId: string, docs: readonly { id: string; data: unknown }[], othersSee: ReadonlySet<string>): unknown {
  const age = (d: { data: unknown }): number => num(rec(d.data)?.updatedAt) ?? 0;
  return docs.filter((d) => isPrefsIdOf(d.id, memberId) && !othersSee.has(d.id))
    .sort((a, b) => age(b) - age(a) || (a.id < b.id ? -1 : 1))[0]?.data ?? null;
}

function mutedIn(doc: Rec): NotifyPrefs['muted'] {
  const groups = Object.entries(rec(doc.muted) ?? {})
    .map(([prefix, off]) => [prefix, Array.isArray(off) ? off.filter(isClass) : []] as const)
    .filter(([, off]) => off.length > 0);
  return groups.length > 0 ? Object.fromEntries(groups) : undefined;
}

/** The member's saved prefs laid over the defaults; anything malformed falls back to its default. */
export function prefsOver(defaults: NotifyPrefs, doc: unknown): NotifyPrefs {
  const d = rec(doc);
  if (!d) return defaults;
  const classes = rec(d.classes);
  const quiet = rec(d.quietHours);
  const muted = mutedIn(d);
  const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
  return {
    classes: {
      partner: flag(classes?.partner, defaults.classes.partner),
      turn: flag(classes?.turn, defaults.classes.turn),
      app: flag(classes?.app, defaults.classes.app),
    },
    digestTime: str(d.digestTime) ?? null,
    quietHours: {
      on: flag(quiet?.on, defaults.quietHours.on),
      start: str(quiet?.start) ?? defaults.quietHours.start,
      end: str(quiet?.end) ?? defaults.quietHours.end,
    },
    quietUntil: num(d.quietUntil) ?? null,
    discreet: flag(d.discreet, flag(d.discreetPreviews, defaults.discreet)),
    ...(muted ? { muted } : {}),
  };
}

/** The icon badge: bottles from the partner that need a tap. Nothing else is ever counted. */
export function badgeCount(notices: readonly PushNotice[], memberId: string): number {
  const n = notices.filter((x) => x.to === memberId && x.from !== memberId && x.actionable && x.resolvedAt === undefined).length;
  return Math.min(n, PUSH_CONFIG.badgeMax);
}

/** What is inside the member's daily bottle right now, newest first. */
export function bottleOf(notices: readonly PushNotice[], memberId: string, stateDoc: unknown, nowMs: number): PushNotice[] {
  const state = rec(stateDoc);
  const corkedAt = num(state?.bottleCorkedAt) ?? 0;
  const marks = rec(state?.marks);
  return notices
    .filter((n) => {
      if (n.to !== memberId || n.cls !== 'app' || n.resolvedAt !== undefined || n.readAt !== undefined) return false;
      if (n.at <= corkedAt || nowMs - n.at > PUSH_CONFIG.bottleMaxAgeMs) return false;
      if (n.at <= (num(state?.seenThrough) ?? 0)) return false;
      const mark = rec(marks?.[n.id]);
      return !(mark && mark.a === n.at && (mark.r || mark.h));
    })
    .sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1));
}
