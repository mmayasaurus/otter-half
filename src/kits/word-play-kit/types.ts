// Shared public types of the Play Surface. No runtime code.
import type { ReactNode } from 'react';
import type { CheckResult, Mark, MemberId, Word } from '@/kits/word-kit';

/** 32, 44, 56 px squares; 'fill' = fill the parent grid cell. */
export type TileSize = 'sm' | 'md' | 'lg' | 'fill';
export type TileState = 'idle' | 'picked' | 'locked' | 'ghost';
export type TraceMode = 'adjacent' | 'line';
export type TraceOutcome = 'ok' | 'repeat' | 'bad';
export type ToastKind = 'unknown' | 'repeat' | 'short' | 'rule' | 'deep-find' | 'nice';
export type KeyboardLayout = 'qwerty' | 'abc';

export interface OwnerStyle {
  memberId: MemberId;
  name: string;
  color: string;
  initial: string;
  pattern: 'solid' | 'dashed';
  isMe: boolean;
}

export interface TraceHighlight {
  path: number[];
  owner: MemberId;
  id?: string;
  /** default 'found' */
  tone?: 'found' | 'live' | 'hint';
}

/** Suggested channel message for relaying a live path on the feature's own channel. */
export interface TraceEcho {
  path: number[];
  done?: TraceOutcome;
}

export interface FoundItem {
  word: Word;
  by: MemberId;
  score?: number;
  deep?: boolean;
  shared?: boolean;
}

export interface HowToStep {
  art?: ReactNode;
  text: string;
}

export type FailReason = 'not-letters' | 'too-short' | 'too-long' | 'rule' | 'repeat' | 'unknown';
export type EntryResult =
  | CheckResult
  | { ok: false; word: null; canVouch: false; reason: 'not-ready' | 'empty' };

export interface WordEntryOptions {
  /** for recordFind and vouch asks */
  moduleId: string;
  /** cap for type(); default rules.maxLength ?? 8 */
  maxLength?: number;
  /** default 'ok' */
  clearOn?: 'ok' | 'always' | 'never';
  /** default true; false = no toasts (fx still play) */
  toasts?: boolean;
  /** say('nice') on an accepted word; default false */
  praise?: boolean;
  /** default true */
  recordFinds?: boolean;
  /** copy overrides */
  messages?: Partial<Record<FailReason, string | ((word: Word | null) => string)>>;
  onAccept?: (r: Extract<CheckResult, { ok: true }>) => void;
  onReject?: (r: EntryResult) => void;
}

export type { CheckResult, Mark, MemberId, Word };
