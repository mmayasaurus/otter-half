// Temporary minimal bodies behind the final public signatures; each is replaced by its real module.
import type { ReactNode, ReactElement } from 'react';
import { createElement, Fragment } from 'react';
import { PartyError } from './types';
import type * as T from './types';

const off = <R>(): Promise<R> => Promise.reject(new PartyError('no-provider'));

export function PartyProviders(p: { moduleId: T.ModuleId; children: ReactNode }): ReactElement {
  return createElement(Fragment, null, p.children);
}
export function createSession<Cfg, Step>(_init: T.NewSession<Cfg, Step>): Promise<T.PartySession<Cfg, Step>> { return off(); }
export function ensureHandoffSession<Cfg, Step>(_launch: T.PartyLaunch,
  _make: () => Promise<Omit<T.NewSession<Cfg, Step>, 'id' | 'launch'>>): Promise<T.PartySession<Cfg, Step>> { return off(); }
export function useSession<Cfg = unknown, Step = unknown, Sum = unknown>(_id: string | null | undefined): T.SessionView<Cfg, Step, Sum> {
  return { status: 'loading', withdraw: off, markWatched: off };
}
export function useModuleSessions(_moduleId: T.ModuleId): T.ModuleSessions {
  return { forMe: [], mineWaiting: [], toReveal: [], resumable: [], recent: [], banked: 0, canBank: true };
}
export function usePartyWaiting(): T.PartyWaiting { return { total: 0, byModule: {}, sessions: [] }; }
export function useSealedStep<A, P = never>(_sessionId: string, _step: number, _opts?: { as?: T.MemberId }): T.SealedStep<A, P> {
  return { status: 'loading', partnerSealed: false, revealed: false, watched: false, delivery: 'none', canUnseal: false,
    seal: off, unseal: off, markWatched: off };
}
export function useSealedAll<A, P = never>(_sessionId: string, _opts?: { as?: T.MemberId }): T.SealedAll<A, P> {
  return { mine: [], partner: [], revealedSteps: [], allRevealed: false };
}
export function usePartnerState(_sessionId: string, _step?: number): T.PartnerState { return { state: 'away', touch() {} }; }
export function finishPlay<Sum>(_target: T.Finishable, _input: T.FinishInput<Sum>): Promise<T.FinishResult> { return off(); }
export function useFinishReceipt(_targetId: string | null | undefined): T.FinishResult | undefined { return undefined; }
export function leaveTo(_returnTo: T.DeepLink): void {}
export function notifyPartner(_target: T.Finishable, _kind: 'turn' | 'waiting' | 'reveal' | 'invite', _text: string): Promise<void> { return off(); }
export function rewardDeckComplete(_p: { moduleId: T.ModuleId; deckId: string; cycle: number; deckTitle: string }): Promise<void> { return off(); }
export function usePartyStats(_moduleId: T.ModuleId | '_party'): T.PartyStats { return { me: {}, partner: {}, sum: {}, max: {}, best: {} }; }
export function usePartyEntry(): T.PartyEntry | null { return null; }
export function usePartyLaunch(): T.PartyLaunch | null { return null; }
export function useHandoffResult(_playlistId: string, _stepIndex: number): T.HandoffResult | undefined { return undefined; }
export function useAvailableGames(): T.PartyGame[] { return []; }
export function saveKeepsake(_k: T.NewKeepsake, _opts?: { id?: string; announce?: boolean; quiet?: boolean }): Promise<T.Keepsake> { return off(); }
export function useKeepsakes(_filter?: { moduleId?: T.ModuleId; kind?: T.KeepsakeKind; limit?: number }): T.Keepsake[] { return []; }
export function heartKeepsake(_id: string, _on: boolean): Promise<void> { return off(); }
export function removeKeepsake(_id: string): Promise<void> { return off(); }
export function useStoryQueue(): T.StoryQueue { return { items: [], add: off, markTold: off, remove: off }; }
export function giveStamp(_to: T.MemberId, _stamp: T.Stamp,
  _ctx: { moduleId: T.ModuleId; label: string; roundKey?: string; quiet?: boolean }): Promise<void> { return off(); }
export function removeStamp(_roundKey: string): Promise<void> { return off(); }
export function useStamps(): T.StampGiven[] { return []; }
