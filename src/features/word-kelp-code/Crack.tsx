// Cracking a word (spec 3.3) and the wait afterwards. Which one shows depends only on my own board.
import { useEffect, useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, Flag, LifeBuoy, ListTree } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Avatar, Button, Menu, Screen, Sheet, confirmDialog, cx, toast } from '@/core/ui';
import { SealedWaiting } from '@/kits/word-duo-kit';
import type { DuoAction, SealedRound } from '@/kits/word-duo-kit';
import { MarkLegend, useHowTo } from '@/kits/word-play-kit';
import { WAITING, fill, guessWord, owns, pickLine, t } from './copy';
import { MODULE_ID } from './game';
import { HowTo } from './HowTo';
import { Note, OfflineChip, PlayBoard, StaticBoard } from './parts';
import { other } from './rules';
import { addGuess, callOff, letGo, mayNudgeDuel, nudgeDuel, useSecrets } from './store';
import type { Duel, Shore } from './store';

/** Their otter and how many guesses they have made. Never a letter, never "done". */
function PartnerChip({ partner, count }: { partner: Member; count: number }) {
  const still = useReducedMotion();
  const [first] = useState(count);
  const moved = !still && count > first;
  return (
    <span className="relative flex min-w-0 items-center gap-2 text-sm">
      <span key={`a${count}`} className={cx('flex flex-none', moved && 'kc-bounce')}><Avatar member={partner} size={30} decorative /></span>
      {moved && <span key={count} className="kc-bubble" aria-hidden="true" />}
      <span className="min-w-0 truncate" aria-live="polite">
        <strong className="font-bold text-ink">{partner.name}</strong> <span className="nums text-ink-2">{guessWord(count)}</span>
      </span>
    </span>
  );
}

const PEEK_MS = 3000;
const HOLD_MS = 400;

/** The word I hid, masked in case we share a sofa. Hold to peek, or tap for three seconds. */
function MyWord({ word }: { word: string }) {
  const [shown, setShown] = useState(false);
  const downAt = useRef(0);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), PEEK_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  const Icon = shown ? EyeOff : Eye;
  return (
    <button
      type="button" aria-pressed={shown} aria-label={shown ? `${t('myWord')}: ${word}` : t('showWord')}
      className="flex min-h-11 flex-none items-center gap-2 rounded-control px-2 text-sm text-ink-2 select-none"
      onPointerDown={() => {
        downAt.current = Date.now();
        setShown(true);
      }}
      onPointerLeave={() => setShown(false)}
      onPointerCancel={() => setShown(false)}
      onClick={() => setShown(downAt.current === 0 || Date.now() - downAt.current < HOLD_MS)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="font-bold tracking-widest text-ink">{shown ? word.toUpperCase() : '•'.repeat(word.length)}</span>
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

export function Crack({ duel, partner }: { duel: Duel; partner: Member }) {
  const nav = useNav();
  const howTo = useHowTo(MODULE_ID);
  const still = useReducedMotion();
  const [legend, setLegend] = useState(false);
  const { state, mySeat, mine } = duel;
  const hidden = state.seats[other(mySeat)];
  const myWord = useSecrets(state)[mySeat]?.word;
  const open = mine.status === 'open';

  const stop = async () => {
    const ok = await confirmDialog({ title: t('letGoAsk'), body: t('letGoBody'), confirmLabel: t('letGoYes'), cancelLabel: t('keepGoing') });
    if (!ok) return;
    sfx.play('splash');
    letGo(duel);
  };
  const quit = async () => {
    const ok = await confirmDialog({
      title: t('callOffAsk'), body: t('callOffBody', { p: partner.name }), confirmLabel: t('callOff'), cancelLabel: t('keepGoing'), danger: true,
    });
    if (!ok) return;
    const problem = await callOff(duel);
    if (problem) toast(problem);
  };

  return (
    <Screen
      title={t('crackTitle', { ps: owns(partner.name) })} back={() => nav.go('/')} scroll={false} padded={false}
      actions={
        <>
          <OfflineChip />
          <Menu
            label={t('menu')}
            items={[
              { label: t('howTo'), icon: BookOpen, onSelect: howTo.show },
              { label: t('legend'), icon: ListTree, onSelect: () => setLegend(true) },
              'divider',
              { label: t('letGo'), icon: LifeBuoy, onSelect: () => void stop(), disabled: !open },
              { label: t('callOff'), icon: Flag, danger: true, onSelect: () => void quit() },
            ]}
          />
        </>
      }
    >
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1">
        <PartnerChip partner={partner} count={duel.theirs.rows.length} />
        {myWord && <MyWord word={myWord} />}
      </div>
      {hidden.hidDeep && (
        <div className="bg-warn-soft px-3 py-1.5 text-center text-sm font-bold text-ink">
          {t('deepWater')}
          <svg viewBox="0 0 200 8" className="mx-auto block h-2 w-40 text-warn" aria-hidden="true">
            <path className={still ? undefined : 'kc-deep-wave'} pathLength={1} d="M2 4q12-5 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      )}
      <PlayBoard sealed={hidden.hid} board={mine} holdCourse={state.cfg.holdCourse} onGuess={(word) => addGuess(duel, word)} />
      <HowTo open={howTo.open} onClose={howTo.hide} partnerName={partner.name} />
      <Sheet open={legend} onClose={() => setLegend(false)} title={t('legend')}><MarkLegend /></Sheet>
    </Screen>
  );
}

/** The next word thing to do: another duel, an invite to answer, or a new word to hide. */
function nextAction(shore: Shore, duel: Duel, partner: Member): DuoAction | null {
  const another = shore.duels.find((d) => d.live && d.id !== duel.id && d.mine.status === 'open');
  if (another) {
    return { icon: '🌿', label: t('crackRow', { ps: owns(partner.name), n: another.state.cfg.length }), href: link(MODULE_ID, `/m/${another.id}`) };
  }
  if (shore.plateFull) return null;
  const invite = shore.invitesToMe[0];
  if (invite) return { icon: '🎁', label: t('hideBack'), hint: t('inviteRow', { p: partner.name, n: invite.data.cfg.length }), href: link(MODULE_ID, `/i/${invite.id}`) };
  return { icon: '🌿', label: t('newTitle', { p: partner.name }), href: link(MODULE_ID, '/new') };
}

export function Waiting({ duel, partner, shore }: { duel: Duel; partner: Member; shore: Shore }) {
  const nav = useNav();
  const { online, pendingWrites } = useConnection();
  const { features } = useFeatures();
  const { mine, state, id } = duel;
  const { length } = state.cfg;
  const round: SealedRound<unknown> = {
    id, sealing: 'casual', loading: false, phase: 'waiting', mine: null, theirs: null, myDone: true, theirDone: false,
    revealed: false, closed: false, mineAt: duel.myLastMoveAt, theirsAt: null,
  };
  const next = nextAction(shore, duel, partner);
  const actions: DuoAction[] = [
    { icon: '🐚', label: t('practise'), hint: t('practiseHint', { n: length }), href: link(MODULE_ID, `/practice?len=${length}`) },
    ...(next ? [next] : []),
    ...(features.some((f) => f.id === 'word-tide-table') ? [{ icon: '🌊', label: t('tideTable'), hint: t('tideTableHint'), href: link('word-tide-table') }] : []),
  ];
  return (
    <Screen title={t('crackTitle', { ps: owns(partner.name) })} back={() => nav.go('/')} actions={<OfflineChip />}>
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <SealedWaiting
          round={round} moduleId={MODULE_ID} actions={actions}
          mine={
            <div className="flex flex-col items-center gap-3">
              <p className="font-display text-xl font-bold">{mine.status === 'cracked' ? t('crackedIn', { n: mine.rows.length }) : t('gotAway')}</p>
              <StaticBoard board={mine} length={length} />
              <Note>{fill(pickLine([id, 'wait'], WAITING), { partner: partner.name })}</Note>
              {(!online || pendingWrites > 0) && <Note>{t(online ? 'saving' : 'safeOffline')}</Note>}
            </div>
          }
        />
        {mayNudgeDuel(duel) && (
          <Button variant="ghost" onClick={() => void nudgeDuel(duel).then(() => toast(t('nudged')))}>{t('nudge')}</Button>
        )}
      </div>
    </Screen>
  );
}
