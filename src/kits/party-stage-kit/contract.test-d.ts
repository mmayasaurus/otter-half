// Compile-only: every export must stay assignable to the signature published in the party overview (section 4.3).
// `node scripts/check.mjs party-stage-kit` type-checks this file; nothing here runs.
import type { JSX, ReactNode } from 'react';
import * as kit from './index';

type Who = { id: string; name: string; color: string };
type Contract = {
  SessionShell: (p: { title: string; step?: number; steps?: number; me: Who; partner: Who;
    partnerState?: 'away' | 'here' | 'thinking' | 'sealed'; onExit: () => void;
    menu?: ReactNode; footer?: ReactNode; children: ReactNode }) => JSX.Element;
  PartnerOtter: (p: { who: Who; mood?: 'idle' | 'curious' | 'delighted' | 'smug' | 'sleepy'; size?: number }) => JSX.Element;
  PromptCard: (p: { text: string; eyebrow?: string; depth?: 1 | 2 | 3 | 4; from?: Who; note?: string;
    size?: 'md' | 'lg'; actions?: ReactNode }) => JSX.Element;
  DepthBadge: (p: { depth: 1 | 2 | 3 | 4 }) => JSX.Element;
  FilterChips: <T extends string>(p: { options: { id: T; label: string }[]; value: T[];
    onChange: (v: T[]) => void; single?: boolean }) => JSX.Element;
  ChoiceRow: <T extends string>(p: { options: { id: T; label: string; sub?: string }[]; value?: T;
    onPick: (id: T) => void; layout?: 'two' | 'four' | 'stack'; disabled?: boolean;
    allowOther?: { value?: string; onChange: (text: string) => void } }) => JSX.Element;
  PredictRow: <T extends string>(p: { label: string; options: { id: T; label: string }[]; value?: T;
    onPick: (id: T) => void }) => JSX.Element;
  BecauseInput: (p: { value: string; onChange: (v: string) => void; max?: number; placeholder?: string }) => JSX.Element;
  SealButton: (p: { ready: boolean; sealed: boolean; onSeal: () => void; onUnseal?: () => void }) => JSX.Element;
  SealedBubble: (p: { state: 'empty' | 'mine' | 'theirs' | 'both'; who?: Who; count?: number; onOpen?: () => void }) => JSX.Element;
  RevealStage: (p: { left: ReactNode; right: ReactNode; me: Who; partner: Who;
    verdict?: 'twin' | 'split' | 'discovery' | 'none'; caption?: string; onDone?: () => void;
    reducedMotion?: boolean }) => JSX.Element;
  FollowUp: (p: { text: string; onTellMeLater?: () => void; onTalking?: () => void }) => JSX.Element;
  StampTray: (p: { onStamp: (s: 'funniest' | 'sweetest' | 'unhinged') => void; given?: string }) => JSX.Element;
  HostLine: (p: { text: string }) => JSX.Element;
  WaitingPanel: (p: { headline: string; actions: { label: string; onPress: () => void; hint?: string }[] }) => JSX.Element;
  PassThePhone: (p: { to: Who; onReady: () => void }) => JSX.Element;
  TalkingOverlay: (p: { onResume: () => void }) => JSX.Element;
  SummaryCard: (p: { title: string; lines: string[]; splits?: { label: string; a: string; b: string }[];
    rewards?: { shells: number; pearls: number }; primary: { label: string; onPress: () => void };
    secondary?: { label: string; onPress: () => void }; children?: ReactNode }) => JSX.Element;
  ReadAloudBook: (p: { title: string; pages: { text: string; by?: Who; highlights?: { word: string; by: Who }[] }[];
    onClose: () => void; onSave?: () => void }) => JSX.Element;
  KeepsakeTile: (p: { kind: string; title: string; subtitle?: string; preview?: ReactNode; onOpen: () => void }) => JSX.Element;
  Meter: (p: { value: number; of: number; label: string; stars?: 0 | 1 | 2 | 3 }) => JSX.Element;
  CountdownRing: (p: { ms: number; total: number; calm?: boolean }) => JSX.Element;
  partySfx: { seal(): void; pop(): void; twin(): void; discovery(): void; stamp(): void; pageTurn(): void };
};

export const contract: Contract = kit;
