// What one phone wrote, the other one celebrates too. Whoever finishes a run hears of it from their own transaction; the
// partner beside them hears of it here, when the receipt arrives.
import type { Ctx } from './ctx';
import type { ReceiptDoc, RpgMoment, YarnDoc } from './types';

/** A finish that somebody else wrote this recently is news; an older one is only a record. */
const NEWS_MS = 60_000;
/** Documents of one transaction carry the same moment, give or take. */
const SAME_WRITE_MS = 1000;

/** What a moment is about, for the ones that may be told only once on a phone. */
export const causeOf = (m: RpgMoment): string | null =>
  (m.t === 'drops' ? `drops.${m.receipt.key}` : m.t === 'level-up' ? `level.${m.to}` : m.t === 'line-tied' ? `tied.${m.chapterId}` : null);

export function createCeremony(x: Pick<Ctx, 'env' | 'store' | 'emit'>) {
  const { env, store, emit } = x;
  const finished = (runId: string): ReceiptDoc | undefined => {
    const snap = store.read<ReceiptDoc>('receipts', `run.${runId}`);
    return snap && !snap.pending ? snap.data : undefined;
  };

  function announce(doc: ReceiptDoc): void {
    const { receipt } = doc;
    if (!receipt) return;
    emit({ t: 'drops', receipt });
    const { from, to } = receipt.level;
    if (to > from) emit({ t: 'level-up', from, to, unlocks: receipt.unlocks });
    for (const { data: line } of store.list<YarnDoc>('yarn')) {
      if (line.kind === 'line.tied' && Math.abs(line.at - doc.at) < SAME_WRITE_MS) emit({ t: 'line-tied', chapterId: line.chapterId });
    }
  }

  return {
    /** While a run is on screen: tells of its end if that is still to come. Returns the way out. */
    watch(runId: string): () => void {
      if (finished(runId)) return () => undefined;
      const stop = store.subscribe(['receipts'], () => {
        const doc = finished(runId);
        if (!doc) return;
        stop();
        announce(doc);
      });
      return stop;
    },
    /** This phone asked to finish a run that the other one had just finished. */
    answered(runId: string): void {
      const doc = finished(runId);
      if (doc && env.now() - doc.at < NEWS_MS) announce(doc);
    },
  };
}
