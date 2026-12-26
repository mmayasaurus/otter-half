// The maker's desk: pick a phrase, then spell it in emoji. Shared by /make and the trade (spec 3.2).
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, pulse, sfx, useReducedMotion } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, IconButton, Menu, Sheet, Skeleton, useKeyboardInset } from '@/core/ui';
import type { MenuItem } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, PromptCard } from '@/kits/party-stage-kit';
import { BUDGET, MAX_SPARES, MIN_EMOJI, TRIES } from '../config';
import { categoryLabel, phraseDeck } from '../content/deck';
import { isKey, labelOf } from '../content/keyboard';
import { DESK } from '../content/lines';
import type { DeskHandle } from '../hooks/useDesk';
import { glyphProblems, shifted } from '../logic/compose';
import { shapeOf } from '../logic/guess';
import type { Offer } from '../logic/types';
import { Blanks } from './Blanks';
import { GlyphTray } from './GlyphTray';
import { GlyphView } from './GlyphView';
import { Keyboard } from './Keyboard';
import { OwnPhrase } from './OwnPhrase';
import type { Frame } from './Page';
import { Tries, Worth } from './Pips';

export interface DeskProps {
  desk: DeskHandle;
  frame: Frame;
  /** while the glyph goes out */
  sending: boolean;
  onSend(): void;
  /** put this one down, phrase and all */
  onDiscard?(): void;
}

export function Desk(props: DeskProps) {
  const { desk } = props;
  return desk.draft?.pick && !desk.pickRests ? <Compose key={desk.draft.rid + desk.draft.pick.text} {...props} pick={desk.draft.pick} /> : <Choose {...props} />;
}

function Choose({ desk, frame }: DeskProps) {
  const [writing, setWriting] = useState(false);
  const { status, offers, draft } = desk;
  const own = <OwnPhrase open={writing} onClose={() => setWriting(false)} onUse={desk.own} />;
  const write = <Button variant="secondary" onClick={() => setWriting(true)}>Write your own</Button>;

  if (desk.pickRests) {
    return frame({
      children: <EmptyState icon="🌊" title="That phrase has drifted off. Pick another." body="The next three are on the house."
        action={<Button loading={desk.busy} onClick={() => void desk.redeal(true)}>Three new</Button>} />,
    });
  }
  if (status === 'loading') {
    return frame({
      children: <div className="flex flex-col gap-3" role="status" aria-label="Dealing three phrases">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={128} />)}</div>,
    });
  }
  if (status === 'stuck' || status === 'empty') {
    return frame({
      children: (
        <>
          <EmptyState icon="🕸️" title={status === 'stuck' ? 'The phrases are stuck in the net.' : 'Your comfort settings leave nothing here right now.'}
            body={status === 'stuck' ? undefined : 'A phrase of your own always fits.'}
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                <Button loading={desk.busy} onClick={() => (draft ? void desk.redeal(true) : desk.retry())}>Try again</Button>
                {write}
              </div>
            )} />
          {own}
        </>
      ),
    });
  }
  return frame({
    children: (
      <div className="flex flex-col gap-3">
        <h2 className="text-center font-display text-xl text-ink">Pick a phrase to spell in emoji</h2>
        <ul className="flex flex-col gap-3">
          {offers.map((o, i) => (
            <li key={o.id ?? o.text} className="relative">
              <PromptCard text={o.text} size="md" eyebrow={categoryLabel(o.cat)} note={o.ban?.length ? `Without ${o.ban.join(' ')}` : undefined} />
              <button type="button" data-testid={`offer-${i + 1}`} data-phrase={o.text} aria-label={`${o.text}. ${categoryLabel(o.cat)}, worth ${o.tier}${o.ban?.length ? `, without ${o.ban.map(labelOf).join(', ')}` : ''}`}
                onClick={() => { sfx.play('flip'); haptics.light(); desk.choose(o); }} className="absolute inset-0 rounded-card active:bg-tone-soft/30" />
              {/* beside the category, over the button: three cards fit a small phone this way */}
              <span className="pointer-events-none absolute top-2.5 right-2 flex min-h-11 items-center gap-0.5">
                <Worth value={o.tier} />
                {o.src === 'card' && o.id && <span className="pointer-events-auto"><CardMenu deck={phraseDeck as Deck<unknown>} cardId={o.id} /></span>}
                {o.src === 'bottle' && <span aria-hidden="true" className="px-2 text-2xl">🍾</span>}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-center gap-2">
          {!draft?.rerolled && <Button variant="ghost" loading={desk.busy} onClick={() => void desk.redeal()}>Three new</Button>}
          {write}
        </div>
        <HostLine text={barnacle.pick(draft?.rid ?? 'desk', DESK)} />
        {own}
      </div>
    ),
  });
}

const FULL = "That's the whole budget. Remove one first.";
const BARRED = 'Too easy. Try it sideways.';

function Compose({ desk, frame, sending, onSend, onDiscard, pick }: DeskProps & { pick: Offer }) {
  const partner = usePartner();
  const me = useMe();
  const still = useReducedMotion();
  const kb = useKeyboardInset() > 0;
  const [target, setTarget] = useState<'glyph' | 'spares'>('glyph');
  const [selected, setSelected] = useState<{ row: 'glyph' | 'spares'; at: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const budget = BUDGET[pick.tier];
  const { glyph, spares } = desk;
  const ready = glyphProblems({ pick, glyph, spares }, isKey).length === 0;
  const room = { glyph: budget, spares: MAX_SPARES };
  const lists = { glyph, spares };

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(t);
  }, [note]);

  const place = (e: string): boolean => {
    const list = lists[target];
    if (list.length >= room[target]) {
      setNote(FULL);
      sfx.play('tick', { volume: 0.5 });
      return false;
    }
    desk.compose({ [target]: [...list, e] });
    setSelected(null);
    setNote(null);
    sfx.play('place', { pitch: 1 + list.length * 0.07 });
    haptics.tap();
    if (list.length + 1 === room[target]) sfx.play('tick', { delay: 0.15, volume: 0.5 });
    return true;
  };
  const shift = (by: -1 | 1): void => {
    if (!selected) return;
    const { row, at } = selected;
    desk.compose({ [row]: shifted(lists[row], at, by) });
    setSelected({ row, at: Math.min(lists[row].length - 1, Math.max(0, at + by)) });
    sfx.play('slide', { volume: 0.5 });
  };
  const remove = (): void => {
    if (!selected) return;
    const { row, at } = selected;
    desk.compose({ [row]: lists[row].filter((_, i) => i !== at) });
    setSelected(null);
    sfx.play('pop', { pitch: 0.8, volume: 0.6 });
  };
  const reorder = (row: 'glyph' | 'spares') => (from: number, to: number): void => {
    const list = [...lists[row]];
    const [e] = list.splice(from, 1);
    list.splice(to, 0, e!);
    desk.compose({ [row]: list });
    setSelected(null);
    sfx.play('place', { volume: 0.7 });
  };
  const blank = glyph.length + spares.length === 0;
  const picked = selected ? lists[selected.row][selected.at] : undefined;
  const send = (): void => {
    setPreview(false);
    onSend();
  };
  const items: (MenuItem | false | undefined)[] = [
    blank && { label: 'Back to phrases', onSelect: desk.unpick },
    onDiscard && { label: 'Put this one down', danger: true, onSelect: onDiscard },
  ];
  const menu = items.some(Boolean) ? <Menu label="More" items={items} /> : undefined;

  // the dents glow once when the last one is filled
  const tray = useRef<HTMLDivElement>(null);
  const full = glyph.length === budget;
  const wasFull = useRef(full);
  useEffect(() => {
    if (full && !wasFull.current) pulse(tray.current, { scale: 1.04 });
    wasFull.current = full;
  }, [full]);

  return frame({
    menu,
    fills: true,
    footer: (
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" disabled={!ready || sending} onClick={() => setPreview(true)}>Preview</Button>
        <Button className="flex-[1.6]" disabled={!ready} loading={sending} onClick={send}>Send</Button>
      </div>
    ),
    children: (
      <>
        {/* fills exactly the room between the header and the footer, so the page itself never scrolls */}
        <div className="absolute inset-0 flex flex-col gap-1.5 overflow-y-auto px-4 pt-2.5 pb-1" data-testid="compose">
          <div className="flex min-h-9 flex-none items-center justify-center gap-2">
            <p className="min-w-0 text-center font-display text-lg leading-tight text-ink [overflow-wrap:anywhere]" data-testid="my-phrase">
              {pick.text} <span className="font-body text-sm font-bold whitespace-nowrap text-ink-2">· worth {pick.tier}</span>
            </p>
          </div>
          <motion.div animate={sending && !still ? { y: -140, opacity: 0, rotate: -4 } : { y: 0, opacity: 1, rotate: 0 }} transition={{ duration: 0.38, ease: 'easeIn' }}
            className="flex flex-none justify-center">
            <div ref={tray}><GlyphTray name="Your glyph" list={glyph} room={budget} active={target === 'glyph'} selected={selected?.row === 'glyph' ? selected.at : null}
              onSelect={(at) => { setTarget('glyph'); setSelected(at === null ? null : { row: 'glyph', at }); }} onReorder={reorder('glyph')} onActivate={() => setTarget('glyph')} /></div>
          </motion.div>
          <div className="flex min-h-11 flex-none items-center justify-center gap-1">
            {selected && picked ? (
              <div role="group" aria-label={`Selected: ${labelOf(picked)}`} className="flex items-center gap-1">
                <IconButton label="Move left" icon={ArrowLeft} disabled={selected.at === 0} onClick={() => shift(-1)} />
                <IconButton label="Move right" icon={ArrowRight} disabled={selected.at === lists[selected.row].length - 1} onClick={() => shift(1)} />
                <IconButton label={`Remove ${labelOf(picked)}`} icon={Trash2} onClick={remove} />
              </div>
            ) : note ? <p role="status" className="text-center text-sm font-bold text-ink" data-testid="note">{note}</p> : (
              <p className="text-center text-sm font-bold text-ink-2" data-testid="count">
                {glyph.length >= MIN_EMOJI ? <span className="text-good">✓ Ready</span> : `${MIN_EMOJI} to ${budget} emoji`}
                {pick.ban?.length ? <span> · without {pick.ban.join(' ')}</span> : null}
              </p>
            )}
            {blank && !selected && <Button variant="ghost" size="sm" onClick={desk.unpick}>Back to phrases</Button>}
          </div>
          {!kb && (
            <div className="flex flex-none items-center justify-between gap-2">
              <button type="button" aria-pressed={target === 'spares'} data-testid="spares" onClick={() => { setTarget(target === 'spares' ? 'glyph' : 'spares'); setSelected(null); }}
                className="min-h-11 min-w-0 flex-1 text-left text-xs leading-snug font-semibold text-ink-2">
                <span className="font-extrabold text-ink">Spares.</span> One pops out after each miss.
              </button>
              <GlyphTray compact name="Spares" list={spares} room={MAX_SPARES} active={target === 'spares'} selected={selected?.row === 'spares' ? selected.at : null}
                onSelect={(at) => { setTarget('spares'); setSelected(at === null ? null : { row: 'spares', at }); }} onReorder={reorder('spares')} onActivate={() => setTarget('spares')} />
            </div>
          )}
          <Keyboard ban={pick.ban ?? []} onKey={place} onBarred={() => setNote(BARRED)} />
        </div>
        <Sheet open={preview} onClose={() => setPreview(false)} title={`What ${partner?.name ?? 'your partner'} will see`}
          footer={(
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setPreview(false)}>Keep tinkering</Button>
              <Button className="flex-1" onClick={send}>Looks good, send it</Button>
            </div>
          )}>
          <div className="flex flex-col items-center gap-5 py-2" data-testid="preview">
            <p className="text-sm font-bold text-ink-2">{me.name} made this</p>
            <GlyphView glyph={glyph} />
            <Blanks blanks={shapeOf(pick.text)} />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold text-ink">{categoryLabel(pick.cat)}</span>
              <Worth value={pick.tier} />
              <Tries left={TRIES} of={TRIES} />
            </div>
          </div>
        </Sheet>
      </>
    ),
  });
}
