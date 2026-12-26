// The options of a pick: chips to switch on and off, a field to add your own, and decks to deal from.
import { useRef, useState, type Dispatch, type ReactElement, type SetStateAction } from 'react';
import { Check, Ellipsis, Layers, Shuffle } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { newId } from '@/core/sdk';
import { Button, ListRow, Menu, Sheet, Stack, TextField, cx, toast } from '@/core/ui';
import { DECKS } from '../content/meta';
import { hideCard, showCard } from '../data';
import { useDealer, useSpaceId } from '../hooks';
import { addChips, addTyped, chipKey, countOn, dealDeck, removeChip, swapHandful, toggleChip, type Chip } from '../logic/form';
import { HANDFUL, OPTIONS_MAX, POOL_MAX } from '../types';

export function OptionField({ pool, setPool, deckId, onDeck, handSize = HANDFUL }: {
  pool: Chip[]; setPool: Dispatch<SetStateAction<Chip[]>>;
  /** the deck Shuffle deals from */ deckId?: string; onDeck?(id: string): void; handSize?: number;
}): ReactElement {
  const dealer = useDealer();
  const space = useSpaceId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [shaking, setShaking] = useState(0);
  const [picking, setPicking] = useState(false);
  const [deal, setDeal] = useState(0); // counts handfuls: chips of a new one turn over
  const field = useRef<HTMLInputElement>(null);

  const add = (): void => {
    if (!text.trim()) return;
    const r = addTyped(pool, text);
    setPool(r.pool);
    if (r.added > 0) {
      sfx.play('pop', { volume: 0.6 });
      haptics.tap();
      setText('');
      setError(r.full ? "Sixteen's plenty. The extra ones wait, switched off." : undefined);
    } else {
      setShaking((n) => n + 1);
      setError(pool.length >= POOL_MAX ? "That's a hundred. Take one out first." : 'Already in there');
    }
    field.current?.focus();
  };
  const toggle = (key: string): void => {
    const next = toggleChip(pool, key);
    if (!next) return void toast("Sixteen's plenty. Swap one out?", { icon: '🦦', key: 'us-picks.sixteen' });
    haptics.tap();
    setPool(next);
  };
  const dealFrom = (id: string, fresh: boolean): void => {
    const deck = dealer?.decks.find((d) => d.id === id);
    if (!deck || !dealer) return;
    const shown = new Set(pool.flatMap((c) => (c.src ? [c.src] : [])));
    const hand = dealDeck(deck, handSize, `${space}:${id}:${newId()}`, dealer, shown);
    sfx.play(fresh ? 'flip' : 'pop');
    haptics.light();
    setDeal((n) => n + 1);
    setPool(fresh ? swapHandful(pool, hand) : addChips(pool, hand.map((c) => ({ title: c.title, emoji: c.emoji, src: c.id }))));
    onDeck?.(id);
  };
  const hide = (chip: Chip): void => {
    const id = chip.src;
    if (!id) return;
    hideCard(id);
    setPool((now) => removeChip(now, chipKey(chip)));
    toast(`"${chip.title}" won't be dealt again.`, { icon: '🙈', action: { label: 'Undo', onClick: () => { showCard(id); setPool((now) => addChips(now, [chip])); } } });
  };
  const on = countOn(pool);
  const canShuffle = deckId !== undefined && pool.some((c) => c.src);

  return (
    <Stack gap={3}>
      {pool.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Options">
          {pool.map((c, i) => (
            <li key={`${deal}:${chipKey(c)}`} className={cx('max-w-full', deal > 0 && c.src ? 'up-flip' : 'up-pop')} style={{ '--i': i } as React.CSSProperties}>
              <span className="up-chip" data-on={c.on || undefined}>
                <button type="button" aria-pressed={c.on} onClick={() => toggle(chipKey(c))}>
                  {c.on ? <Check size={16} strokeWidth={3.2} aria-hidden="true" className="shrink-0 text-primary" /> : <span aria-hidden="true" className="size-3 shrink-0 rounded-pill border-2 border-line-strong" />}
                  {c.emoji && <span aria-hidden="true">{c.emoji}</span>}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.title}</span>
                </button>
                <Menu label={`More for ${c.title}`} trigger={(p) => <button type="button" aria-label={`More for ${c.title}`} {...p}><Ellipsis size={18} aria-hidden="true" /></button>}
                  items={[
                    { label: 'Remove', onSelect: () => setPool((now) => removeChip(now, chipKey(c))) },
                    !!c.src && { label: 'Hide from our decks', onSelect: () => hide(c) },
                  ]} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className={cx('flex items-end gap-2', shaking > 0 && 'up-shake')} key={shaking}>
        <div className="min-w-0 flex-1">
          <TextField ref={field} autoFocus={shaking > 0} label="Add an option" value={text} maxLength={400} enterKeyHint="done"
            onChange={(v) => { setText(v); setError(undefined); }} onSubmit={add} placeholder="Leftovers, again" />
        </div>
        <Button variant="secondary" disabled={!text.trim()} onClick={add}>Add</Button>
      </div>
      {error && <p className="-mt-1 text-sm font-semibold text-ink-2" role="status">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" icon={Layers} onClick={() => setPicking(true)}>Deal from a deck</Button>
        {canShuffle && <Button variant="ghost" size="sm" icon={Shuffle} disabled={!dealer} onClick={() => dealFrom(deckId, true)}>Shuffle</Button>}
      </div>
      <p className="sr-only" aria-live="polite">{`${on} in, at most ${OPTIONS_MAX}`}</p>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Deal from a deck">
        <Stack gap={1}>
          {DECKS.map((d) => (
            <ListRow key={d.id} leading={d.emoji} title={d.title} subtitle={d.question} onClick={() => { setPicking(false); dealFrom(d.id, false); }} />
          ))}
        </Stack>
      </Sheet>
    </Stack>
  );
}
