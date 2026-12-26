// "We made this up": a new idea of our own, or a change to one (spec 3.10).
import { useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { Button, ChipGroup, confirmDialog, EmojiPicker, Screen, Select, Sheet, Stack, Switch, TextArea, TextField, toast } from '@/core/ui';
import { OfflineLine } from '../components/bits';
import { StampSheet, type StampTarget } from '../components/StampSheet';
import { CATEGORY, COST, ENERGY, LENGTH, PLACE } from '../copy';
import { useDates } from '../context';
import { planIdFor } from '../logic/pile';
import { LIMIT, removeCustom, saveCustom, type CustomInput } from '../store';
import { DECK_CATEGORIES, type Category } from '../types';

const optionsOf = <K extends string>(labels: Record<K, string>): { value: K; label: string }[] => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
const KINDS = [{ value: 'ours', label: 'Made up' }, ...DECK_CATEGORIES.map((c) => ({ value: c as string, label: CATEGORY[c].label }))];
const BLANK: CustomInput = { title: '', how: '', emoji: '✨', place: 'home', cost: 'free', len: 'evening', energy: 'low', apart: false, cat: 'ours' };

export function NewIdea({ cardId, stamping }: { cardId?: string; stamping: boolean }): ReactElement {
  const { ctx } = useDates();
  const nav = useNav();
  const [form, setForm] = useState<CustomInput>(() => {
    const doc = cardId ? ctx.custom.get(cardId) : undefined;
    return doc ? { title: doc.title, how: doc.how ?? '', emoji: doc.emoji, place: doc.place, cost: doc.cost, len: doc.len, energy: doc.energy, apart: doc.apart, cat: doc.cat } : BLANK;
  });
  const [tried, setTried] = useState(false);
  const [picking, setPicking] = useState(false);
  const [target, setTarget] = useState<StampTarget | null>(null);
  const put = <K extends keyof CustomInput>(key: K, value: CustomInput[K]): void => setForm((f) => ({ ...f, [key]: value }));
  const title = form.title.trim();

  const save = (): void => {
    setTried(true);
    if (title.length < 2) return;
    const id = saveCustom(form, cardId);
    sfx.play('pop');
    haptics.light();
    if (stamping) {
      setTarget({ planId: planIdFor(id, ctx.done), idea: { id, title, emoji: form.emoji, cat: form.cat } });
      return;
    }
    toast(cardId ? 'Saved.' : 'In the Yes pile, for both of you.', { icon: form.emoji });
    nav.go(cardId ? `/idea/${id}` : '/pile', { replace: true });
  };
  const remove = async (): Promise<void> => {
    if (!cardId || !(await confirmDialog({ title: `Remove '${title}'?`, body: 'It leaves the pile for both of you. Stamps you already made stay.', confirmLabel: 'Remove', danger: true }))) return;
    removeCustom(cardId);
    nav.go('/pile', { replace: true });
  };
  return (
    <Screen title={cardId ? 'Edit this idea' : 'We made this up'} subtitle={cardId ? undefined : stamping ? 'Something you already did' : "Anything goes. It's your pile."}
      footer={<Button block onClick={save}>{cardId ? 'Save' : stamping ? 'Next: stamp it' : 'Into the Yes pile'}</Button>}>
      <OfflineLine />
      <Stack gap={5}>
        <div className="flex items-start gap-3">
          <button type="button" aria-label={`Emoji: ${form.emoji}. Change it`} onClick={() => setPicking(true)}
            className="mt-6 grid size-13 shrink-0 place-items-center rounded-control border border-dashed border-line-strong bg-surface text-3xl transition-transform duration-150 active:scale-95">{form.emoji}</button>
          <div className="min-w-0 flex-1">
            <TextField label="What is it?" value={form.title} onChange={(v) => put('title', v)} maxLength={LIMIT.title} placeholder="Balcony picnic" onSubmit={save}
              error={tried && title.length < 2 ? 'Give it a name first.' : undefined} />
          </div>
        </div>
        <TextArea label="How does it go?" optional value={form.how ?? ''} onChange={(v) => put('how', v)} maxLength={LIMIT.how} minRows={2} />
        <ChipGroup label="Where" options={optionsOf(PLACE)} value={form.place} onChange={(v) => put('place', v)} />
        <ChipGroup label="Cost" options={optionsOf(COST)} value={form.cost} onChange={(v) => put('cost', v)} />
        <ChipGroup label="Length" options={optionsOf(LENGTH)} value={form.len} onChange={(v) => put('len', v)} />
        <ChipGroup label="Energy" options={optionsOf(ENERGY)} value={form.energy} onChange={(v) => put('energy', v)} />
        <Switch label="Works from afar" value={form.apart} onChange={(v) => put('apart', v)} />
        <Select label="Kind" hint="Decides the look of its stamp." options={KINDS} value={form.cat} onChange={(v) => put('cat', v as Category)} />
        {cardId && <Button variant="ghost" onClick={() => void remove()}>Remove this idea</Button>}
      </Stack>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Pick an emoji" size="half">
        <EmojiPicker label="Emoji" value={form.emoji} onChange={(v) => { put('emoji', v); setPicking(false); }} />
      </Sheet>
      <StampSheet target={target} onDone={(id) => nav.go(`/done/${id}`, { replace: true })}
        onClose={() => { if (target) nav.go(ctx.done.has(target.planId) ? '/passport' : `/idea/${target.idea.id}`, { replace: true }); setTarget(null); }} />
    </Screen>
  );
}
