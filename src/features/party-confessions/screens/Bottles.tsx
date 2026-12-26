// Write a card of your own and set it adrift (spec 3.7). The partner only ever learns that some exist.
import { useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, Screen, Section, SegmentedControl, Stack, TextField, confirmDialog, formatDay, toast } from '@/core/ui';
import { useCustomCards } from '@/kits/party-deck-kit';
import type { CustomCard } from '@/kits/party-deck-kit';
import { PromptCard } from '@/kits/party-stage-kit';
import { BOTTLE_MAX, NEVER_DECK_ID, WHICH_DECK_ID } from '../config';
import { usePair } from '../hooks/usePair';
import { cleanBottleText } from '../logic/bottle';
import { len } from '../logic/text';
import type { DeckKey } from '../logic/types';

const STEM: Record<DeckKey, string> = { which: 'Which of us would…', never: 'Never have I otter…' };
const HOLDER: Record<DeckKey, string> = { which: '…forget where the car is parked', never: '…sung to a houseplant' };
const DECK_OPTIONS = [{ value: 'which', label: 'Which Otter?' }, { value: 'never', label: 'Never Have I Otter' }] as const;
/** The deck kit's own minimum for a bottle. */
const MIN = 3;

export function Bottles({ deck }: { deck: DeckKey }) {
  const nav = useNav();
  const { other } = usePair();
  const { mine, partnerWaiting, add, update, remove } = useCustomCards(deck === 'which' ? WHICH_DECK_ID : NEVER_DECK_ID);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<CustomCard | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const clean = cleanBottleText(text, deck);
  const ok = len(clean) >= MIN;

  const save = async (): Promise<void> => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      if (editing) await update(editing.id, clean); else await add(clean, { sealed: true });
      sfx.play('splash');
      toast(editing ? 'Corked again.' : "Corked. It'll drift in one day.");
      setText('');
      setEditing(null);
    } catch (err) {
      console.warn('[party-confessions] bottle', err);
      toast(err instanceof RangeError && err.message.includes('many') ? 'That is a full crate. Uncork one first.' : 'That one would not cork. Try once more.', { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const uncork = async (c: CustomCard): Promise<void> => {
    if (!await confirmDialog({ title: 'Uncork this one?', body: 'It leaves the water. Stacks that already hold it let it swim by.', confirmLabel: 'Uncork', cancelLabel: 'Leave it' })) return;
    await remove(c.id);
    if (editing?.id === c.id) { setEditing(null); setText(''); }
    toast('Uncorked.');
  };
  const newest = [...mine].sort((x, y) => y.createdAt - x.createdAt);

  return (
    <Screen title="Bottles" subtitle="Your own cards" back={() => nav.back()}>
      <Stack gap={4}>
        <SegmentedControl label="Deck" options={DECK_OPTIONS} value={deck}
          onChange={(d) => { setText(''); setEditing(null); nav.go(`/bottles?deck=${d}`, { replace: true }); }} />
        <p className="leading-snug text-ink-2">Yours turns up unsigned among the other cards, and only says who wrote it once you have both answered.</p>
        <div ref={form}>
          <TextField label={STEM[deck]} value={text} onChange={setText} maxLength={BOTTLE_MAX + 40} placeholder={HOLDER[deck]} onSubmit={() => void save()}
            hint={len(clean) > BOTTLE_MAX - 20 ? `${BOTTLE_MAX - len(clean)} letters left` : undefined} />
        </div>
        {ok ? <PromptCard size="md" eyebrow={STEM[deck]} text={deck === 'which' ? `${clean}?` : `…${clean}`} /> : null}
        <div>
          <Button size="lg" block disabled={!ok} loading={busy} onClick={() => void save()}>{editing ? 'Cork it again' : 'Seal it in a bottle'}</Button>
          {editing ? <Button variant="ghost" block className="mt-1" onClick={() => { setEditing(null); setText(''); }}>Leave it as it was</Button> : null}
        </div>
      </Stack>
      <Section title="My bottles">
        {partnerWaiting > 0 ? <p className="mb-3 text-[0.9375rem] text-ink-2">Some from {other.name} are out there too.</p> : null}
        {newest.length === 0 ? <EmptyState compact icon="🍾" title="No bottles yet" body="Write the one you already know the answer to." /> : (
          <Card padded={false}>
            <ul>
              {newest.map((c) => (
                <li key={c.id} className="border-t border-line px-4 py-3 first:border-t-0">
                  <p className="font-semibold leading-snug [overflow-wrap:anywhere]">…{c.text}</p>
                  <div className="mt-0.5 flex min-h-11 flex-wrap items-center gap-x-1">
                    <span className="flex-1 text-sm text-ink-2">{c.dealtAt ? `washed up ${formatDay(c.dealtAt)}` : 'adrift'}</span>
                    {c.dealtAt ? null : (
                      <>
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setEditing(c); setText(c.text); form.current?.scrollIntoView({ block: 'center' }); }}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => void uncork(c)}>Uncork</Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Section>
    </Screen>
  );
}
