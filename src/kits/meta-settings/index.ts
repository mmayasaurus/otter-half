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

export {
  // 3.1 share levels
  SHARE_ORDER, DEFAULT_LEVELS, minLevel, useShareLevel, partnerMaySee, effectiveShare, isSilent, byShareLevel,
  postIfShared, shareLevelsReady, presenceDetail, shapePresence, ShareLevelPicker, ShareCeilingHint, WhatTheySeeMap,
  // 3.2 mutual switches
  defineMutualSwitch, listMutualSwitches, useMutualSwitch, isSwitchActive, computeActive, MutualSwitchRow, MutualGate,
  // 3.3 settings sections
  registerSettingsSection, SettingsGroup, SwitchRow, ChoiceRow, SegmentRow, TimeRow, LinkRow, ActionRow, InfoNote,
  HoldButton,
  // 3.4 export
  exportRaft, registerExportRule, buildExport, deliverFile,
  // 3.5 recovery, devices and leaving
  useRaftKey, useRaftKeyStatus, useBoardingPass, useRecoveryPrefs, useDevices, redeem, useRaftLife, leaveRaft,
  removeEverythingNow, normalizeWords, wordsToKeyHash, normalizePassCode, deviceKindFromUA,
  // 3.6 storage health and shell-mounted pieces
  useStorageHealth, SettingsScreen, ComeAboardScreen, RecoveryPanel, StorageHealth, LockerRuntime, useLockerHomeCard,
} from './pending';
