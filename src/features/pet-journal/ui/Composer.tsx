// The writing screen behind every kind of page: the fields differ, the tags, the draft and the button do not.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useMe } from '@/core/sdk';
import { Button, Screen, Stack, TextArea, TextField, toast } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import type { DraftBox } from '../drafts';
import { hasText } from '../logic/pages';
import type { Draft } from '../logic/pages';
import { LIMITS } from '../types';
import type { Prompt } from '../types';
import { LineFields } from './LineFields';
import { SORRY } from './ReplyTray';
import { ShelfMark } from './ShelfGlyph';
import { TagPicker } from './TagPicker';

export type Form = { kind: 'prompt'; ask: string; shelf: Prompt['shelf'] | undefined; leads: readonly string[] } | { kind: 'free'; opener: string } | { kind: 'one' };

export function Composer({ title, form, box, saveLabel, onSave, onAnother }: {
  title: string; form: Form; box: DraftBox<Draft>; saveLabel: string;
  /** resolves once the words are safe; the draft is forgotten only then */
  onSave(draft: Draft): Promise<void>;
  onAnother?(): void;
}): ReactNode {
  const me = useMe();
  const d = box.value;
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const patch = (next: Partial<Draft>): void => box.set((cur) => ({ ...cur, ...next }));
  const setLine = (i: number, text: string): void => box.set((cur) => ({ ...cur, lines: cur.lines.map((l, j) => (j === i ? text : l)) }));
  const save = async (): Promise<void> => {
    if (busy || !hasText(d)) return;
    setBusy(true);
    try {
      await onSave(d);
    } catch (error) {
      console.warn('[pet-journal] save', error);
      toast(SORRY, { tone: 'warn' });
      setBusy(false);
    }
  };
  const moreOpen = more || Boolean(d.more);

  return (
    <Screen title={title} footer={<Button block size="lg" disabled={!hasText(d) || !box.ready} loading={busy} onClick={() => void save()}>{saveLabel}</Button>}>
      <Stack gap={4}>
        {form.kind === 'prompt' && (
          <div className="flex items-start gap-3">
            {form.shelf && <ShelfMark shelf={form.shelf} size={40} />}
            <h2 className="min-w-0 flex-1 wrap-anywhere font-display text-2xl font-semibold leading-tight text-ink">{form.ask}</h2>
          </div>
        )}
        {form.kind === 'prompt' && (
          <LineFields lines={d.lines} leads={form.leads} onChange={setLine}
            labels={d.lines.map((_, i) => ({ text: d.lines.length === 1 ? form.ask : `${form.ask} Line ${i + 1} of ${d.lines.length}`, hidden: true }))} />
        )}
        {form.kind === 'one' && (
          <div className="flex justify-center rounded-card bg-cove-soft pt-2"><Otter memberId={me.id} pose="write" face="content" size={104} animate label="Your otter, pen in paw" /></div>
        )}
        {form.kind === 'one' && (
          <LineFields lines={d.lines} leads={['Small counts…', 'It mattered because…']} onChange={setLine} max={LIMITS.one} countFrom={120}
            labels={[{ text: 'One good thing from today.' }, { text: 'Because…', optional: true }]} />
        )}
        {form.kind === 'free' && (
          <>
            <TextField label="Title" optional value={d.title} onChange={(title) => patch({ title })} maxLength={LIMITS.title} autoComplete="off" enterKeyHint="next" />
            <TextArea label="Your page" value={d.more} onChange={(text) => patch({ more: text })} placeholder={form.opener} minRows={7} maxRows={22}
              maxLength={LIMITS.body} showCount={d.more.length >= LIMITS.bodyCountFrom} autoComplete="off" />
          </>
        )}
        {form.kind === 'prompt' && (moreOpen
          ? <TextArea label="And there’s more" value={d.more} onChange={(text) => patch({ more: text })} minRows={3} maxRows={14} maxLength={LIMITS.more} showCount={d.more.length > LIMITS.more - 300} autoComplete="off" autoFocus={more} />
          : null)}
        <div className="flex flex-wrap items-center gap-x-3">
          {form.kind === 'prompt' && !moreOpen && <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setMore(true)}>There’s more</Button>}
          {onAnother && <Button variant="ghost" size="sm" className={moreOpen ? '-ml-2' : ''} onClick={onAnother}>A different question</Button>}
        </div>
        {box.ready && form.kind !== 'one' && <TagPicker value={d.tags} onChange={(tags) => patch({ tags })} />}
        <p className="text-sm text-ink-2">Saved for you alone. Handing it over is a separate step.</p>
      </Stack>
    </Screen>
  );
}
