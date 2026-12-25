// Temporary bodies behind the final public signatures. Each export moves to its real file as it is built;
// this file is deleted when the last one has moved.
import type { ReactElement } from 'react';
import type { Member } from '@/core/sdk';
import type * as T from './types';

const nil = (): ReactElement => <></>;
const ctxError = (): never => {
  throw new Error('us-common-kit: call useUs() first');
};

export function useUs(): T.UsContext { return ctxError(); }
export function WhoChips(_p: { value: T.Who; onChange(v: T.Who): void; allowBoth?: boolean; label?: string; size?: 'sm' | 'md' }): ReactElement { return nil(); }
export function WhoDot(_p: { who: T.Who; size?: number; label?: boolean }): ReactElement { return nil(); }
export function whoColor(_who: T.Who): string { return 'currentColor'; }
export function useTogetherProfile(): [T.TogetherProfile, (patch: T.ProfilePatch) => void] { return ctxError(); }
export function ProfileSheet(_p: { open: boolean; onClose(): void; focus?: 'since' | 'places' | 'week' }): ReactElement { return nil(); }
export function useUsNumbers(): Record<T.UsNumber, number> { return ctxError(); }
export function useKeyDates(_q?: { includeRemoved?: boolean }): T.KeyDate[] { return []; }
export function saveKeyDate(_d: T.KeyDateInput): Promise<string> { return Promise.resolve(''); }
export function removeKeyDate(_id: string): Promise<void> { return Promise.resolve(); }
export function restoreKeyDate(_id: string): Promise<void> { return Promise.resolve(); }
export function openRef(_ref: T.UsRef, _o?: { thread?: boolean }): void {}
export function RefChip(_p: { target: T.UsRef; size?: 'sm' | 'md'; onPress?(): void }): ReactElement { return nil(); }
export function canHandoff(_to: T.UsModuleId, _action?: T.HandoffAction): boolean { return false; }
export function handoff(_h: T.Handoff): void {}
export function useHandoff<A extends T.HandoffAction>(_action: A): { draft: T.HandoffDraft<A>; done(): void } | null { return null; }
export function keep(_k: T.KeepInput, _o?: { auto?: boolean }): Promise<T.KeepResult> { return Promise.resolve({ ok: false, reason: 'invalid' }); }
export function unkeep(_source: T.UsRef): Promise<void> { return Promise.resolve(); }
export function isKept(_source: T.UsRef): boolean { return false; }
export function useIsKept(_source: T.UsRef): boolean { return false; }
export function setMySide(_source: T.UsRef, _line: string | null): Promise<void> { return Promise.resolve(); }
export function useKeepsakes(_q?: T.KeepsakeQuery): T.Keepsake[] { return []; }
export function ThreadButton(_p: { target: T.UsRef; compact?: boolean; onOpen?(): void }): ReactElement { return nil(); }
export function ThreadSheet(_p: { target: T.UsRef; open: boolean; onClose(): void }): ReactElement { return nil(); }
export function useThread(_target: T.UsRef): T.Comment[] { return []; }
export function useThreadCount(_target: T.UsRef): number { return 0; }
export function postComment(_target: T.UsRef, _c: { text?: string; sticker?: string }): Promise<string> { return Promise.resolve(''); }
export function ReactionRow(_p: { target: T.UsRef; palette?: string[]; size?: 'sm' | 'md'; align?: 'start' | 'end' }): ReactElement { return nil(); }
export function useReactions(_target: T.UsRef): { mine?: string; theirs?: string } { return {}; }
export function react(_target: T.UsRef, _emoji: string | null): Promise<void> { return Promise.resolve(); }
export function giveThanks(_t: T.ThanksInput): Promise<string> { return Promise.resolve(''); }
export function takeBackStamp(_about: T.UsRef): Promise<void> { return Promise.resolve(); }
export function openThanks(_id: string): Promise<void> { return Promise.resolve(); }
export function useThanks(_q?: T.ThanksQuery): T.ThanksView[] { return []; }
export function ThanksStamp(_p: { about: T.UsRef; to: T.MemberId; compact?: boolean }): ReactElement { return nil(); }
export function CurrentChips(_p: { value?: T.CareCurrent; onChange(v?: T.CareCurrent): void }): ReactElement { return nil(); }
export function useSky(_member: T.MemberId): T.Sky | null { return null; }
export function setSky(_s: T.SkyInput, _o?: { hours?: number; tell?: boolean }): Promise<void> { return Promise.resolve(); }
export function clearSky(): Promise<void> { return Promise.resolve(); }
export function SkyGlyph(_p: { kind: T.SkyKind; size?: number }): ReactElement { return nil(); }
export function SkyBadge(_p: { member: T.MemberId; size?: 'sm' | 'md'; showEmpty?: boolean }): ReactElement { return nil(); }
export function sendWave(_preset: T.WavePreset, _about?: T.UsRef): Promise<T.WaveResult> { return Promise.resolve('no-partner'); }
export function useWavesLeftToday(): number { return 3; }
export function useIncomingWaves(): { waves: T.IncomingWave[]; markSeen(): void } { return { waves: [], markSeen() {} }; }
export function WaveButton(_p: { about?: T.UsRef; presets?: T.WavePreset[]; variant?: 'ghost' | 'secondary'; label?: string }): ReactElement { return nil(); }
export function WaveLanding(): ReactElement | null { return null; }
export function moment(_kind: T.UsMomentKind, _opts?: T.MomentOpts): void {}
export function hasMoment(_kind: T.UsMomentKind, _key: string): boolean { return false; }
export function TwoSkies(_p: { compact?: boolean }): ReactElement | null { return null; }
export function timeForBoth(_at: number): T.TimeForBoth { return { mine: '', theirs: '', sameDay: true, theirDayOffset: 0 }; }
export function Sticker(_p: { id: string; size?: number }): ReactElement { return nil(); }
export function StickerGrid(_p: { onPick(id: string): void }): ReactElement { return nil(); }
export function SyncWave(_p: { pending: boolean; size?: number }): ReactElement | null { return null; }
export type { Member };
