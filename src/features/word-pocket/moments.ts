// Once-only shared moments (spec 4.8). Every contact with the platform goes through `MomentIO`, so tests can fake it.
import { FEED, LINES_FEED, REASON } from './content';
import { shelfOf } from './logic/facts';
import { MODULE, albumOf, countLines } from './logic/pocket';
import type { PocketWord } from './logic/pocket';

export interface MomentIO {
  online(): boolean;
  /** Resolves once the marks this phone knows are in memory. */
  load(): Promise<void>;
  marked(id: string): boolean;
  pay(grant: { key: string; reason: string; pearls: number }): Promise<void>;
  /** Creates the mark: 'taken' when the other phone was first, 'offline' without an answer. */
  mark(id: string): Promise<'created' | 'taken' | 'offline'>;
  post(moment: { key: string; feedText: string; sub: string }): Promise<void>;
}

export type Claim = 'claimed' | 'taken' | 'offline';

/** Pay, mark, then post. The payment has a key of its own, so stopping half way never pays twice. */
export async function claimOnce(io: MomentIO, id: string, pay: () => Promise<void>, post: () => Promise<void>): Promise<Claim> {
  if (!io.online()) return 'offline';
  if (io.marked(id)) return 'taken';
  await pay();
  const outcome = await io.mark(id);
  if (outcome !== 'created') return outcome;
  await post();
  return 'claimed';
}

export const LINE_MARKS: readonly { n: number; pearls: number }[] = [
  { n: 10, pearls: 1 }, { n: 25, pearls: 1 }, { n: 50, pearls: 1 }, { n: 100, pearls: 3 }, { n: 250, pearls: 3 }, { n: 500, pearls: 3 },
];
const LINES_EACH = 3;
const ALPHABET_PEARLS = 3;

/** What the album has earned, whether or not it has been claimed. `members` are the two of you, or just one. */
export function dueMoments(pocket: ReadonlyMap<string, PocketWord>, members: readonly string[]): { lines: typeof LINE_MARKS; alphabet: boolean } {
  if (members.length < 2) return { lines: [], alphabet: false };
  const { total, by } = countLines(pocket);
  const album = albumOf(pocket);
  const bothWrote = members.every((id) => (by[id] ?? 0) >= LINES_EACH);
  const bothFound = members.every((id) => album.some((item) => item.find.foundBy === id));
  return {
    lines: bothWrote ? LINE_MARKS.filter(({ n }) => total >= n) : [],
    alphabet: bothFound && shelfOf(album).missing.length === 0,
  };
}

/** Claims whatever is due. Several meaning milestones at once are all paid, and only the highest is announced. */
export async function runMoments(io: MomentIO, pocket: ReadonlyMap<string, PocketWord>, members: readonly string[]): Promise<void> {
  const due = dueMoments(pocket, members);
  if (!io.online() || (due.lines.length === 0 && !due.alphabet)) return;
  await io.load();

  let highest = 0;
  for (const { n, pearls } of due.lines) {
    const id = `lines-${n}`;
    const claim = await claimOnce(io, id, () => io.pay({ key: `${MODULE}:${id}`, reason: REASON.lines, pearls }), async () => {
      highest = n;
    });
    if (claim === 'offline') break;
  }
  if (highest > 0) await io.post({ key: `lines-${highest}`, feedText: LINES_FEED[highest]!, sub: '/' });

  if (due.alphabet) {
    await claimOnce(
      io, 'alphabet',
      () => io.pay({ key: `${MODULE}:alphabet`, reason: REASON.alphabet, pearls: ALPHABET_PEARLS }),
      () => io.post({ key: 'alphabet', feedText: FEED.alphabet, sub: '/league' }),
    );
  }
}
