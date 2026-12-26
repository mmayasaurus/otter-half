// A piece you can hold: face-down glass, the turn, and the words behind it (spec 3.2). Used by the reveal
// sheet, the pour and the mosaic.
import { useMemo, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { db, now, type Json } from '@/core/sdk';
import { day } from '@/core/services';
import { Avatar, Button, Chip, cx, formatDay, IconButton, OtterAvatar } from '@/core/ui';
import {
  CARE_CURRENTS, keep, postComment, ReactionRow, RefChip, ThreadButton, unkeep, useThread, type ThanksView,
} from '@/kits/us-common-kit';
import { KEPT, memberOf, nameOf, useJar, type JarState, type KeptDoc } from './context';
import { COPY } from './content/copy';
import { REPLIES } from './content/replies';
import { Glass } from './Glass';
import { toneOf } from './glass';
import { flat, PART_KEYS } from './pieces';
import { noteRef } from './refs';

export const PALETTE = ['❤️', '🥹', '🫶', '😂', '✨', '🦦'];

/** Plain writes only fail for input that can never be valid; say so where a developer will see it. */
export const background = (what: string, work: Promise<unknown>): void => {
  work.catch((error: unknown) => console.error(`us-jar: ${what} failed`, error));
};

export const writtenOn = (t: Pick<ThanksView, 'at'>): string => formatDay(day.key(t.at), now());

/** "Thank-you from Robin to Sam, written Monday, Carried" */
export function pieceLabel(jar: JarState, t: ThanksView): string {
  const from = memberOf(jar, t.from)?.name ?? 'your partner';
  const to = memberOf(jar, t.to)?.name ?? 'your partner';
  const what = t.kind === 'stamp' ? 'Chip' : 'Thank-you';
  return [`${what} from ${from} to ${to}`, `written ${writtenOn(t)}`, t.current ? CARE_CURRENTS[t.current].label : ''].filter(Boolean).join(', ');
}

/** What is read out when a piece turns over. */
export function spokenText(jar: JarState, t: ThanksView): string {
  const giver = memberOf(jar, t.from)?.name ?? 'your partner';
  return t.kind === 'stamp' ? `${giver} saw that: ${t.about?.title ?? ''}` : `From ${giver}: ${flat(t)}`;
}

export function toggleKept(jar: JarState, t: ThanksView): void {
  if (jar.kept.has(t.id)) {
    background('letting go of a favourite', db.del(KEPT, t.id));
    background('taking a letter out of the scrapbook', unkeep(noteRef(t.id)));
    return;
  }
  const doc: KeptDoc = { by: jar.me.id, at: now() };
  background('keeping a favourite', db.set(KEPT, t.id, doc as unknown as Json));
  background('keeping a letter', Promise.resolve(keep({
    kind: 'letter', day: day.key(t.at), title: `A thank-you from ${memberOf(jar, t.from)?.name ?? 'your partner'}`, body: flat(t), by: t.from, source: noteRef(t.id),
  })));
  sfx.play('pop');
  haptics.light();
}

/** Two faces of one thing. The turn is a flip on the upright axis, or a cross-fade with reduced motion. */
export function Turnable({ up, down, face }: { up: boolean; down: ReactNode; face: ReactNode }): ReactElement {
  const reduced = useReducedMotion();
  const edge = reduced ? { opacity: 0 } : { rotateY: 90, opacity: 0.6 };
  return (
    <div style={{ perspective: 900 }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={up ? 'up' : 'down'}
          initial={reduced ? { opacity: 0 } : { rotateY: -90, opacity: 0.6 }}
          animate={reduced ? { opacity: 1 } : { rotateY: 0, opacity: 1 }}
          exit={edge}
          transition={{ duration: reduced ? 0.06 : 0.16, ease: up ? 'easeOut' : 'easeIn' }}
        >
          {up ? face : down}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const GLINTS = [[-46, -34], [44, -40], [-40, 36], [48, 30]] as const;

function Glints(): ReactElement {
  return (
    <>
      {GLINTS.map(([x, y]) => (
        <span key={`${x}`} aria-hidden="true" className="usj-glint" style={{ '--gx': `${x}px`, '--gy': `${y}px` } as CSSProperties} />
      ))}
    </>
  );
}

/** Frosted glass on a soft glow. */
export function FaceDown({ t, size = 120 }: { t: ThanksView; size?: number }): ReactElement {
  return (
    <span className="relative grid place-items-center">
      <span aria-hidden="true" className="absolute rounded-pill bg-cove-soft blur-xl" style={{ width: size * 1.15, height: size * 1.15 }} />
      <Glass seed={t.id} size={size} frosted chip={t.kind === 'stamp'} className="usj-breathe relative" />
    </span>
  );
}

/** The words, for anyone who may read them. `fresh` floods the colour in, once. */
export function FaceUp({ t, size = 96, fresh = false }: { t: ThanksView; size?: number; fresh?: boolean }): ReactElement {
  const jar = useJar();
  const giver = memberOf(jar, t.from);
  const mine = t.to === jar.me.id;
  const current = t.current ? CARE_CURRENTS[t.current] : undefined;
  const stamp = t.kind === 'stamp';
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="relative grid place-items-center">
        <Glass seed={t.id} tone={toneOf(t)} size={size} chip={stamp} flood={fresh} />
        {fresh ? <Glints /> : null}
      </span>
      {current ? <Chip size="sm" icon={current.emoji}>{current.label}</Chip> : null}
      {stamp ? (
        <p className="font-display text-xl text-ink">{t.from === jar.me.id ? 'You saw that' : `${giver?.name ?? 'Your partner'} saw that`}</p>
      ) : (
        <NoteBody t={t} />
      )}
      {t.about ? <RefChip target={t.about} /> : null}
      <p className="flex items-center gap-2 text-sm text-ink-2">
        <Avatar member={giver} size={26} decorative />
        <span>from {nameOf(jar, t.from)} · {writtenOn(t)}</span>
      </p>
      <div className="flex w-full flex-wrap items-center justify-center gap-x-1">
        <ReactionRow target={noteRef(t.id)} palette={PALETTE} />
        {stamp ? null : <ThreadButton target={noteRef(t.id)} compact />}
        {mine && !stamp ? <KeepButton t={t} /> : null}
      </div>
      {mine && !stamp ? <ReplyChips t={t} /> : null}
    </div>
  );
}

function NoteBody({ t }: { t: ThanksView }): ReactElement {
  const parts = PART_KEYS.filter((k) => t.parts?.[k]);
  if (t.text || !parts.length) return <p className="max-w-prose whitespace-pre-wrap break-words font-display text-xl leading-snug text-ink [overflow-wrap:anywhere]">{t.text}</p>;
  return (
    <div className="flex w-full max-w-prose flex-col gap-2.5 text-left">
      {parts.map((k) => (
        <p key={k} className="flex gap-2.5 whitespace-pre-wrap font-display text-lg leading-snug text-ink [overflow-wrap:anywhere]">
          <Glass seed={`${t.id}:${k}`} tone={toneOf(t)} size={16} label={COPY.partNames[k]} className="mt-1" />
          <span className="min-w-0 flex-1">{t.parts?.[k]}</span>
        </p>
      ))}
    </div>
  );
}

function KeepButton({ t }: { t: ThanksView }): ReactElement {
  const jar = useJar();
  const kept = jar.kept.has(t.id);
  return (
    <IconButton label={kept ? 'Kept' : 'Keep this one'} aria-pressed={kept} icon={kept ? BookmarkCheck : Bookmark} className={cx(kept && 'text-shell')} onClick={() => toggleKept(jar, t)} />
  );
}

/** Three warm one-tap answers, until I have said something. */
function ReplyChips({ t }: { t: ThanksView }): ReactElement | null {
  const jar = useJar();
  const target = noteRef(t.id);
  const thread = useThread(target);
  const lines = useMemo(() => rng(t.id).sample(REPLIES, 3), [t.id]);
  const said = thread.find((c) => c.by === jar.me.id);
  if (said) return said.text ? <p className="usj-in rounded-card bg-tone-soft px-3 py-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">You said: {said.text}</p> : null;
  return (
    <div role="group" aria-label="Say something back" className="flex flex-wrap justify-center gap-x-1.5">
      {lines.map((text) => (
        <button
          key={text}
          type="button"
          className="group inline-flex min-h-11 items-center"
          onClick={() => {
            sfx.play('pop');
            haptics.light();
            background('replying', postComment(target, { text }));
          }}
        >
          <span className="inline-flex min-h-9 items-center rounded-pill border border-line-strong/60 bg-surface px-3 text-sm font-bold text-ink-2 transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none">{text}</span>
        </button>
      ))}
    </div>
  );
}

/** The inside of the reveal sheet: one piece of mine, before and after I turn it over. */
export function RevealCard({ t, onTurn }: { t: ThanksView; onTurn(): void }): ReactElement {
  const jar = useJar();
  const giver = memberOf(jar, t.from)?.name ?? 'your partner';
  const reduced = useReducedMotion();
  const up = t.openedAt !== undefined;
  return (
    <div className="relative">
      {/* My otter leans in while the piece is face-down, and is pleased once it has turned. */}
      <motion.span aria-hidden="true" className="absolute top-0 left-0 origin-bottom" initial={false} animate={reduced ? { rotate: 0 } : { rotate: up ? 0 : 12, y: up ? 0 : 6 }} transition={{ type: 'spring', stiffness: 180, damping: 11 }}>
        <OtterAvatar look={jar.me.otter} size={60} mood={up ? 'love' : 'calm'} />
      </motion.span>
      <Turnable
        up={up}
        down={
          <div className="flex flex-col items-center gap-4 pt-2 pb-1 text-center">
            <button type="button" className="rounded-card p-2 active:scale-95" aria-label={`Turn over a ${t.kind === 'stamp' ? 'chip' : 'piece'} from ${giver}`} onClick={onTurn}>
              <FaceDown t={t} />
            </button>
            <p className="text-ink-2">From {giver}</p>
            <Button variant="primary" block onClick={onTurn}>{COPY.turnOver}</Button>
          </div>
        }
        face={<FaceUp t={t} fresh />}
      />
    </div>
  );
}
