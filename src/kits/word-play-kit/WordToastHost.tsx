import { useEffect, useState } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { Button, OtterAvatar, Sheet } from '@/core/ui';
import { useLexicon } from '@/kits/word-kit';
import type { LexiconEntry, Word } from '@/kits/word-kit';
import { copy } from './copy';
import { wordFx } from './fx';
import { CrossedPebble, DropletRing, NetGlyph, PawBump, QuestionPebble, ShortRuler, Sparkle } from './glyphs';
import { useKitPeople } from './owner';
import { toastDuration, toastStore, useCurrentToast } from './toast';
import type { WordToast } from './toast';
import { useDeferredVerdicts } from './verdicts';
import { askState, decisionMessage, unknownLine, unseenDecisions } from './vouch';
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

const NOTHING: LexiconEntry[] = [];

/** Finishes verdicts I gave just before the page was reloaded or closed, when no inbox is there to do it. */
function useLeftoverVerdicts(): void {
  const { me, partner } = useKitPeople();
  const { pendingForMe, decide } = useLexicon();
  useDeferredVerdicts({
    meId: me?.id ?? null,
    pending: partner ? pendingForMe : NOTHING,
    decide,
    onVouched(word) {
      wordFx.vouched();
      toastStore.showNext({ kind: 'vouch', text: copy.inbox.nowAWord(word) });
    },
    quiet: true,
  });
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
  const [asking, setAsking] = useState<{ word: Word; moduleId: string; title: string } | null>(null);
  const [open, setOpen] = useState(false);
  useDecisionWatcher();
  useLeftoverVerdicts();
  useEffect(() => toastStore.addHost(), []);

  // Given a word and a module, the live lexicon decides on the button, and on the words when the caller chose none.
  const line =
    current?.kind === 'unknown' && current.word !== undefined && current.moduleId !== undefined && me && partner
      ? unknownLine(current.word, {
          ask: askState(current.word, { entries, meId: me.id, hasPartner: true, nowMs: now() }),
          partnerName: partner.name,
          canVouch: true,
        })
      : null;
  const action = line?.action ?? null;
  const text = current ? (current.auto && line ? line.text : current.text) : '';

  const id = current?.id;
  const kind = current?.kind;
  useEffect(() => {
    if (id === undefined || kind === undefined) return;
    const stay = toastDuration(kind, action !== null, text);
    const fade = setTimeout(() => setLeaving(id), stay);
    const gone = setTimeout(() => toastStore.clear(id), stay + LEAVE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(gone);
    };
  }, [id, kind, action, text]);

  const Glyph = current ? GLYPH[current.kind] : null;
  return (
    <>
      <div className="wpk-host" data-placement={placement} data-still={still ? 'true' : undefined}>
        <p className="sr-only" aria-live="polite">{current?.kind !== 'unknown' ? text : ''}</p>
        <p className="sr-only" aria-live="assertive">{current?.kind === 'unknown' ? text : ''}</p>
        {current && Glyph && (
          <div className="wpk-host__slot">
            <div key={current.id} className="wpk-toast" data-kind={current.kind} data-button={action ? 'true' : undefined} data-leaving={leaving === current.id ? 'true' : undefined}>
              {current.kind === 'deep-find' && me ? (
                <span className="relative inline-flex flex-none" aria-hidden="true">
                  <OtterAvatar look={me.otter} size={26} mood="happy" animated={false} />
                  <span className="wpk-pocketing absolute -right-1 bottom-0 text-accent"><DropletRing size={15} /></span>
                </span>
              ) : (
                <span className={`inline-flex flex-none ${current.kind === 'nice' || current.kind === 'deep-find' ? 'text-accent' : 'text-ink-2'}`}><Glyph size={20} /></span>
              )}
              <span aria-hidden="true">{text}</span>
              {action && (
                <span className="pointer-events-auto flex-none">
                  <Button
                    size="sm"
                    onClick={() => {
                      setAsking({ word: current.word!, moduleId: current.moduleId!, title: action === 'decide' ? copy.vouch.decideTitle : copy.vouch.sheetTitle });
                      setOpen(true);
                      toastStore.clear(current.id);
                    }}
                  >
                    {action === 'decide' ? copy.toast.decideButton : copy.toast.vouchButton}
                  </Button>
                </span>
              )}
            </div>
          </div>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={asking?.title}>
        {asking && <VouchPrompt word={asking.word} moduleId={asking.moduleId} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}
