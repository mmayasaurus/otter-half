// The four cards of a check-in. The flow and the edit sheet are both made of these (spec 3.2, 3.4).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card, Switch, TextField, cx } from '@/core/ui';
import { ShareDial } from '@/kits/pet-cove-kit';
import { STATES } from '../content/states';
import { wordLabel } from '../content/words';
import type { Draft } from '../draft';
import { isRough, padToState } from '../pad';
import { buildShared } from '../share';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { Entry, EntryRow, SeaState, ShareLevel } from '../types';
import { SeaList, SeaPad, readingLabel, usePadSize } from './SeaPad';
import { IntentRow } from './IntentRow';
import { SharedCard } from './SharedCard';
import { TagGrid } from './TagGrid';
import { WishPicker } from './WishPicker';
import { WordChips } from './WordChips';
import './fluff.css';

export type SetDraft = (patch: Partial<Draft>) => void;

/** Where the dial starts (spec 4.4). It only moves by itself until I turn it. */
export function startingShare(input: { paired: boolean; state: SeaState | null; roughStartsPrivate: boolean; usual: ShareLevel }): ShareLevel {
  if (!input.paired) return 'me';
  if (input.state && isRough(input.state) && input.roughStartsPrivate) return 'me';
  return input.usual;
}
export const effectiveShare = (draft: Draft, start: ShareLevel, paired: boolean): ShareLevel => (!paired ? 'me' : draft.dialTouched ? draft.share : start);

function entryLike(draft: Draft, state: SeaState): Entry {
  const note = draft.note.trim();
  return {
    v: 1, day: '', at: 0, x: draft.x, y: draft.y, state, tags: [...draft.tags].sort(), share: 'full', wish: draft.wish, includeNote: draft.includeNote,
    ...(draft.word ? { word: draft.word } : {}), ...(note ? { note } : {}), ...(draft.oneThing.trim() ? { oneThing: draft.oneThing.trim() } : {}), ...(draft.intent ? { intent: draft.intent } : {}),
  };
}

export function PadCard({ draft, set, list }: { draft: Draft; set: SetDraft; list: boolean }): ReactNode {
  const state = padToState(draft.x, draft.y);
  const { frame, size, fits } = usePadSize<HTMLElement>();
  const asList = list || !fits;
  const move = (p: { x: number; y: number }): void => {
    const next = padToState(p.x, p.y);
    // A bank word belongs to its own water; my own word travels with me.
    set(next !== state && draft.word && !draft.wordCustom ? { ...p, word: undefined } : p);
  };
  return (
    <section ref={frame} aria-label="Where is your water?">
      <div className="mb-1 flex min-h-9 flex-wrap items-center justify-center gap-x-2 text-center">
        <p aria-live="polite" className={cx('font-display text-xl font-semibold', state ? STATES[state].text : 'text-ink')}>{readingLabel(draft, asList)}</p>
        {state && draft.word && <span key={draft.word} className={cx('fu-pop max-w-full wrap-anywhere rounded-pill px-3 py-0.5 font-bold text-ink', STATES[state].soft)}>{wordLabel(draft.word, draft.wordCustom)}</span>}
      </div>
      {asList ? <SeaList value={draft} onChange={move} /> : <SeaPad value={draft} size={size} onChange={move} />}
    </section>
  );
}

export function WordCard({ draft, set, entries, state }: { draft: Draft; set: SetDraft; entries: readonly EntryRow[]; state: SeaState }): ReactNode {
  const value = useMemo(() => ({ word: draft.word, wordCustom: draft.wordCustom }), [draft.word, draft.wordCustom]);
  return (
    <section aria-label="A word for it?" className="fu-rise">
      <h2 className="mb-2 font-display text-lg font-semibold text-ink">A word for it? <span className="font-body text-sm font-semibold text-ink-3">optional</span></h2>
      <WordChips state={state} value={value} entries={entries} onChange={(v) => set({ word: v.word, wordCustom: v.wordCustom })} />
    </section>
  );
}

export function AroundCard({ draft, set, open, onToggle, firstToday = false }: { draft: Draft; set: SetDraft; open: boolean; onToggle(): void; firstToday?: boolean }): ReactNode {
  const n = draft.tags.length;
  const summary = [n ? `${n} ${n === 1 ? 'tag' : 'tags'}` : '', draft.note.trim() ? 'a line' : '', firstToday && draft.intent ? 'one thing' : ''].filter(Boolean).join(', ');
  return (
    <Card padded={false} className="fu-rise">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-14 w-full items-center gap-2 px-4 text-left font-bold text-ink">
        <span className="min-w-0 flex-1">Add tags or a line{summary && <span className="ml-2 text-sm text-ink-2">{summary}</span>}</span>
        <ChevronDown aria-hidden="true" size={20} strokeWidth={2.6} className={cx('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="grid gap-4 px-4 pb-4">
          <TagGrid value={draft.tags} onChange={(tags) => set({ tags })} />
          <TextField label="One line (optional)" value={draft.note} onChange={(note) => set({ note })} maxLength={LIMITS.note} showCount={draft.note.length >= 120} />
          {firstToday && <IntentRow value={draft.intent} onChange={(intent) => set({ intent })} />}
        </div>
      )}
    </Card>
  );
}

export function ShareCard({ draft, set, state, share, who }: { draft: Draft; set: SetDraft; state: SeaState; share: ShareLevel; who: Who }): ReactNode {
  const name = who.partner?.name;
  if (!name) return <Card variant="inset" className="fu-rise"><p className="text-ink-2">Sharing switches on when your partner joins the Raft.</p></Card>;
  return (
    <Card className="fu-rise" as="section" aria-label="Who sees this">
      <h2 className="mb-2 font-display text-lg font-semibold text-ink">Who sees this</h2>
      {/* The narrowest phones need the card's margin back, or the three words are cut short. */}
      <div className="max-[379px]:-mx-2.5 max-[379px]:[&_p]:px-2.5"><ShareDial value={share} category="checkin" onChange={(v) => set({ share: v, dialTouched: true })} /></div>
      {share === 'sky' && <p className="mt-2 text-sm font-semibold text-ink">{name} sees a {STATES[state].name} icon over your otter for 12 hours. Nothing else.</p>}
      {share === 'full' && (
        <div className="mt-4 grid gap-4">
          <WishPicker wish={draft.wish} oneThing={draft.oneThing} onWish={(wish) => set({ wish })} onOneThing={(oneThing) => set({ oneThing })} />
          {draft.note.trim() && <Switch label="Leave my line out" value={!draft.includeNote} onChange={(out) => set({ includeNote: !out })} />}
          <div>
            <h3 className="mb-2 font-bold text-ink">What {name} will see</h3>
            <SharedCard shared={buildShared(entryLike(draft, state), who.me.id)} name={who.me.name} label={`What ${name} will see`} />
          </div>
        </div>
      )}
    </Card>
  );
}
