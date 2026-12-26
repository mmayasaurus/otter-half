// The Fluff-Up itself: one drag and one tap at the least, four cards at the most (spec 3.2).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Button, Row, Screen, Skeleton, Stack, confirmDialog, toast } from '@/core/ui';
import { useShareDefault } from '@/kits/pet-cove-kit';
import { clearDraft, emptyDraft, hasWritten, loadDraft, saveDraft } from '../draft';
import type { Draft } from '../draft';
import { padToState } from '../pad';
import { saveEntry, todayCount, useListPad, useMyEntries, useRoughStartsPrivate } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import { AroundCard, PadCard, ShareCard, WordCard, effectiveShare, startingShare } from '../ui/CheckinForm';
import { useLaunch } from '../useLaunch';

export const PLENTY = "That's plenty of fluffing for one day. The water is well recorded.";

export default function Flow({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { item, query } = useLaunch();
  const today = useToday();
  const { entries } = useMyEntries();
  const [list] = useListPad();
  const [roughStartsPrivate] = useRoughStartsPrivate();
  const [usual] = useShareDefault('checkin');
  const meId = who.me.id;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const finished = useRef(false);
  useEffect(() => {
    let alive = true;
    void loadDraft(meId).then((d) => {
      if (alive) setDraft(d ?? emptyDraft('me'));
    });
    return () => {
      alive = false;
    };
  }, [meId]);
  const set = useCallback((patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d)), []);

  // Kept on this device, a beat after the last change.
  useEffect(() => {
    if (!draft || finished.current || (!padToState(draft.x, draft.y) && !hasWritten(draft))) return undefined;
    const t = setTimeout(() => {
      if (!finished.current) void saveDraft(meId, draft);
    }, 250);
    return () => clearTimeout(t);
  }, [draft, meId]);

  const state = draft ? padToState(draft.x, draft.y) : null;
  const paired = who.partner !== null;
  const share = draft ? effectiveShare(draft, startingShare({ paired, state, roughStartsPrivate, usual }), paired) : 'me';
  const full = todayCount(entries, today) >= LIMITS.perDay;
  const firstToday = todayCount(entries, today) === 0;
  const last = entries[0];
  const around = open ?? Boolean(draft?.tags.length || draft?.note || last?.tags.length || last?.note);

  const leave = async (): Promise<void> => {
    if (draft && hasWritten(draft) && !(await confirmDialog({ title: 'Leave this Fluff-Up?', body: 'What you noted here will not be kept.', confirmLabel: 'Leave', cancelLabel: 'Stay' }))) return;
    finished.current = true;
    await clearDraft();
    nav.back();
  };
  const save = async (): Promise<void> => {
    if (!draft || !state || saving) return;
    setSaving(true);
    finished.current = true;
    try {
      const id = await saveEntry(who, { ...draft, share }, item);
      if (id) nav.go(`/saved/${id}${query}`, { replace: true });
      else {
        finished.current = false;
        setSaving(false);
        toast(PLENTY);
      }
    } catch (error) {
      console.warn('[pet-checkin] save', error);
      finished.current = false;
      setSaving(false);
      toast("That didn't save. Everything you noted is still here.", { tone: 'warn' });
    }
  };

  return (
    <Screen title="Fluff-Up" subtitle="Where is your water right now?" back={() => void leave()}
      footer={full && !saving ? <p className="py-2 text-center font-semibold text-ink-2">{PLENTY}</p> : (
        <Row gap={2}>
          <Button variant="ghost" onClick={() => void leave()}>Cancel</Button>
          <Button className="flex-1" size="lg" disabled={!state} loading={saving} onClick={() => void save()}>Save</Button>
        </Row>
      )}>
      {!draft ? <Skeleton className="mx-auto aspect-square w-full max-w-80 rounded-card" /> : (
        <Stack gap={4}>
          <PadCard draft={draft} set={set} list={list} />
          {state && (
            <>
              <WordCard draft={draft} set={set} entries={entries} state={state} />
              <AroundCard draft={draft} set={set} open={around} firstToday={firstToday} onToggle={() => setOpen(!around)} />
              <ShareCard draft={firstToday ? draft : { ...draft, intent: undefined }} set={set} state={state} share={share} who={who} />
            </>
          )}
        </Stack>
      )}
    </Screen>
  );
}
