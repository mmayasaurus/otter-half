import { useEffect, useState } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { Button, OtterAvatar, Sheet } from '@/core/ui';
import { useLexicon } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { copy } from './copy';
import { wordFx } from './fx';
import { CrossedPebble, DropletRing, NetGlyph, PawBump, QuestionPebble, ShortRuler, Sparkle } from './glyphs';
import { useKitPeople } from './owner';
import { toastDuration, toastStore, useCurrentToast } from './toast';
import type { WordToast } from './toast';
import { askState, decisionMessage, unseenDecisions } from './vouch';
import { VouchPrompt } from './VouchPrompt';
import './play.css';

const LEAVE_MS = 120;
const META = 'word-play-kit.meta';

const GLYPH: Readonly<Record<WordToast['kind'], typeof NetGlyph>> = {
  unknown: QuestionPebble,
  repeat: NetGlyph,
  short: ShortRuler,
  rule: CrossedPebble,
  'deep-find': DropletRing,
  nice: Sparkle,
  vouch: PawBump,
};

/** Newest verdict already announced on this phone, per member: several mounted hosts still tell it once. */
const announced = new Map<string, number>();

/** Tells the asker what became of their words, once. */
function useDecisionWatcher(): void {
  const { me, partner } = useKitPeople();
  const { entries } = useLexicon();
  const meId = me?.id ?? null;
  const partnerName = partner?.name ?? null;
  const meta = useDoc<{ lastSeenDecisionAt?: number }>(META, meId);
  const seenAt = meta.data?.lastSeenDecisionAt ?? 0;
  useEffect(() => {
    if (!meId || !partnerName || meta.loading) return;
    const fresh = unseenDecisions(entries, meId, Math.max(seenAt, announced.get(meId) ?? 0));
    const text = decisionMessage(fresh, partnerName);
    if (!text) return;
    const newest = fresh[fresh.length - 1].decidedAt ?? 0;
    announced.set(meId, newest);
    if (fresh.some((e) => e.status === 'vouched')) wordFx.vouched();
    toastStore.showNext({ kind: 'vouch', text });
    db.merge(META, meId, { lastSeenDecisionAt: newest }).catch((error: unknown) =>
      console.warn('word-play-kit: verdict not marked as seen', error),
    );
  }, [entries, meId, partnerName, seenAt, meta.loading]);
}

export interface WordToastHostProps {
  /**
   * 'inline' (default): toasts float just above whatever comes next (keyboard, rack, found list); with nothing after
   * it, they sit at the bottom of the nearest positioned parent. 'top': fixed under the screen header.
   */
  placement?: 'inline' | 'top';
}

/** Shows word toasts, opens the vouch sheet, and brings news of verdicts. One per screen. */
export function WordToastHost({ placement = 'inline' }: WordToastHostProps) {
  const still = useReducedMotion();
  const current = useCurrentToast();
  const { me, partner } = useKitPeople();
  const { entries } = useLexicon();
  const [leaving, setLeaving] = useState<number | null>(null);
  const [asking, setAsking] = useState<{ word: Word; moduleId: string } | null>(null);
  const [open, setOpen] = useState(false);
  useDecisionWatcher();
  useEffect(() => toastStore.addHost(), []);

  const askable =
    current?.kind === 'unknown' && current.word !== undefined && current.moduleId !== undefined && me !== null &&
    askState(current.word, { entries, meId: me.id, hasPartner: partner !== null, nowMs: now() }).state === 'askable';

  const id = current?.id;
  const kind = current?.kind;
  useEffect(() => {
    if (id === undefined || kind === undefined) return;
    const stay = toastDuration(kind, askable);
    const fade = setTimeout(() => setLeaving(id), stay);
    const gone = setTimeout(() => toastStore.clear(id), stay + LEAVE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(gone);
    };
  }, [id, kind, askable]);

  const Glyph = current ? GLYPH[current.kind] : null;
  return (
    <>
      <div className="wpk-host" data-placement={placement} data-still={still ? 'true' : undefined}>
        <p className="sr-only" aria-live="polite">{current && current.kind !== 'unknown' ? current.text : ''}</p>
        <p className="sr-only" aria-live="assertive">{current?.kind === 'unknown' ? current.text : ''}</p>
        {current && Glyph && (
          <div className="wpk-host__slot">
            <div key={current.id} className="wpk-toast" data-kind={current.kind} data-button={askable ? 'true' : undefined} data-leaving={leaving === current.id ? 'true' : undefined}>
              {current.kind === 'deep-find' && me ? (
                <span className="relative inline-flex flex-none" aria-hidden="true">
                  <OtterAvatar look={me.otter} size={26} mood="happy" animated={false} />
                  <span className="wpk-pocketing absolute -right-1 bottom-0 text-accent"><DropletRing size={15} /></span>
                </span>
              ) : (
                <span className={`inline-flex flex-none ${current.kind === 'nice' || current.kind === 'deep-find' ? 'text-accent' : 'text-ink-2'}`}><Glyph size={20} /></span>
              )}
              <span aria-hidden="true">{current.text}</span>
              {askable && (
                <span className="pointer-events-auto flex-none">
                  <Button
                    size="sm"
                    onClick={() => {
                      setAsking({ word: current.word!, moduleId: current.moduleId! });
                      setOpen(true);
                      toastStore.clear(current.id);
                    }}
                  >
                    {copy.toast.vouchButton}
                  </Button>
                </span>
              )}
            </div>
          </div>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.vouch.sheetTitle}>
        {asking && <VouchPrompt word={asking.word} moduleId={asking.moduleId} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}
