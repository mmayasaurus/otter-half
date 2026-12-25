// The reveal (spec 3.4): both boards open together, then the verdict. Later visits show everything at once.
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Badge, Button, Screen, Sheet, cx } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { SealedRevealCard } from '@/kits/word-duo-kit';
import type { VerdictTone } from '@/kits/word-duo-kit';
import { WordRow } from '@/kits/word-play-kit';
import { VERDICTS, diffWords, fill, guessWord, owns, pickLine, t } from './copy';
import { OfflineChip, StaticBoard } from './parts';
import { hiddenWord, other } from './rules';
import type { BoardView, VerdictKind } from './rules';
import { tellReveal, useSecrets } from './store';
import type { Duel, Shore } from './store';

const TONE: Record<VerdictKind, VerdictTone> = {
  'in-sync': 'draw', 'both-away': 'draw', win: 'win', 'only-me': 'win', loss: 'loss', 'only-them': 'loss',
  'called-off-me': 'neutral', 'called-off-them': 'neutral',
};

const footerOf = (board: BoardView): string =>
  board.status === 'cracked' ? guessWord(board.rows.length) : board.status === 'open' ? (board.rows.length ? t('unfinished') : t('noGuesses')) : t('away');

interface ColumnProps { heading: string; word: Word | null; deep: boolean; later: string; board: BoardView; length: number; onOpen: () => void }

function Column({ heading, word, deep, later, board, length, onOpen }: ColumnProps) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full min-w-0 flex-1 flex-col items-center gap-1.5">
      <span className="text-sm text-ink-2">{heading}</span>
      <span className="font-display text-2xl leading-none font-bold tracking-wide text-ink">{word ? word.toUpperCase() : '…'}</span>
      {!word && <span className="text-xs text-ink-2">{later}</span>}
      {deep && <Badge icon="🌊">{t('deepFind')}</Badge>}
      <span className="mt-1 flex w-full flex-1 flex-col gap-1">
        {board.rows.map((row, i) => (
          <span key={i} className="kc-row-in block" style={{ '--kc-i': i } as CSSProperties}>
            <WordRow length={length} letters={[...row.word]} marks={row.marks} reveal={false} size="sm" />
          </span>
        ))}
      </span>
      <span className="nums text-sm font-bold text-ink">{footerOf(board)}</span>
      <span className="sr-only">{t('openBoard')}</span>
    </button>
  );
}

/** Mounted by the reveal card at the moment of the verdict, which makes it the right place to tell the story. */
function Verdict({ children, kind, twin, quiet, onShown }: { children: ReactNode; kind: VerdictKind; twin: boolean; quiet: boolean; onShown: () => void }) {
  const still = useReducedMotion();
  useEffect(() => {
    onShown();
    if (quiet) return;
    if (kind === 'win' || kind === 'only-me') celebrate('confetti');
    if (kind === 'in-sync') {
      celebrate('pearls');
      haptics.success();
    }
    // Once per appearance: the card mounts this exactly when the verdict drops in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {children}
      {twin && <span className={cx('mt-2 block', !still && !quiet && 'kc-wiggle')}><Badge icon="👯">{t('twin')}</Badge></span>}
    </>
  );
}

export function Reveal({ duel, shore, partner }: { duel: Duel; shore: Shore; partner: Member }) {
  const nav = useNav();
  const { dict } = useDictionary();
  const [instant] = useState(duel.seen);
  const [zoom, setZoom] = useState<'mine' | 'theirs' | null>(null);
  const { state, mySeat, verdict, id } = duel;
  const { length, holdCourse } = state.cfg;
  const secrets = useSecrets(state);
  if (!verdict) return null;

  const theirSeat = other(mySeat);
  const theirWord = hiddenWord(state, theirSeat, secrets[theirSeat]);
  const myWord = hiddenWord(state, mySeat, secrets[mySeat]);
  const isDeep = (word: Word | null) => word !== null && dict?.isDeepFind(word) === true;
  const line = fill(pickLine([id, verdict.kind], VERDICTS[verdict.kind]), {
    partner: partner.name, diff: diffWords(verdict.diff), guesses: guessWord(verdict.mine),
  });

  const rematchId = `r-${id}`;
  const theirs = shore.invitesToMe.some((d) => d.id === rematchId);
  const sent = shore.myInvites.some((d) => d.data.rematchOf === id && d.data.status === 'open');
  const again = () => nav.go(theirs ? `/i/${rematchId}` : `/new?len=${length}&hc=${holdCourse ? 1 : 0}&re=${id}`);
  const mineHeading = t('hid', { p: partner.name });
  const shown = zoom === 'mine' ? duel.mine : duel.theirs;

  return (
    <Screen title={t('revealTitle')} back={() => nav.go('/')} actions={<OfflineChip />}>
      <div className="mx-auto max-w-md">
        <SealedRevealCard
          title={t('letters', { n: length })} instant={instant} verdictTone={TONE[verdict.kind]} onDone={() => nav.go('/')}
          left={
            <Column heading={mineHeading} word={theirWord} deep={isDeep(theirWord)} later={t('later', { ps: owns(partner.name) })}
              board={duel.mine} length={length} onOpen={() => setZoom('mine')} />
          }
          right={
            <Column heading={t('youHid')} word={myWord} deep={isDeep(myWord)} later="" board={duel.theirs} length={length} onOpen={() => setZoom('theirs')} />
          }
          verdict={
            <Verdict kind={verdict.kind} quiet={instant} twin={theirWord !== null && theirWord === myWord}
              onShown={() => {
                if (!duel.seen) tellReveal(duel, shore.duels, partner.name);
              }}>
              {line}
            </Verdict>
          }
          footer={
            <div className="flex flex-col gap-2">
              <Button variant="accent" size="lg" block disabled={shore.plateFull || (sent && !theirs)} onClick={again}>
                {theirs ? t('rematchTheirs', { p: partner.name }) : t(sent ? 'rematchSent' : 'rematch')}
              </Button>
              {shore.plateFull && !sent && <p className="text-center text-sm text-ink-2">{t('plateFull')}</p>}
            </div>
          }
        />
      </div>
      <Sheet
        open={zoom !== null} onClose={() => setZoom(null)}
        title={`${zoom === 'mine' ? mineHeading : t('youHid')} ${((zoom === 'mine' ? theirWord : myWord) ?? '…').toUpperCase()}`}
        description={footerOf(shown)}
      >
        <StaticBoard board={shown} length={length} size="md" />
      </Sheet>
    </Screen>
  );
}
