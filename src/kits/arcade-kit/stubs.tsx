// Build-order device (spec section 11, step 0): safe placeholders for the parts of the public surface that are
// still being written. index.ts swaps each export over to its real module as it lands; this file shrinks to
// nothing and is deleted before the kit is done.
import { createElement, Fragment, type ReactElement } from 'react';
import type {
  ArcadeGameId, ArcadeLaunch, ArcadeLobbyProps, ArcadeMoment, ArcadeShellProps, BestEntry, ChallengeBannerProps,
  ChallengeButtonProps, ChallengeInput, ChallengeRevealProps, ChallengeView, ComfortLevel, ComfortPickerProps,
  DailyView, GameIconProps, GhostBadgeProps, GhostBlob, HoldingYourSpotProps, HudProps, KelpRopeProps, KelpTugWeek,
  LaunchNoticeProps, LiveLobbyProps, OpenChallengesListProps, OutcomeInput, PartnerPaneProps, ResultCardProps,
  ResultsScreenProps, RewardGrant, Rivalry, RunContext, RunDraft, RunOutcome, RunResult, SealedPair,
  SeriesScoreProps, ShorelineDay, SplitScreenProps, VersusLink, VersusLinkOpts,
} from './types';

const nothing = (): ReactElement => createElement(Fragment);

export function useComfort(_gameId: ArcadeGameId): [ComfortLevel, (next: ComfortLevel) => void] {
  return ['rolling', () => {}];
}
export function usePartnerComfort(_gameId: ArcadeGameId): ComfortLevel {
  return 'rolling';
}
export function useArcadeLaunch(_gameId: ArcadeGameId, _rulesVersion: number): ArcadeLaunch {
  return { kind: 'lobby', clear: () => {} };
}
export async function submitRun(_result: RunResult): Promise<RunOutcome> {
  return { personalBest: false, raftBest: false, rewards: [], countedAs: 'free' };
}
export function useBests(_gameId: ArcadeGameId, _variantId: string): { mine?: BestEntry; partner?: BestEntry; raft?: BestEntry } {
  return {};
}
export function useRivalry(_gameId: ArcadeGameId): Rivalry {
  return { myWins: 0, partnerWins: 0, ties: 0, coopWins: 0 };
}
export async function submitCoopRecord(_g: ArcadeGameId, _k: string, _v: number, _b: 'higher' | 'lower'): Promise<{ record: boolean }> {
  return { record: false };
}
export function useCoopRecord(_gameId: ArcadeGameId, _key: string): number | undefined {
  return undefined;
}
export function useRunDraft(_context: RunContext): { draft?: RunDraft; save(d: { elapsedMs: number; blob: string }): void; clear(): void } {
  return { save: () => {}, clear: () => {} };
}
export function useSealedPair<T>(_scope: string): SealedPair<T> {
  return { theirsIn: false, open: false, put: async () => {}, forceOpen: async () => {} };
}
export async function createChallenge(_input: ChallengeInput): Promise<ChallengeView> {
  throw new Error('arcade-kit: challenges are not available in this build yet');
}
export function useChallenge(_id: string | undefined): ChallengeView | undefined {
  return undefined;
}
export function useOpenChallenges(_filter?: { gameId?: ArcadeGameId }): ChallengeView[] {
  return [];
}
export async function callChallenge(_id: string): Promise<void> {}
export async function withdrawChallenge(_id: string): Promise<void> {}
export function markChallengeSeen(_id: string): void {}
export function useDaily(_raftDay?: string): DailyView | undefined {
  return undefined;
}
export function useShoreline(_limit?: number): ShorelineDay[] {
  return [];
}
export function useGhost(
  _gameId: ArcadeGameId, _variantId: string, _whose: 'partner-best' | 'my-best' | { challengeId: string },
  _rulesVersion?: number,
): GhostBlob | undefined {
  return undefined;
}
export function useKelpTug(): KelpTugWeek {
  return { week: '', myKnots: 0, partnerKnots: 0, together: 0, pull: 0, togetherGoal: 7, togetherFull: false };
}
export async function recordOutcome(_o: OutcomeInput): Promise<void> {}
export async function rewardMoment(_moment: ArcadeMoment, _ctx: { gameId: ArcadeGameId; key?: string; big?: boolean }): Promise<RewardGrant[]> {
  return [];
}
export function useVersusLink<E, V>(_opts: VersusLinkOpts): VersusLink<E, V> {
  return {
    status: 'idle', seed: 0, sharedNow: () => Date.now(), setReady: () => {}, send: () => {},
    onEvent: () => () => {}, publishView: () => {}, finishRound: () => {}, rounds: [],
    series: { myWins: 0, partnerWins: 0, need: 1 }, rematch: () => {}, leave: () => {},
  };
}
export function useShellOtter(): { cheer(ms?: number): void; ouch(ms?: number): void } {
  return { cheer: () => {}, ouch: () => {} };
}

export const ArcadeLobby = (p: ArcadeLobbyProps): ReactElement => createElement('div', null, p.hero, p.extras);
export const ArcadeShell = (p: ArcadeShellProps): ReactElement => createElement('div', null, p.hud, p.children);
export const Hud = (_p: HudProps): ReactElement => nothing();
export const ResultsScreen = (p: ResultsScreenProps): ReactElement => createElement('div', null, p.extra);
export const ResultCard = (_p: ResultCardProps): ReactElement => nothing();
export const ChallengeButton = (_p: ChallengeButtonProps): ReactElement => nothing();
export const ChallengeBanner = (_p: ChallengeBannerProps): ReactElement => nothing();
export const ChallengeReveal = (_p: ChallengeRevealProps): ReactElement => nothing();
export const OpenChallengesList = (_p: OpenChallengesListProps): ReactElement => nothing();
export const LaunchNotice = (_p: LaunchNoticeProps): ReactElement => nothing();
export const ComfortPicker = (_p: ComfortPickerProps): ReactElement => nothing();
export const LiveLobby = (_p: LiveLobbyProps): ReactElement => nothing();
export const PartnerPane = (p: PartnerPaneProps): ReactElement => createElement('div', null, p.children);
export const SeriesScore = (_p: SeriesScoreProps): ReactElement => nothing();
export const SplitScreen = (p: SplitScreenProps): ReactElement => createElement('div', null, p.top, p.divider, p.bottom);
export const HoldingYourSpot = (_p: HoldingYourSpotProps): ReactElement => nothing();
export const GhostBadge = (_p: GhostBadgeProps): ReactElement => nothing();
export const KelpRope = (_p: KelpRopeProps): ReactElement => nothing();
export const GameIcon = (_p: GameIconProps): ReactElement => nothing();
