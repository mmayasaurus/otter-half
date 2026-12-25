import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, EllipsisVertical, Flag, Heart, Pencil, Trash2, Waves } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, ChipGroup, IconButton, Menu, Sheet, confirmDialog, toast } from '@/core/ui';
import { bottleSlot } from '../bottleSlots';
import { UNDO_MS } from '../constants';
import { bottleDocId, isBottleId, isWildId } from '../logic/custom';
import { wildcardDeck } from '../packs';
import { useRuntime } from '../runtime';
import type { FlagReason } from '../store/flags';
import type { Deck, MemberId } from '../types';
import { useCustomCards } from '../useCustomCards';
import { useDeckAndEngine } from '../useDeck';
import { BottleEditor } from './BottleEditor';
import { BoatGlyph } from './glyphs';
import './deck.css';

const REASONS: { value: FlagReason; label: string }[] = [
  { value: 'wrong', label: 'Has a mistake' },
  { value: 'assumes', label: 'Assumes something about us' },
  { value: 'dull', label: 'Just dull' },
];

type Gesture = 'heart' | 'ours' | 'save';

/** The three dots on a card: heart, save for later, not for us, something's off; edit and remove on my bottles. */
export function CardMenu({ deck, cardId, authorId, onRetired }: {
  deck: Deck<unknown>; cardId: string; authorId?: MemberId; onRetired?: () => void;
}) {
  const rt = useRuntime();
  // Wildcards keep their marks in the wildcard deck, whichever game they turned up in.
  const { handle, engine } = useDeckAndEngine(rt, isWildId(cardId) ? wildcardDeck as Deck<unknown> : deck);
  const { mine, remove } = useCustomCards(deck.def.id);
  const [noting, setNoting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [why, setWhy] = useState<FlagReason | null>(null);
  const [gesture, setGesture] = useState<{ kind: Gesture; n: number } | null>(null);
  const show = (kind: Gesture) => setGesture((g) => ({ kind, n: (g?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!gesture) return;
    const timer = setTimeout(() => setGesture(null), 750);
    return () => clearTimeout(timer);
  }, [gesture]);

  const isBottle = authorId !== undefined || isBottleId(cardId);
  const isMine = isBottle && (authorId === undefined ? mine.some((c) => c.id === bottleDocId(cardId)) : authorId === rt.me?.id);
  const slot = bottleSlot(deck.def.id);
  const hearted = handle.hearts.mine.has(cardId);
  const saved = handle.saved.has(cardId);
  const inOurs = () => {
    const members = [rt.me?.id, rt.partner?.id].filter((id): id is string => id !== undefined);
    return engine?.isOurs(cardId, members) ?? false;
  };

  const heart = () => {
    void handle.heart(cardId, !hearted);
    if (hearted) { haptics.tap(); return; }
    if (inOurs()) { // writes show at once, so this already counts my new heart
      show('ours');
      sfx.play('match');
      haptics.success();
      toast("That one's in your Ours pile.", { icon: Heart });
    } else {
      show('heart');
      sfx.play('pop');
      haptics.light();
    }
  };
  const save = () => {
    void handle.saveForLater(cardId, !saved);
    haptics.tap();
    if (saved) return;
    show('save');
    sfx.play('place');
    toast('Saved for later.', { icon: Bookmark });
  };
  const retire = () => {
    void handle.retire(cardId);
    sfx.play('whoosh');
    toast('Gone. Plenty more in the sea.', {
      icon: <BoatLeaves />, duration: UNDO_MS, key: `retire-${cardId}`,
      action: { label: 'Undo', onClick: () => { void engine?.retire(cardId, false); } },
    });
    onRetired?.();
  };
  const askRetire = async () => {
    if (await confirmDialog({
      title: 'Retire this card?', body: "It won't be dealt again for either of you. No one is told who chose.",
      confirmLabel: 'Retire it', cancelLabel: 'Keep it', icon: <BoatGlyph />,
    })) retire();
  };
  const note = (alsoRetire: boolean) => {
    if (!why) return;
    handle.flag(cardId, why);
    setNoting(false);
    setWhy(null);
    toast('Noted on this phone.');
    if (alsoRetire) retire();
  };
  const askRemove = async () => {
    if (await confirmDialog({
      title: 'Remove this bottle?', body: 'It leaves the deck for both of you. Rounds you have already played will show it as resting.',
      confirmLabel: 'Remove it', cancelLabel: 'Keep it', danger: true,
    })) {
      await remove(bottleDocId(cardId));
      toast('Bottle removed.');
      onRetired?.();
    }
  };

  return (
    // Menus and sheets render elsewhere on the page, but their taps still bubble here first: keep them off the card.
    <span className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <Menu label="Card options" items={[
        { label: hearted ? 'Hearted' : 'Heart', icon: <Heart fill={hearted ? 'currentColor' : 'none'} />, onSelect: heart },
        { label: saved ? 'Saved' : 'Save for later', icon: <Bookmark fill={saved ? 'currentColor' : 'none'} />, onSelect: save },
        (!isBottle || isMine) && 'divider',
        !isBottle && { label: 'Not for us', icon: Waves, onSelect: () => { void askRetire(); } },
        !isBottle && { label: "Something's off", icon: Flag, onSelect: () => setNoting(true) },
        isMine && slot && { label: 'Edit', icon: Pencil, onSelect: () => setEditing(true) },
        isMine && { label: 'Remove', icon: Trash2, danger: true, onSelect: () => { void askRemove(); } },
      ]}
        trigger={(p) => <IconButton {...p} label="Card options" icon={EllipsisVertical} disabled={handle.status === 'loading'} />} />
      <GestureMark gesture={gesture} />

      <Sheet open={noting} onClose={() => setNoting(false)} title="What's off about this card?"
        description="A note for the next tidy-up of the deck. It stays on this phone."
        footer={
          <div className="flex flex-col gap-2">
            <Button block disabled={!why} onClick={() => note(true)}>Note it and retire the card</Button>
            <Button block variant="secondary" disabled={!why} onClick={() => note(false)}>Just note it</Button>
          </div>
        }>
        <ChipGroup label="What's off" hideLabel options={REASONS} value={why} onChange={(v) => setWhy(v as FlagReason)} />
      </Sheet>
      {slot && (
        <Sheet open={editing} onClose={() => setEditing(false)} label="Edit your bottle">
          <BottleEditor slot={slot} editId={bottleDocId(cardId)} onSaved={() => setEditing(false)} />
        </Sheet>
      )}
    </span>
  );
}

/** The boat sails off the toast and leaves the water behind. */
function BoatLeaves() {
  return (
    <span className="grid place-items-center *:col-start-1 *:row-start-1">
      <Waves size={18} aria-hidden className="dk-wake" />
      <span className="dk-sail"><BoatGlyph /></span>
    </span>
  );
}

/** A small mark over the button once the menu has closed: a heart that pops, two that meet, a card tucked away. */
function GestureMark({ gesture }: { gesture: { kind: Gesture; n: number } | null }) {
  const reduced = useReducedMotion();
  const heart = <Heart size={22} fill="currentColor" strokeWidth={2} />;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center text-accent">
      <AnimatePresence>
        {gesture && (
          <motion.span key={gesture.n} className="col-start-1 row-start-1 grid size-9 place-items-center rounded-full bg-surface"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0.15 : 0.08 }}>
            {gesture.kind === 'save' ? (
              <motion.span className="text-tone" initial={{ y: reduced ? 0 : -14 }} animate={{ y: 0 }} transition={{ duration: 0.3 }}>
                <Bookmark size={22} fill="currentColor" />
              </motion.span>
            ) : gesture.kind === 'heart' ? (
              <motion.span initial={{ scale: 1 }} animate={reduced ? undefined : { scale: [1, 1.3, 1] }} transition={{ duration: 0.18 }}>{heart}</motion.span>
            ) : (
              [-1, 1].map((side) => (
                <motion.span key={side} className="col-start-1 row-start-1" initial={{ x: reduced ? 0 : side * 22, scale: 0.7 }}
                  animate={{ x: 0, scale: reduced ? 1 : [0.7, 0.8, 1.25, 1] }} transition={{ duration: 0.45 }}>{heart}</motion.span>
              ))
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
