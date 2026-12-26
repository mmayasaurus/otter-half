// "Edit": the same cards in a sheet. The pad itself can be moved for ten minutes, the words at any time (3.4, 4.9).
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { now } from '@/core/sdk';
import { Button, Sheet, Stack, toast } from '@/core/ui';
import { STATES } from '../content/states';
import type { Draft } from '../draft';
import { depth, depthPhrase, padToState } from '../pad';
import { setShare, undoUntil, useListPad } from '../store';
import type { Who } from '../store';
import type { EntryRow } from '../types';
import { AroundCard, PadCard, ShareCard, WordCard } from '../ui/CheckinForm';
import { SeaBadge } from '../ui/SeaGlyph';

export const draftOf = (e: EntryRow): Draft => ({
  x: e.x, y: e.y, ...(e.word ? { word: e.word } : {}), ...(e.wordCustom ? { wordCustom: true } : {}), tags: [...e.tags], note: e.note ?? '',
  share: e.share, dialTouched: true, wish: e.wish ?? 'nothing', oneThing: e.oneThing ?? '', includeNote: e.includeNote !== false,
  ...(e.intent ? { intent: e.intent } : {}),
});

function Editor({ who, entry, entries, onClose }: { who: Who; entry: EntryRow; entries: readonly EntryRow[]; onClose(): void }): ReactNode {
  const [draft, setDraft] = useState<Draft>(() => draftOf(entry));
  const [around, setAround] = useState(entry.tags.length > 0 || Boolean(entry.note));
  const [busy, setBusy] = useState(false);
  const [list] = useListPad();
  const [padOpen] = useState(() => now() < undoUntil(entry));
  const set = useCallback((patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch })), []);
  const state = padToState(draft.x, draft.y);

  const save = async (): Promise<void> => {
    if (!state) return;
    setBusy(true);
    const movable = padOpen && now() < undoUntil(entry);
    try {
      await setShare(who, entry, {
        share: who.partner ? draft.share : entry.share, wish: draft.wish, oneThing: draft.oneThing, includeNote: draft.includeNote,
        edit: { word: draft.word ?? null, wordCustom: draft.wordCustom, tags: draft.tags, note: draft.note.trim() || null, ...(movable ? { x: draft.x, y: draft.y, state } : {}) },
      });
      onClose();
    } catch (error) {
      console.warn('[pet-checkin] edit', error);
      setBusy(false);
      toast("That didn't save. One more tap may do it.", { tone: 'warn' });
    }
  };
  const shown = state ?? entry.state;
  return (
    <Stack gap={5}>
      {padOpen ? <PadCard draft={draft} set={set} list={list} /> : (
        <div className="flex items-center gap-3">
          <SeaBadge state={entry.state} size={48} />
          <p className={`font-display text-xl font-semibold ${STATES[entry.state].text}`}>{depthPhrase(entry.state, depth(entry.x, entry.y))}</p>
        </div>
      )}
      <WordCard draft={draft} set={set} entries={entries} state={shown} />
      <AroundCard draft={draft} set={set} open={around} onToggle={() => setAround(!around)} />
      <ShareCard draft={draft} set={set} state={shown} share={who.partner ? draft.share : 'me'} who={who} />
      <Button block size="lg" disabled={!state} loading={busy} onClick={() => void save()}>Save changes</Button>
    </Stack>
  );
}

export function EditSheet({ open, onClose, ...rest }: { open: boolean; onClose(): void; who: Who; entry: EntryRow; entries: readonly EntryRow[] }): ReactNode {
  return <Sheet open={open} onClose={onClose} title="Edit" size="full"><Editor {...rest} onClose={onClose} /></Sheet>;
}
