// Pick the secret word: up to three cards, one reroll, or a word of your own (spec 3.2 "choose").
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Button, Chip, EmptyState, SegmentedControl, Skeleton, TextField, cx } from '@/core/ui';
import { OWN_WORD_MAX, TIER_LABEL, TIER_VALUE } from '../config';
import type { Offer } from '../hooks/useOffer';
import type { OfferWord, RoundKind } from '../logic/types';
import { capitalised, cleanWord, wordProblems } from '../logic/words';
import type { Frame } from '../ui/Page';

const worthLine = (w: OfferWord): string => (w.source === 'custom' ? '2' : `${TIER_LABEL[w.tier]} · ${w.tier}`);

export function ChooseWords({ offer, frame, startLabel, onStart }: {
  offer: Offer; frame: Frame;
  /** a live round starts at once; otherwise the button names the word */
  startLabel?: string;
  onStart(pick: number | 'own', own: string | undefined, mode: RoundKind): Promise<void>;
}) {
  const me = useMe();
  const partner = usePartner();
  const still = useReducedMotion();
  const [pick, setPick] = useState<number | 'own' | null>(null);
  const [own, setOwn] = useState('');
  const [mode, setMode] = useState<RoundKind | null>(null);
  const [busy, setBusy] = useState(false);
  const { draft, words, status } = offer;
  const kind = mode ?? offer.defaultMode;
  const loading = status === 'loading';
  const stuck = !loading && words.length === 0;
  const problem = pick === 'own' && own.trim() ? wordProblems(own)[0] : undefined;
  const chosen = pick === 'own' ? (wordProblems(own).length ? null : cleanWord(own)) : words.find((w) => w.index === pick)?.word.text ?? null;

  const dealt = useRef('');
  const key = words.map((w) => w.word.cardId).join(' ');
  useEffect(() => {
    if (key && dealt.current !== key) sfx.play('flip');
    dealt.current = key;
  }, [key]);

  const start = async (): Promise<void> => {
    if (pick === null || !chosen || busy) return;
    setBusy(true);
    sfx.play('place');
    haptics.light();
    try {
      await onStart(pick, own, kind);
    } finally {
      setBusy(false);
    }
  };
  const reroll = async (free: boolean): Promise<void> => {
    setPick(null);
    setBusy(true);
    try {
      await offer.redeal({ free });
    } finally {
      setBusy(false);
    }
  };
  const verb = kind === 'clue' ? 'Describe' : 'Draw';

  return frame({
    footer: (
      <Button block size="lg" disabled={!chosen} loading={busy} onClick={() => void start()}>
        {startLabel ?? (chosen ? `${verb} ${chosen}` : 'Pick a word')}
      </Button>
    ),
    children: (
      <div className="flex flex-col gap-4">
        <h2 className="text-center font-display text-2xl text-ink">Pick your secret word</h2>
        {offer.partnerLikesClues && partner && <div className="flex justify-center"><Chip size="sm" tone="play">{partner.name} plays best with word clues</Chip></div>}
        {loading && <div className="flex flex-col gap-3" role="status" aria-label="Dealing three words">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={84} />)}</div>}
        {stuck && pick !== 'own' && (
          <EmptyState compact icon="🖍️" title="The word jar is stuck" body="Use a word of your own for this one."
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setPick('own')}>Use your own word</Button>
                {draft && <Button variant="ghost" loading={busy} onClick={() => void reroll(true)}>Three new words</Button>}
              </div>
            )} />
        )}
        {!loading && words.length > 0 && (
          <div role="radiogroup" aria-label="Words" className="flex flex-col gap-3">
            {words.map(({ word, index }, i) => {
              const on = pick === index;
              return (
                <motion.button
                  key={word.cardId} type="button" role="radio" aria-checked={on} data-testid={`word-${word.source === 'custom' ? 'bottle' : TIER_LABEL[word.tier].toLowerCase()}`}
                  initial={still ? { opacity: 0 } : { opacity: 0, y: 40, rotate: (i - 1) * 5 }}
                  animate={{ opacity: pick !== null && !on ? 0.7 : 1, y: 0, rotate: 0, scale: on && !still ? 1.02 : 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26, delay: pick === null && !still ? i * 0.07 : 0 }}
                  onClick={() => { setPick(index); sfx.play('tap'); haptics.light(); }}
                  className={cx('flex min-h-[5.25rem] w-full items-center justify-between gap-3 rounded-card border-2 bg-surface px-5 py-3 text-left shadow-card',
                    on ? 'border-tone' : 'border-transparent')}
                >
                  <span className="min-w-0">
                    {word.source === 'custom' && (
                      <span className="block text-xs font-extrabold tracking-wide text-ink-2 uppercase">
                        {word.authorId === me.id ? 'Your own bottle drifted back' : 'A bottle washed up'}
                      </span>
                    )}
                    <span className="block font-display text-2xl leading-tight break-words text-ink">{capitalised(word.text)}</span>
                  </span>
                  <span className="flex-none rounded-pill bg-tone-soft px-3 py-1 text-sm font-extrabold text-ink">{worthLine(word)}</span>
                </motion.button>
              );
            })}
          </div>
        )}
        {pick === 'own' ? (
          <TextField label="Your word" value={own} onChange={setOwn} maxLength={OWN_WORD_MAX} autoCapitalize="off" autoFocus
            hint={`Worth ${TIER_VALUE.own}. Something ${partner?.name ?? 'your partner'} could guess.`} error={problem} />
        ) : !loading && (
          <div className="flex flex-wrap justify-center gap-1">
            {words.length > 0 && draft && (
              <Button variant="ghost" size="sm" className="min-h-11" disabled={draft.rerolled || busy} onClick={() => void reroll(false)}>
                {draft.rerolled ? "That's the lot" : 'Three new words'}
              </Button>
            )}
            {!stuck && <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setPick('own')}>Use your own word</Button>}
          </div>
        )}
        <SegmentedControl<RoundKind> label="How to give it away" value={kind} onChange={setMode}
          options={[{ value: 'ink', label: 'Draw' }, { value: 'clue', label: 'Describe' }]} />
      </div>
    ),
  });
}
