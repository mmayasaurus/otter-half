// The play screen every kind of ring shares: gauge, words so far, entry, ring, buttons, and the sheets over it.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Anchor, WifiOff } from 'lucide-react';
import { useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Card, IconButton, Menu, Screen } from '@/core/ui';
import type { MenuItem } from '@/core/ui';
import { wordFx } from '@/kits/word-play-kit';
import { MIN_WORD, MODULE } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import type { Board } from '../hooks/useBoard';
import { useGuide } from '../hooks/useGuide';
import { usePetals } from '../hooks/useRing';
import { chatterLine, rankLine } from '../logic/lines';
import { AnemoneRing } from './AnemoneRing';
import { EntryLine, PlayButtons } from './Entry';
import { FoundStrip } from './Lists';
import { HowTo, SettingsSheet, SoundingsSheet, WordsSheet } from './Sheets';
import { KingTide, PartnerFish, PeekingOtter } from './Swimmers';
import { TideGauge } from './TideGauge';

export type SheetName = 'words' | 'soundings' | 'settings' | null;
const CHATTER_EVERY = 6;

export interface PlayBoardProps {
  board: Board;
  subtitle: ReactNode;
  /** a private round or a made-for-you ring: no avatars, only my own column */
  solo?: boolean;
  partnerHere?: boolean;
  sheet: SheetName;
  onSheet: (sheet: SheetName) => void;
  /** the counts are on screen; must be stable */
  onSoundings: () => void;
  menu?: readonly (MenuItem | null | false)[];
  /** banners and ribbons above the gauge */
  top?: ReactNode;
  /** a line that matters more than the points to the next rank */
  notice?: ReactNode;
  buds?: ReactNode;
  bud?: { label: string; left: number; onPress: () => void };
  crownLine: string;
  /** below the ring */
  children?: ReactNode;
}

export function PlayBoard({ board, subtitle, solo, partnerHere, sheet, onSheet, onSoundings, menu = [], top, notice, buds, bud, crownLine, children }: PlayBoardProps) {
  const { input, entry, tide, finds, submit } = board;
  const { letters, ringKey, people, store, words, solved } = input;
  const { online } = useConnection();
  const howTo = useGuide();
  const [swayWhenIdle] = useMySetting(`${MODULE}.sway`, true);
  const { order, sway } = usePetals(ringKey, letters);
  const [swirl, setSwirl] = useState(0);
  const waiting = new Set(store.pending.map((f) => f.w));

  const type = (ch: string): void => {
    if (entry.value.length < 15) wordFx.key();
    entry.type(ch);
  };
  const backspace = (): void => {
    if (entry.value) wordFx.backspace();
    entry.backspace();
  };
  useKeys({ letters, type, backspace, submit });
  useDevHook(board);

  const partner = people.partner?.name ?? '';
  const status =
    board.ticker ??
    notice ??
    (board.missed ? copy.whileOut(partner, board.missed.words, board.missed.rank ? rankName(board.missed.rank) : null)
    : tide.rank === 7 ? crownLine
    : board.rankUp?.rank === tide.rank && !(board.turns > 0 && board.turns % CHATTER_EVERY === 0) ? (
      <>{rankLine(tide.rank, ringKey)}{tide.toNext !== null && <span className="whitespace-nowrap text-ink-3"> · {copy.toNext(tide.toNext, rankName(tide.rank + 1))}</span>}</>
    )
    : board.turns > 0 && board.turns % CHATTER_EVERY === 0 ? chatterLine(ringKey, board.turns)
    : tide.toNext !== null ? copy.toNext(tide.toNext, rankName(tide.rank + 1))
    : null);

  return (
    <Screen
      title={copy.title}
      subtitle={subtitle}
      actions={
        <>
          <IconButton label={copy.soundingsTitle} icon={Anchor} onClick={() => onSheet('soundings')} />
          <Menu label="More" items={[{ label: copy.howTo, onSelect: howTo.show }, ...menu, { label: copy.settings, onSelect: () => onSheet('settings') }]} />
        </>
      }
      footer={
        <PlayButtons
          canAdd={entry.value.length > 0}
          unpacking={!board.ready && words.status === 'loading'}
          onDelete={backspace}
          onClear={() => {
            wordFx.backspace();
            entry.clear();
          }}
          onSway={() => {
            wordFx.shuffle();
            sway();
            setSwirl((n) => n + 1);
          }}
          onAdd={submit}
          bud={bud && { ...bud, enabled: bud.left > 0 && entry.value.length >= MIN_WORD && board.ready }}
        />
      }
    >
      <div className="wan-play">
        {top}
        <Card padded="sm">
          <TideGauge tide={tide} startRank={board.startRank} rankUp={board.rankUp} status={status} people={solo ? undefined : people} partnerHere={partnerHere} />
        </Card>
        {!online && <Badge icon={WifiOff} tone="warn" className="self-start whitespace-normal">{copy.offlineChip}</Badge>}
        {buds}
        <FoundStrip finds={finds} pending={waiting} fresh={board.fresh} isNew={board.isNew} onOpen={() => onSheet('words')} />
        <EntryLine value={entry.value} heart={letters[0]} shakeKey={entry.shakeKey} spoken={board.spoken} />
        <div className="wan-stage">
          <AnemoneRing
            heart={letters[0]} order={order} swirl={swirl} idle={swayWhenIdle}
            mood={board.mood} moodKey={board.moodKey} spelled={board.spelled} crowned={tide.rank === 7}
            onLetter={type}
            behind={partnerHere && !solo && <PeekingOtter people={people} label={copy.here(partner)} />}
          >
            {board.fish && <PartnerFish key={`fish${board.fish.key}`} by={board.fish.by} flip={board.fish.key % 2 === 0} />}
          </AnemoneRing>
          {board.rankUp?.rank === 7 && <KingTide key={`king${board.rankUp.key}`} people={solo ? { ...people, partner: null } : people} name={rankName(7)} line={crownLine} />}
        </div>
        {children}
      </div>

      <WordsSheet
        open={sheet === 'words'} onClose={() => onSheet(null)} letters={letters}
        finds={store.finds} pending={store.pending} people={people} solo={solo} fresh={board.fresh}
      />
      <SoundingsSheet
        open={sheet === 'soundings'} onClose={() => onSheet(null)} letters={letters}
        solved={solved} finds={store.finds} onTaken={onSoundings}
      />
      <SettingsSheet open={sheet === 'settings'} onClose={() => onSheet(null)} onHowTo={() => { onSheet(null); howTo.show(); }} />
      <HowTo open={howTo.open} onClose={howTo.hide} people={people} />
    </Screen>
  );
}

/** A hardware keyboard types too, unless something else on the page wants the keys. */
function useKeys(keys: { letters: string; type: (ch: string) => void; backspace: () => void; submit: () => void }): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const at = e.target instanceof HTMLElement ? e.target : null;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || at?.closest('input,textarea,select,[contenteditable="true"]')) return;
      if (document.documentElement.dataset.overlay === 'open') return;
      const ch = e.key.toLowerCase();
      if (ch === 'backspace') keys.backspace();
      else if (ch === 'enter') {
        // A focused button keeps its own Enter, except the letters: there Enter means "add", not "that letter again".
        if (at?.closest('button,a') && !at.closest('.wan-ring')) return;
        e.preventDefault();
        keys.submit();
      } else if (/^[a-z]$/.test(ch)) {
        // Focus rests on whatever opened the last sheet. Whoever spells means the word, so the next Enter adds it.
        if (!at?.closest('.wan-ring')) at?.blur();
        if (keys.letters.includes(ch)) keys.type(ch);
        else wordFx.reject('bump');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}

declare global {
  interface Window {
    /** Development builds only: lets the end-to-end script play without a word list of its own. */
    __anemone?: { letters(): string; words(n: number): string[]; bloom(): string | null; deep(): string | null; max(): number; day(): string };
  }
}

function useDevHook(board: Board): void {
  const { finds, input: { letters, solved, max, ringKey } } = board;
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const taken = new Set(finds.map((f) => f.w));
    const left = (list: readonly string[]): string[] => list.filter((w) => !taken.has(w));
    window.__anemone = {
      letters: () => letters,
      words: (n) => left(solved?.required ?? []).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).slice(0, n),
      bloom: () => left(solved?.fullBlooms ?? []).find((w) => solved?.everyday.has(w)) ?? null,
      deep: () => left(solved?.bonus ?? [])[0] ?? null,
      max: () => max,
      day: () => ringKey.slice(2),
    };
    return () => {
      delete window.__anemone;
    };
  }, [finds, letters, solved, max, ringKey]);
}
