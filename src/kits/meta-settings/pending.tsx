// First-landing bodies for exports whose real module has not replaced them yet. index.ts points each name at its
// real implementation as soon as that lands; this file shrinks to nothing and is then removed.
import type { ReactElement, ReactNode } from 'react';
import type {
  ActionRowProps, BoardingPassState, BuildExportInput, ChoiceRowProps, DeliverResult, DeviceKind, DevicesState,
  ExportFile, ExportProgress, ExportRule, FeedPost, HoldButtonProps, HomeCard, InfoNoteProps, LeaveResult, LinkRowProps,
  MemberId, MutualSwitchDef, MutualSwitchId, MutualSwitchState, PresenceDetail, PrivacyTopic, RaftKeyState, RaftLife,
  RecoveryPrefsState, RedeemInput, RedeemResult, SegmentRowProps, SettingsGroupProps, SettingsSection, ShareLevel,
  StorageHealthState, SwitchRowProps, TimeRowProps,
} from './types';

const none = (): ReactElement => <></>;
const later = (name: string) => Promise.reject(new Error(`meta-settings: ${name} is still being built`));

export const SHARE_ORDER: readonly ShareLevel[] = ['private', 'summary', 'full'];
export const DEFAULT_LEVELS: Readonly<Record<PrivacyTopic, ShareLevel>> = {
  mood: 'summary', goals: 'summary', journal: 'private', play: 'full', presence: 'full', purchases: 'summary',
};
export const minLevel = (a: ShareLevel, b: ShareLevel): ShareLevel =>
  SHARE_ORDER[Math.min(SHARE_ORDER.indexOf(a), SHARE_ORDER.indexOf(b))];
export const useShareLevel = (_t: PrivacyTopic): [ShareLevel, (l: ShareLevel) => void] => ['private', () => {}];
export const partnerMaySee = (_t: PrivacyTopic, _owner: MemberId): ShareLevel => 'private';
export const effectiveShare = (_t: PrivacyTopic, _item?: ShareLevel): ShareLevel => 'private';
export const isSilent = (_t: PrivacyTopic, _item?: ShareLevel): boolean => true;
export function byShareLevel<T>(
  _t: PrivacyTopic, _v: { full: T | (() => T); summary?: T | (() => T) }, _item?: ShareLevel,
): T | null { return null; }
export const postIfShared = (
  _t: PrivacyTopic, _v: { full: FeedPost; summary?: FeedPost }, _item?: ShareLevel,
): Promise<'posted-full' | 'posted-summary' | 'kept-private'> => Promise.resolve('kept-private');
export const shareLevelsReady = (): Promise<void> => Promise.resolve();
export const presenceDetail = (): PresenceDetail => 'napping';
export const shapePresence = (raw: { area?: string; live?: boolean }): { here: boolean; area?: string } =>
  ({ here: raw.live === true });
export const ShareLevelPicker = (_p: { topic: PrivacyTopic; compact?: boolean }): ReactElement => none();
export const ShareCeilingHint = (_p: { topic: PrivacyTopic; itemLevel: ShareLevel }): ReactElement | null => null;
export const WhatTheySeeMap = (): ReactElement => none();

export const defineMutualSwitch = (_d: MutualSwitchDef): void => {};
export const listMutualSwitches = (): MutualSwitchDef[] => [];
export const useMutualSwitch = (_id: MutualSwitchId): MutualSwitchState => ({
  mine: false, active: false, ready: false, setMine: () => later('useMutualSwitch'), canLetThemKnow: false,
  letThemKnow: () => Promise.resolve('not-on'),
});
export const isSwitchActive = (_id: MutualSwitchId): boolean => false;
export const computeActive = (i: { mine: boolean; theirs: boolean; paired: boolean; together: boolean }): boolean =>
  i.mine && i.theirs && i.paired && i.together;
export const MutualSwitchRow = (_p: { id: MutualSwitchId; title: string; blurb: string }): ReactElement => none();
export const MutualGate = (p: { id: MutualSwitchId; children: ReactNode; fallback?: ReactNode }): ReactElement =>
  <>{p.fallback ?? null}</>;

export const registerSettingsSection = (_s: SettingsSection): void => {};
export const SettingsGroup = (p: SettingsGroupProps): ReactElement => <>{p.children}</>;
export const SwitchRow = (_p: SwitchRowProps): ReactElement => none();
export function ChoiceRow<T extends string>(_p: ChoiceRowProps<T>): ReactElement { return none(); }
export function SegmentRow<T extends string>(_p: SegmentRowProps<T>): ReactElement { return none(); }
export const TimeRow = (_p: TimeRowProps): ReactElement => none();
export const LinkRow = (_p: LinkRowProps): ReactElement => none();
export const ActionRow = (_p: ActionRowProps): ReactElement => none();
export const InfoNote = (p: InfoNoteProps): ReactElement => <>{p.children}</>;
export const HoldButton = (_p: HoldButtonProps): ReactElement => none();

export const exportRaft = (_o: { photos: boolean; onProgress?(p: ExportProgress): void }): Promise<{ file: Blob; name: string }> =>
  later('exportRaft');
export const registerExportRule = (_r: ExportRule): void => {};
export const buildExport = (_i: BuildExportInput): { json: ExportFile; photoIds: string[] } => {
  throw new Error('meta-settings: buildExport is still being built');
};
export const deliverFile = (_f: Blob, _n: string): Promise<DeliverResult> => Promise.resolve('cancelled');

export const useRaftKey = (): RaftKeyState => ({ has: false, wordsOnThisPhone: null, make: () => later('useRaftKey'), qrPayload: () => null });
export const useRaftKeyStatus = (): { mine: boolean; theirs: boolean } => ({ mine: false, theirs: false });
export const useBoardingPass = (): BoardingPassState => ({
  allowed: false, current: null, issue: () => Promise.resolve({ ok: false, reason: 'not-allowed' }), cancel: () => Promise.resolve(),
});
export const useRecoveryPrefs = (): RecoveryPrefsState => ({ allowPasses: true, setAllowPasses: () => Promise.resolve(false) });
export const useDevices = (): DevicesState => ({
  devices: [], max: 3, rename: () => Promise.resolve(), remove: () => Promise.resolve(), approveHeld: () => Promise.resolve(),
});
export const redeem = (_i: RedeemInput): Promise<RedeemResult> => Promise.resolve({ ok: false, reason: 'offline' });
export const useRaftLife = (): RaftLife => ({ state: 'together' });
export const leaveRaft = (_o: { erasePrivateNow: boolean }): Promise<LeaveResult> => Promise.resolve({ ok: false, reason: 'offline' });
export const removeEverythingNow = (): Promise<LeaveResult> => Promise.resolve({ ok: false, reason: 'offline' });
export const normalizeWords = (input: string): string[] =>
  input.normalize('NFKC').toLowerCase().split(/[\s,\-]+/).filter(Boolean);
export const wordsToKeyHash = (_w: string[]): Promise<string> => later('wordsToKeyHash');
export const normalizePassCode = (input: string): { code: string; ok: boolean } => {
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return { code, ok: /^[2-9A-HJKMNP-TV-Z]*$/.test(code) };
};
export const deviceKindFromUA = (_ua: string, _touch: number): DeviceKind => 'computer';

export const useStorageHealth = (): StorageHealthState => ({
  persisted: null, canAskToProtect: false, usageBytes: null, quotaBytes: null, photoCacheBytes: null, lastSyncAt: null,
  outbox: 0, online: false, askToProtect: () => Promise.resolve(false), syncNow: () => Promise.resolve(),
  clearPhotoCache: () => Promise.resolve(), refreshLocalCopy: () => Promise.resolve({ ok: false, reason: 'offline' }),
});
export const SettingsScreen = (): ReactElement => none();
export const ComeAboardScreen = (): ReactElement => none();
export const RecoveryPanel = (): ReactElement => none();
export const StorageHealth = (): ReactElement => none();
export const LockerRuntime = (): null => null;
export const useLockerHomeCard = (): HomeCard | null => null;
