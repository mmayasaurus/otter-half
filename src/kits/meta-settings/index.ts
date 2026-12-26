// The Locker (meta-settings): settings, privacy, recovery and export. Public entry of the kit; the platform
// re-exports all of it as `@/core/consent`. Reference with examples: README.md in this folder.
export type {
  MemberId, DayKey, DeepLink, IconSpec,
  ShareLevel, PrivacyTopic, PresenceDetail, FeedPost,
  MutualSwitchId, MutualSwitchDef, MutualSwitchState, LetThemKnowResult,
  SettingsSection, SettingsGroupProps, SwitchRowProps, ChoiceRowProps, SegmentRowProps, TimeRowProps, LinkRowProps,
  ActionRowProps, InfoNoteProps, HoldButtonProps,
  ExportProgress, ExportDoc, ExportRule, ExportFile, BuildExportInput, DeliverResult,
  DeviceKind, Device, RaftKeyState, IssuePassResult, BoardingPassState, RecoveryPrefsState, DevicesState,
  RedeemResult, RedeemInput, RaftLife, LeaveResult,
  StorageHealthState, HomeCard,
  PrivacyDoc, ConsentDoc, FlagsDoc, LifeDoc,
} from './types';

// ---- 3.1 share levels
export { SHARE_ORDER, DEFAULT_LEVELS, minLevel } from './privacy/levels';
export {
  useShareLevel, partnerMaySee, effectiveShare, isSilent, byShareLevel, postIfShared, shareLevelsReady, presenceDetail,
  shapePresence,
} from './privacy/store';
export { ShareLevelPicker, ShareCeilingHint } from './privacy/ShareLevelPicker';

// ---- 3.2 mutual switches
export { computeActive } from './consent/logic';
export { defineMutualSwitch, listMutualSwitches, useMutualSwitch, isSwitchActive } from './consent/store';
export { MutualSwitchRow } from './consent/MutualSwitchRow';
export { MutualGate } from './consent/MutualGate';

// ---- 3.3 settings sections
export { registerSettingsSection } from './sections/registry';
export {
  SettingsGroup, SwitchRow, ChoiceRow, SegmentRow, TimeRow, LinkRow, ActionRow, InfoNote, HoldButton,
} from './sections/rows';

// ---- 3.4 export
export { exportRaft, registerExportRule } from './data/exportRaft';
export { buildExport } from './data/export';
export { deliverFile } from './data/deliver';

// ---- 3.5 recovery, devices and leaving
export { useRaftKey, useRaftKeyStatus, redeem } from './recovery/key';
export { useBoardingPass, useRecoveryPrefs, useDevices, linkAnotherDevice } from './recovery/hooks';
export { NotAvailableError } from './recovery/unavailable';
export { useRaftLife, leaveRaft, keepRaft, removeEverythingNow } from './data/life';
export { normalizeWords, wordsToKeyHash } from './recovery/words';
export { normalizePassCode } from './recovery/pass';
export { deviceKindFromUA } from './recovery/device';

// ---- 3.6 storage health and shell-mounted pieces; whole screens arrive in their own chunk
export { useStorageHealth } from './data/health';
export { useLockerHomeCard } from './runtime/homeCard';
export { SettingsScreen, ComeAboardScreen, RecoveryPanel, StorageHealth, LockerRuntime, WhatTheySeeMap } from './lazy';
