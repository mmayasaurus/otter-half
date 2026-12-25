// Temporary bodies behind the public surface while the real modules are written (first minutes of the build).
// Every export here is replaced by its real module; this file is deleted before the kit is finished.
import type { ReactNode } from 'react';
import type {
  AnswerValue, CustomPrompt, Deal, DealOptions, DealRef, DealtCard, Depth, DialDepth, EchoSource, LocalDay, MemberId,
  Pack, PackKind, Prompt, PromptWho, SessionOptions, TopicTag,
} from './types';

type What = PackKind | PackKind[] | string[];
type Host = { feature: string; link: string };

export function useReady(_what: What): boolean { return false; }
export function useDepthDial(): { mine: DialDepth; setMine(d: DialDepth): void; effective: DialDepth } {
  return { mine: 2, setMine() {}, effective: 2 };
}
export function useTopicSwitches(): {
  isOn(tag: TopicTag): boolean; mine(tag: TopicTag): boolean; setMine(tag: TopicTag, on: boolean): void;
  isMuted(tag: TopicTag): boolean; muteQuietly(tag: TopicTag, on: boolean): void;
} {
  return { isOn: () => false, mine: () => false, setMine() {}, isMuted: () => false, muteQuietly() {} };
}
export function useDivePact(_slot: string | null, _mode: 'two-phones' | 'one-phone'): {
  mine: boolean; setMine(on: boolean): void; confirmBoth(): void; agreed: boolean; clear(): void;
} {
  return { mine: false, setMine() {}, confirmBoth() {}, agreed: false, clear() {} };
}
export function useDeal(ref: DealRef | null, _opts: DealOptions | SessionOptions | null): Deal {
  return {
    slot: ref ? `${ref.scope}.${ref.day}${ref.n ? `.${ref.n}` : ''}` : '', status: 'loading', cards: [], depth: 1,
    recycled: false, swap: () => 'none-left', retire() {}, hold() {}, release() {}, isCurrent: () => true,
    surfaceFrom() {}, unveil() {},
  };
}
export function useRetired(): { id: string; text: string }[] { return []; }
export function useCustomPrompts(): {
  mine: CustomPrompt[]; theirsWaiting: number;
  add(text: string, o: { for: PromptWho; depth: DialDepth; topics?: TopicTag[] }): Promise<string>;
  edit(id: string, patch: { text?: string; depth?: DialDepth; topics?: TopicTag[]; for?: PromptWho }): Promise<void>;
  remove(id: string): Promise<void>;
} {
  return { mine: [], theirsWaiting: 0, add: async () => '', edit: async () => {}, remove: async () => {} };
}

export function PromptCard(_p: {
  prompt: Prompt | CustomPrompt | DealtCard; size?: 'full' | 'compact' | 'table'; showWhy?: boolean | 'toggle';
  onSwap?(): void; onRetire?(): void; onUnveil?(): void;
  extraActions?: { label: string; icon?: ReactNode; onSelect(): void }[];
}): React.JSX.Element { return <div />; }
export function AnswerInput(_p: {
  prompt: Prompt; value: AnswerValue | undefined; onChange(v: AnswerValue | undefined): void;
  mode?: 'answer' | 'guess'; echo?: boolean; autoFocus?: boolean; disabled?: boolean;
}): React.JSX.Element { return <div />; }
export function AnswerView(_p: { prompt: Prompt; value: AnswerValue; by: MemberId; compact?: boolean }): React.JSX.Element { return <div />; }
export function AnswerPairView(_p: { prompt: Prompt; mine?: AnswerValue; theirs?: AnswerValue }): React.JSX.Element { return <div />; }
export function DepthBadge(_p: { depth: Depth; size?: 'sm' | 'md' }): React.JSX.Element { return <span />; }
export function DepthDial(_p: { compact?: boolean }): React.JSX.Element { return <div />; }
export function TopicSwitches(_p: { showMutes?: boolean }): React.JSX.Element { return <div />; }
export function DivePact(_p: { slot: string; mode: 'two-phones' | 'one-phone'; minutes: 5 | 10 | 15 | 25 }): React.JSX.Element { return <div />; }
export function PromptComposer(_p: { host: Host; onAdded?(id: string): void }): React.JSX.Element { return <div />; }
export function PromptSettings(_p: { host: Host }): React.JSX.Element { return <div />; }

export function listPacks(_kind?: PackKind): Pack[] { return []; }
export async function prepare(_what: What): Promise<void> {}
export function getPrompt(_id: string): Prompt | undefined { return undefined; }
export async function loadPrompt(_id: string): Promise<Prompt | undefined> { return undefined; }
export function packAvailability(_pack: Pack): { open: boolean; reason?: 'topic' | 'depth'; playable: number } {
  return { open: true, playable: 0 };
}
export function allowedForMe(_p: Prompt, _o?: { cap?: Depth }): boolean { return true; }
export function dealOne(_opts: DealOptions): Prompt | null { return null; }
export function dealSession(_opts: SessionOptions): Prompt[] { return []; }
export function swap(_current: Prompt, _opts: DealOptions): Prompt | null { return null; }
export function markSeen(_promptId: string, _scope: string, _kind?: 'shown' | 'passed'): void {}
export function retire(_promptId: string): void {}
export function unretire(_promptId: string): void {}
export function pickEcho<T extends EchoSource>(_answered: T[], _today: LocalDay, _seed: string): T | null { return null; }
