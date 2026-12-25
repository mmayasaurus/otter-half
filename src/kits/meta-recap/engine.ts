// Which engine the hooks and screens talk to. live.ts installs the real one; tests and the demo page install a
// fake, so a screen never has to know.
import { createContext, createElement, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';
import type { KeepsakeCard, MemberId } from './types';
import type { Receipt } from './port';
import type { RecapStore } from './store';

/** Two pieces drawn by sibling kits. */
export interface Parts {
  RewardChips: ComponentType<{ receipt: Receipt; anchor?: 'top' | 'inline' }>;
  KeepsakeCardView: ComponentType<{ card: KeepsakeCard; size?: 'thumb' | 'full' }>;
}
export interface Engine {
  store: RecapStore;
  parts: Parts;
  /** Otter looks by member, me first. */
  useOtters: () => { id: MemberId; name: string; look: OtterLook }[];
  /** True once both answers of that Raft Day are open in the Almanac. */
  useAnswersOpen: (n: number) => boolean;
}

let installed: Engine | null = null;

export function installEngine(engine: Engine): void {
  installed = engine;
}
export function getEngine(): Engine {
  if (!installed) throw new Error('meta-recap: no engine is installed; import the kit through its index');
  return installed;
}

/** Lets the demo page show two phones side by side. */
export const EngineContext = createContext<Engine | null>(null);
export function EngineProvider({ engine, children }: { engine: Engine; children: ReactNode }): ReactElement {
  return createElement(EngineContext.Provider, { value: engine }, children);
}
