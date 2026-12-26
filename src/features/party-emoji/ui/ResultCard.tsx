// The finished glyph: the phrase, how it went, the guesses, Barnacle's version, a stamp and hearts (spec 3.5). The same
// card on both phones, in a trade and on the shelf. Seeing a settled one here is what pays me for it, once.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Heart } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate, haptics, prefersReducedMotion, sfx, useReducedMotion } from '@/core/fx';
import { useDoc, useMe } from '@/core/sdk';
import { Badge, Button, Currency, IconButton, formatDate, toast } from '@/core/ui';
import { useResolved } from '@/kits/party-deck-kit';
import { STAMP_LABELS, useFinishReceipt } from '@/kits/party-play-kit';
import type { Stamp } from '@/kits/party-play-kit';
import { HostLine, StampTray, partySfx } from '@/kits/party-stage-kit';
import { COLL, RAFT } from '../config';
import { categoryLabel, phraseDeck } from '../content/deck';
import { labelOf } from '../content/keyboard';
import { resultLine } from '../content/lines';
import { useWho } from '../hooks/people';
import { warmWords } from '../logic/guess';
import { headline, utcMonth } from '../logic/shelf';
import type { GlyphRound, ShelfRow, Tallies } from '../logic/types';
import { entryOf, finishForMe, heartGlyph, stampGlyph } from '../store/shelf';
import { GlyphView } from './GlyphView';
import { Guesses } from './Guesses';

/** A finished glyph that has not been settled yet: everything but its place in the run is known already. */
export function provisional(r: GlyphRound): ShelfRow | null {
  const e = entryOf(r);
  return e && { ...e, runAfter: 0, newBest: false, id: r.id, month: utcMonth(e.at), pending: true };
}

export function ResultCard({ round, row: settled, compact = false, children }: {
  round?: GlyphRound; row?: ShelfRow;
  /** in a trade: no stamps, no hearts, on to the next */
  compact?: boolean;
  children?: ReactNode;
}) {
  const me = useMe();
  const who = useWho();
  const row = useMemo(() => settled ?? (round ? provisional(round) : null), [settled, round]);
  // the reveal plays the first time only; decided when the card opens and kept while it is open
  const [first] = useState(() => !row?.seen?.[me.id]);
  const receipt = useFinishReceipt(row?.id);
  const { data: tallies } = useDoc<Tallies>(COLL.tallies, RAFT);
  const still = useReducedMotion();
  const newBest = Boolean(settled?.newBest);

  useEffect(() => {
    if (settled && !settled.pending && !settled.seen?.[me.id]) void finishForMe(settled, me.id);
  }, [settled, me.id]);
  const words = row?.phrase.split(' ').length ?? 0;
  useJuice(first && row !== null, row?.outcome === 'solved', row?.guesses.length === 1, words, newBest);
  if (!row) return null;

  const solved = row.outcome === 'solved';
  const mine = row.maker === me.id;
  const maker = who(row.maker);
  const hearted = Boolean(row.hearts?.[me.id]);
  const act = (run: () => Promise<unknown>) => () => {
    run().catch((e: unknown) => {
      console.warn('[party-emoji]', e);
      toast('That did not stick. Give it another go.', { tone: 'warn' });
    });
  };
  const sees = settled?.hearts ? Object.keys(settled.hearts).filter((id) => settled.hearts?.[id]).map((id) => (id === me.id ? 'you' : who(id).name)).sort() : [];

  return (
    <article className="flex flex-col gap-4" data-testid="result" data-outcome={row.outcome}>
      <div className="relative rounded-card bg-surface px-2 py-5 shadow-card">
        <GlyphView glyph={row.glyph} spares={row.spares} />
        <Phrase text={row.phrase} reveal={first} still={still} slow={!solved} />
        <p className="mt-1 text-center text-sm font-semibold text-ink-2">
          {maker.name} made this · {formatDate(row.at)}
        </p>
        {row.stamp && (
          <motion.span initial={first || still ? false : { scale: 1.8, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} data-testid="stamp"
            className="pointer-events-none absolute -top-2 -right-1 rounded-xl border-[3px] border-accent bg-surface px-3 py-1 font-display text-base text-ink shadow-pop">
            {STAMP_LABELS[row.stamp]}
          </motion.span>
        )}
      </div>
      <div className="flex flex-col items-center gap-1.5 text-center" role="status">
        <h2 className="font-display text-2xl leading-tight text-ink" data-testid="headline">{headline(row)}</h2>
        <p className="font-bold text-ink-2" data-testid="score">
          {solved ? <span className="text-ink">+{row.points} {row.points === 1 ? 'point' : 'points'}</span> : <span className="text-ink">Run starts fresh</span>}
          {solved && settled && <> · <span data-testid="run">Run of {settled.runAfter}</span></>}
          {!solved && tallies && tallies.best > 0 && <> · Longest {tallies.best}</>}
        </p>
        {newBest && <Badge tone="shell" variant="solid"><span data-testid="best">Longest run yet: {settled!.runAfter}</span></Badge>}
        {first && receipt && (receipt.shells > 0 || receipt.pearls > 0) && (
          <p className="flex justify-center gap-3" data-testid="reward">
            {receipt.shells > 0 && <Currency kind="shells" amount={receipt.shells} signed />}
            {receipt.pearls > 0 && <Currency kind="pearls" amount={receipt.pearls} signed />}
          </p>
        )}
      </div>
      <Guesses title="Guesses made" guesses={row.guesses} warm={row.guesses.map((g) => warmWords(row.phrase, g))} solved={solved} />
      {!compact && <HostLine text={resultLine(row)} />}
      <Origin row={row} author={row.by ? who(row.by).name : ''} maker={maker.name} wait={first && !still} />
      {!compact && settled && (
        <div className="flex flex-col items-center gap-3">
          {!mine && (
            <>
              <StampTray given={row.stamp ?? undefined} onStamp={(s) => { if (!row.stamp) act(() => stampGlyph(row, s as Stamp))(); }} />
              {row.stamp && <Button variant="ghost" size="sm" onClick={act(() => stampGlyph(row, null))}>Take the stamp back</Button>}
            </>
          )}
          <div className="flex items-center gap-2">
            <IconButton label={hearted ? 'Take my heart back' : 'Heart this glyph'} variant={hearted ? 'solid' : 'soft'} aria-pressed={hearted}
              onClick={() => {
                if (!hearted) { sfx.play('pop'); haptics.light(); }
                act(() => heartGlyph(row, me.id, !hearted))();
              }}>
              <Heart size={22} strokeWidth={2.6} fill={hearted ? 'currentColor' : 'none'} aria-hidden="true" />
            </IconButton>
            {sees.length > 0 && <span className="text-sm font-semibold text-ink-2" data-testid="hearted">Hearted by {sees.join(' and ')}</span>}
          </div>
        </div>
      )}
      {children}
    </article>
  );
}

function Phrase({ text, reveal, still, slow }: { text: string; reveal: boolean; still: boolean; slow: boolean }) {
  return (
    <h3 className="mt-3 flex flex-wrap justify-center gap-x-2 px-2 text-center font-display text-[1.75rem] leading-tight text-ink" data-testid="phrase" aria-label={text}>
      {text.split(' ').map((w, i) => (
        <motion.span key={i} aria-hidden="true" className="inline-block [overflow-wrap:anywhere]"
          initial={!reveal ? false : still ? { opacity: 0 } : slow ? { opacity: 0, y: 12 } : { opacity: 0, rotateX: 90 }} animate={{ opacity: 1, rotateX: 0, y: 0 }}
          transition={still ? { duration: 0.12 } : slow ? { duration: 0.9, delay: 0.1 } : { duration: 0.28, delay: i * 0.1 }}>{w}</motion.span>
      ))}
    </h3>
  );
}

/** Where the phrase came from: Barnacle's own spelling of a card, or whose words they are. */
function Origin({ row, author, maker, wait }: { row: ShelfRow; author: string; maker: string; wait: boolean }) {
  const { cards } = useResolved(phraseDeck, useMemo(() => (row.src === 'card' && row.card ? [row.card] : []), [row.src, row.card]));
  const card = cards[0];
  const eg = card && card.source !== 'resting' && card.source !== 'wildcard' ? card.card.eg : undefined;
  if (row.src === 'bottle') return <p className="text-center"><Badge icon="🍾"><span data-testid="origin">From a bottle by {author || maker}</span></Badge></p>;
  if (row.src === 'own') return <p className="text-center"><Badge><span data-testid="origin">{maker}'s own words</span></Badge></p>;
  if (!eg) return null;
  return (
    <motion.p initial={wait ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} data-testid="eg"
      className="rounded-card border-2 border-dashed border-line-strong px-4 py-2.5 text-center text-sm font-semibold text-ink-2">
      <span className="sr-only">{categoryLabel(row.cat)}. </span>Barnacle would have said{' '}
      <span role="img" aria-label={eg.map(labelOf).join(', ')} className="text-2xl whitespace-nowrap">{eg.join('')}</span>
    </motion.p>
  );
}

function useJuice(first: boolean, solved: boolean, atOnce: boolean, words: number, newBest: boolean): void {
  useEffect(() => {
    if (!first) return;
    if (!solved) {
      sfx.play('splash', { volume: 0.4 });
      return;
    }
    const t = setTimeout(() => {
      haptics.success();
      if (atOnce) {
        partySfx.discovery();
        celebrate('shells');
      } else sfx.play('success');
    }, prefersReducedMotion() ? 0 : words * 100 + 150);
    return () => clearTimeout(t);
  }, [first, solved, atOnce, words]);
  const cheered = useRef(false);
  useEffect(() => {
    if (!first || !newBest || cheered.current) return;
    const t = setTimeout(() => {
      cheered.current = true;
      haptics.success();
      celebrate('pearls');
    }, 900);
    return () => clearTimeout(t);
  }, [first, newBest]);
}
