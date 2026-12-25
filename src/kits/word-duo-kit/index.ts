// word-duo-kit — Duo Patterns. The only public entry of the kit (spec: docs/specs/word/word-duo-kit.md, section 3).
// TEMPORARY first-minutes surface: final names and signatures, bodies being filled in file by file.
import type { ReactElement } from 'react';
import type { Json } from '@/core/sdk';
import { DuoError } from './types';
import type {
  BothPlayedTally, DayKey, DuoLineKind, GhostBarProps, GhostEvent, GhostRecorder, GhostRun, HintGiftSheetProps,
  HintGiftsHandle, MailListProps, MailStatus, MemberId, MomentPlan, MomentResult, PuzzleHandle, PuzzleMailHandle,
  PuzzleOpts, RaftDay, RaftDayConfig, SaveGhostOpts, SealedHandle, SealedOpts, SealedPhase, SealedRevealCardProps,
  SealedWaitingProps, StoredPuzzle, TeaseBannerProps, WordEvent,
} from './types';

export * from './types';

const pending = (): never => {
  throw new DuoError('not-ready', 'word-duo-kit is still being built');
};

export const ROLLOVER_HOUR = 4;
export const CLOSE_GRACE_MS = 30 * 60_000;
export function raftDayKey(_atServerMs?: number): DayKey { return pending(); }
export function raftDayStart(_dayKey: DayKey): number { return pending(); }
export function raftDayClose(_dayKey: DayKey): number { return pending(); }
export function raftSeed(_moduleId: string, _kind: string, _key: string): number { return pending(); }
export function dailySeed(_moduleId: string, _kind: string, _dayKey: DayKey): number { return pending(); }
export function useRaftDay(): RaftDay { return pending(); }
export function dayKeyAt(_ms: number, _cfg: RaftDayConfig): DayKey { return pending(); }
export function dayStartAt(_dayKey: DayKey, _cfg: RaftDayConfig): number { return pending(); }

export function usePuzzle<T extends Json>(_moduleId: string, _key: string, _generate: (seed: number) => T,
  _opts: PuzzleOpts): PuzzleHandle<T> { return pending(); }
export function ensurePuzzle<T extends Json>(_moduleId: string, _key: string, _generate: (seed: number) => T,
  _opts: PuzzleOpts): Promise<StoredPuzzle<T>> { return pending(); }

export function useSealedRound<R extends Json>(_moduleId: string, _roundId: string, _opts?: SealedOpts):
  SealedHandle<R> { return pending(); }
export function sealedPhase(_i: { myDone: boolean; theirDone: boolean; theirsReadable: boolean; closed: boolean;
  seen: boolean }): SealedPhase { return pending(); }
export function sealBlob(_value: Json, _salt: string): string { return pending(); }
export function openBlob<T>(_blob: string, _salt: string): T | null { return pending(); }
export function SealedRevealCard(_props: SealedRevealCardProps): ReactElement | null { return null; }
export function SealedWaiting(_props: SealedWaitingProps): ReactElement | null { return null; }
export function TeaseBanner(_props: TeaseBannerProps): ReactElement | null { return null; }
export function duoLine(_kind: DuoLineKind, _roundId: string, _vars?: Record<string, string | number>): string {
  return pending();
}

export function createGhostRecorder(_clock?: () => number, _by?: MemberId): GhostRecorder { return pending(); }
export function useGhostRecorder(): GhostRecorder { return pending(); }
export function saveGhost(_moduleId: string, _roundId: string, _run: GhostRun, _opts?: SaveGhostOpts):
  Promise<{ saved: boolean }> { return pending(); }
export function useGhost(_moduleId: string, _roundId: string, _who?: 'partner' | 'me'): GhostRun | null {
  return pending();
}
export function ghostIndexAt(_run: GhostRun, _elapsedMs: number): number { return pending(); }
export function ghostAt(_run: GhostRun, _elapsedMs: number): { events: GhostEvent[]; score: number; done: boolean } {
  return pending();
}
export function GhostBar(_props: GhostBarProps): ReactElement | null { return null; }

export function useHintGifts(_moduleId: string, _puzzleKey: string): HintGiftsHandle { return pending(); }
export function HintGiftSheet(_props: HintGiftSheetProps): ReactElement | null { return null; }

export function usePuzzleMail<Pub extends Json, Secret extends Json = never>(_moduleId: string):
  PuzzleMailHandle<Pub, Secret> { return pending(); }
export function sweepMail(_moduleId: string): Promise<number> { return pending(); }
export function nextMailStatus(_current: MailStatus, _action: 'open' | 'solve' | 'give-up',
  _actor: 'author' | 'recipient'): MailStatus | null { return pending(); }
export function MailList(_props: MailListProps): ReactElement | null { return null; }

export function wordMoment(_moduleId: string, _event: WordEvent): Promise<MomentResult> { return pending(); }
export function planMoment(_moduleId: string, _event: WordEvent,
  _ctx: { meId: MemberId; hasPartner: boolean; title: string }): MomentPlan { return pending(); }
export function useBothPlayedTally(_moduleId: string): BothPlayedTally { return pending(); }

export function DuoSettings(): ReactElement | null { return null; }
