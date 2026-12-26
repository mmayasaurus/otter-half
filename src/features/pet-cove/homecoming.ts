// Is my otter back from a real voyage with something I have not looked at yet? Pure, and only ever about me.
//
// pet-voyages says when a boat is due (whereabouts) but never puts my otter back home, and the kit's own hook reads a
// finished voyage as "home". So three things are put together here: my own whereabouts as they are stored, the note
// pet-voyages leaves in my inbox until I unpack, and its line in our feed, written when a satchel is opened.

/** How long a finished voyage without a note in my inbox is still taken for news. */
export const HOMECOMING_FOR_MS = 7 * 86_400_000;

const NOTE_KEY = 'pet-voyages:back:';

/** My own whereabouts as pet-cove-kit stores them. */
export type StoredWhere = { state: string; until?: number | null; label?: string | null } | undefined;

export interface HomecomingInput {
  meId: string;
  nowMs: number;
  where: StoredWhere;
  /** the First Paddle has its own card and never counts here */
  paddleLabel: string;
  /** my inbox; undefined until it has loaded */
  inbox: readonly { key: string | null; link: string | null; at: number }[] | undefined;
  /** our feed, newest first; undefined until it has loaded */
  feed: readonly { feature: string; at: number }[] | undefined;
  /** `until` of the last voyage I have been told about */
  seenUntil: number | undefined;
}

export interface Homecoming {
  /** where to look at it; null = the front door of pet-voyages */
  link: string | null;
  /** remember this once it has been opened */
  until: number | null;
}

function finished({ where, nowMs, paddleLabel }: HomecomingInput): number | null {
  if (where?.state !== 'voyage' || typeof where.until !== 'number' || where.label === paddleLabel) return null;
  return where.until <= nowMs ? where.until : null;
}

export function homecoming(i: HomecomingInput): Homecoming | null {
  if (!i.inbox || !i.feed) return null;
  if (i.where?.state === 'voyage' && typeof i.where.until === 'number' && i.where.until > i.nowMs) return null; // out again
  const until = finished(i);
  const note = i.inbox
    .filter((n) => n.key?.startsWith(NOTE_KEY) && n.key.endsWith(`:${i.meId}`))
    .sort((a, b) => b.at - a.at)[0];
  if (note) return { link: note.link, until };
  if (until === null || until === i.seenUntil || i.nowMs - until > HOMECOMING_FOR_MS || unpacked(i, until)) return null;
  return { link: null, until };
}

/** pet-voyages files my note before anyone can unpack, so a feed line without a note means that I am done with it. */
function unpacked({ feed }: HomecomingInput, until: number): boolean {
  return (feed ?? []).some((f) => f.feature === 'pet-voyages' && f.at >= until);
}

/** The finished voyage that can be noted as seen for good: the feed moves on, my private note does not. */
export function settledVoyage(i: HomecomingInput): number | null {
  const until = finished(i);
  if (until === null || until === i.seenUntil || !i.inbox || !i.feed) return null;
  return homecoming(i) === null ? until : null;
}
