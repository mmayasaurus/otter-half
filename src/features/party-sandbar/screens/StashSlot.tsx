// One deck's bottles: a spark to start from, the editor, and what I have corked so far (spec 3.5).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { dailySeed, rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { Button, Card, Divider, Screen, Section, Sheet, Skeleton, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards, type BottleSlot, type CustomCard } from '@/kits/party-deck-kit';
import { useAvailableGames } from '@/kits/party-play-kit';
import { sparksFor } from '../model/misc';
import type { Family } from '../model/types';
import { HIDDEN_SLOTS } from '../store/bottles';
import { STASH } from '../strings';
import { dayWord, OfflineChip } from '../ui/common';
import { VirtualList } from '../ui/VirtualList';

/** What a bottle says in one line; some decks have only fields ("tea / coffee"). */
export function bottleLine(card: Pick<CustomCard, 'text' | 'extra'>, slot: BottleSlot): string {
  if (card.text) return card.text;
  return (slot.fields ?? []).map((f) => card.extra?.[f.key]).filter(Boolean).join(' / ');
}

function SparkRow({ deckId, family }: { deckId: string; family: Family | null }) {
  const sparks = useMemo(() => sparksFor(family), [family]);
  const [turn, setTurn] = useState(0);
  const start = useMemo(() => rng(dailySeed(`party-sandbar.spark.${deckId}`)).int(0, sparks.length - 1), [deckId, sparks.length]);
  const spark = sparks[(start + turn) % sparks.length]!;
  return (
    <Card variant="inset">
      <div className="flex items-center gap-3" data-spark={spark.id}>
        <span aria-hidden="true" className="text-2xl">✨</span>
        <p className="min-w-0 flex-1 text-ink" aria-live="polite"><span className="sr-only">{STASH.spark}: </span>{spark.text}</p>
        <Button size="sm" variant="ghost" icon={Shuffle} onClick={() => { haptics.tap(); setTurn((n) => n + 1); }}>{STASH.another}</Button>
      </div>
    </Card>
  );
}

const ROW_H = 72;
const LONG = 30;
type Row = { type: 'found' } | { type: 'card'; card: CustomCard };

function Bottles({ slot, mine, onEdit }: { slot: BottleSlot; mine: CustomCard[]; onEdit: (id: string) => void }) {
  const rows = useMemo((): Row[] => {
    const waiting = mine.filter((c) => c.dealtAt === undefined).sort((a, b) => b.createdAt - a.createdAt);
    const found = mine.filter((c) => c.dealtAt !== undefined).sort((a, b) => b.dealtAt! - a.dealtAt!);
    const card = (c: CustomCard): Row => ({ type: 'card', card: c });
    return [...waiting.map(card), ...(found.length ? [{ type: 'found' } as Row, ...found.map(card)] : [])];
  }, [mine]);
  const height = useCallback((i: number) => (rows[i]?.type === 'found' ? 44 : ROW_H), [rows]);
  const draw = (row: Row) => {
    if (row.type === 'found') return <Divider label={STASH.found} />;
    const { card } = row;
    const line = bottleLine(card, slot);
    const inner = (
      <>
        <span className="line-clamp-2 leading-snug text-ink [overflow-wrap:anywhere]">{line}</span>
        <span className="block text-xs text-ink-2">{card.dealtAt === undefined ? STASH.corked(dayWord(card.createdAt)) : STASH.foundOn(dayWord(card.dealtAt))}</span>
      </>
    );
    const box = 'flex min-h-[4.25rem] w-full flex-col justify-center rounded-control border-2 px-3.5 py-1.5 text-left';
    return card.dealtAt === undefined
      ? <button type="button" data-bottle="waiting" aria-label={STASH.editA11y(line)} onClick={() => onEdit(card.id)} className={`${box} border-line bg-surface`}>{inner}</button>
      : <div data-bottle="found" className={`${box} border-transparent bg-surface-2`}>{inner}</div>;
  };
  if (rows.length === 0) return <p className="text-ink-2">{STASH.mineEmpty}</p>;
  if (rows.length > LONG) {
    return <VirtualList label={STASH.mineHeading} count={rows.length} heightOf={height} keyOf={(i) => { const r = rows[i]!; return r.type === 'card' ? r.card.id : r.type; }} renderRow={(i) => draw(rows[i]!)} />;
  }
  return <ul className="flex flex-col gap-1.5">{rows.map((r) => <li key={r.type === 'card' ? r.card.id : r.type}>{draw(r)}</li>)}</ul>;
}

function Slot({ slot, family, game }: { slot: BottleSlot; family: Family; game: string }) {
  const { mine, remove } = useCustomCards(slot.deckId);
  const [editing, setEditing] = useState<string | null>(null);
  const waiting = mine.filter((c) => c.dealtAt === undefined).length;
  const edited = editing ? mine.find((c) => c.id === editing) : undefined;
  const editable = edited !== undefined && edited.dealtAt === undefined;
  useEffect(() => { if (editing && !editable) setEditing(null); }, [editing, editable]); // found in play while the sheet was open

  const tip = async () => {
    if (!editing) return;
    const id = editing;
    if (!await confirmDialog({ title: STASH.tipConfirm, confirmLabel: STASH.tipYes, cancelLabel: STASH.tipNo, danger: true })) return;
    setEditing(null);
    await remove(id);
    sfx.play('splash', { volume: 0.6 });
    toast(STASH.tipped);
  };
  return (
    <Screen title={slot.label} subtitle={game} headerExtra={<OfflineChip />}>
      <SparkRow deckId={slot.deckId} family={family} />
      {/* clipped: a corked bottle drifts out of the side of the card, not of the screen */}
      <div className="mt-4"><Card className="overflow-x-clip"><BottleEditor slot={slot} onSaved={() => { sfx.play('splash', { volume: 0.7 }); haptics.light(); }} /></Card></div>
      <Section className="mt-6" title={STASH.mineHeading} data-section="mine" data-waiting={waiting}
        description={mine.length > 0 ? STASH.tally(waiting, mine.length - waiting) : undefined}>
        <Bottles slot={slot} mine={mine} onEdit={setEditing} />
      </Section>
      <Sheet open={editable} onClose={() => setEditing(null)} title={STASH.editSheet}>
        {editing && (
          <div className="flex flex-col gap-3 pb-2" data-edit-bottle="">
            <BottleEditor slot={slot} editId={editing} onSaved={() => setEditing(null)} />
            <Button block variant="ghost" onClick={() => void tip()}>{STASH.tip}</Button>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}

export function StashSlot({ deckId }: { deckId: string }) {
  const nav = useNav();
  const { loading } = useFeatures();
  const games = useAvailableGames();
  const slot = HIDDEN_SLOTS.has(deckId) ? undefined : bottleSlot(deckId);
  const game = slot && games.find((g) => g.id === slot.moduleId);
  const lost = !loading && !game;
  useEffect(() => { if (lost) nav.go('/stash', { replace: true }); }, [lost, nav]);
  if (!slot || !game) return <Screen title={STASH.title}>{loading && <Skeleton className="h-40 rounded-card" />}</Screen>;
  return <Slot key={deckId} slot={slot} family={game.family} game={game.title} />;
}
