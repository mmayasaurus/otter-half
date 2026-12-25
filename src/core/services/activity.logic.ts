// Activity feed rules: wording for the viewer, month shards, merging. Pure.
import { addMonths } from './day';

/** One feed document (`core.activity.<YYYY-MM>/<id>`). */
export interface ActivityData {
  /** Member id of whoever posted it. */
  by: string;
  feature: string;
  /** A predicate in the past tense, without a subject: "won Four in a Row". */
  text: string;
  /** One emoji; null means "use the feature's icon". */
  icon: string | null;
  /** In-app path to open. */
  link: string | null;
  /** True when it is something the two did together — rendered as "You two …". */
  together: boolean;
  at: number;
  /** Idempotency key it was posted with. */
  key: string | null;
}

export interface ActivityItem extends ActivityData {
  id: string;
}

export interface ActivityLine {
  /** Who the sentence is about, from the viewer's side. */
  actor: 'me' | 'partner' | 'both';
  /** "You", "You two", or the partner's name. */
  subject: string;
  /** The predicate as posted. */
  predicate: string;
  /** The full sentence: "Sam won Four in a Row". */
  text: string;
}

export const FALLBACK_PARTNER_NAME = 'Your partner';

/** Tidy a predicate: trimmed, single-spaced, no leading subject-ish capital, no full stop at the end. */
export function cleanPredicate(text: string): string {
  const clean = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '');
  return clean;
}

/** Turn a feed item into a sentence for whoever is looking at it. */
export function describeActivity(
  item: Pick<ActivityData, 'by' | 'text' | 'together'>,
  viewerId: string,
  nameOf: (memberId: string) => string | null | undefined,
): ActivityLine {
  const predicate = cleanPredicate(item.text);
  let actor: ActivityLine['actor'];
  let subject: string;
  if (item.together) {
    actor = 'both';
    subject = 'You two';
  } else if (item.by === viewerId) {
    actor = 'me';
    subject = 'You';
  } else {
    actor = 'partner';
    subject = nameOf(item.by)?.trim() || FALLBACK_PARTNER_NAME;
  }
  return { actor, subject, predicate, text: predicate ? `${subject} ${predicate}` : subject };
}

/** Collection name of a month shard. */
export function activityShard(month: string): string {
  return `core.activity.${month}`;
}

/** `count` month keys going back in time, starting with `month` itself; never before `earliest`. */
export function monthsBack(month: string, count: number, earliest?: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const m = addMonths(month, -i);
    if (earliest && m < earliest) break;
    out.push(m);
  }
  return out;
}

/** Merge shards into one newest-first list, dropping repeats of the same idempotency key. */
export function mergeActivity(lists: readonly (readonly ActivityItem[])[], limit: number): ActivityItem[] {
  const all = lists.flat().sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  const seen = new Set<string>();
  const out: ActivityItem[] = [];
  for (const item of all) {
    if (item.key) {
      if (seen.has(item.key)) continue;
      seen.add(item.key);
    }
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}
