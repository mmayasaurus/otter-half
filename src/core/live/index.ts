// @/core/live — realtime sessions for two phones, and durable rooms for games played in rounds.
// Reference with a lifecycle diagram and worked examples: docs/api/live.md

// Live session (both online; host-authoritative)
export { useLiveSession, liveChannelName } from './useLiveSession';
export type { LiveSession, LiveSessionOptions } from './useLiveSession';
export { useLiveNow, isLiveNow } from './now';
export { LiveEngine } from './engine';
export type {
  LivePhase,
  LiveEndReason,
  LiveDropPolicy,
  LiveInitContext,
  LiveReduceContext,
  LiveTickContext,
  LiveTransport,
  LiveEngineOptions,
  LiveView,
} from './engine';

// Components
export { LiveLobby } from './LiveLobby';
export type { LiveLobbyProps } from './LiveLobby';
export { CountdownOverlay } from './CountdownOverlay';
export type { CountdownOverlayProps } from './CountdownOverlay';
export { ReconnectOverlay } from './ReconnectOverlay';
export type { ReconnectOverlayProps } from './ReconnectOverlay';

// Durable rooms and sealed rounds (any schedule)
export { useRoom, useSealedRound, roomCollection } from './room';
export type { Room, RoomFlags, SealedRound } from './room';
export {
  createRoom,
  normalizeRoom,
  updateRoomState,
  advanceRound,
  resetRoom,
  hasMark,
  allMarked,
  roundKey,
  sealedDocId,
  sealedRoundView,
} from './roomLogic';
export type { RoomData, RoomMarks, RoomMarkKind, SealedRoundView, SealedDocLike } from './roomLogic';

// Lower-level helpers
export { syncedCountdown, countdownStart, playElapsed, secondsLeft } from './countdownMath';
export type { SyncedCountdown, CountdownOptions } from './countdownMath';
export { useSyncedClock, useSyncedCountdown } from './clock';
export { useEphemeralState } from './useEphemeralState';
export type { EphemeralMeta, EphemeralOptions } from './useEphemeralState';
export { isNewer, nextStamp, mergeLww } from './ephemeralLogic';
export type { LwwStamp, LwwValue } from './ephemeralLogic';
export { createLatencyEstimator } from './latency';
export type { LatencyEstimator } from './latency';
export { useLatency } from './useLatency';
export type { LatencyReading } from './useLatency';
export { createRateLimiter, createLatestThrottle } from './rateLimit';
export type { RateLimiter, RateLimiterOptions, LatestThrottle, TimerApi } from './rateLimit';
export { electInitial, pickClaim, resolveClaims } from './host';
export type { HostClaim } from './host';
export {
  createSnapshotSequencer,
  createSnapshotReceiver,
  replay,
  dropAcked,
  jsonSize,
  SNAPSHOT_SOFT_LIMIT,
  SNAPSHOT_HARD_LIMIT,
} from './snapshots';
export type { SnapshotFrame, SnapshotSequencer, SnapshotReceiver, PendingInput } from './snapshots';
