// The Tide's seat at the table. It answers as the bot kit does, with one courtesy: when it is the Tide's job to deal, it
// waits until there has been time to look at the cards that were left over.
import { connectBot } from '@/kits/table-bot-kit';
import type { ShellBotHandle } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import type { CrazyMove, CrazyState } from './rules';

const BEFORE_DEAL_MS = 4200;

/** Exported for the test: any handle, made patient. */
export function patient(inner: ShellBotHandle<CrazyState, CrazyMove>, waitMs = BEFORE_DEAL_MS): ShellBotHandle<CrazyState, CrazyMove> {
  let pace = 1;
  return {
    choose: async (view, seat, level, seed) => {
      if (view.phase === 'between' && pace > 0) await new Promise((done) => setTimeout(done, waitMs * pace));
      return inner.choose(view, seat, level, seed);
    },
    hint: (view, seat) => inner.hint?.(view, seat) ?? Promise.resolve(null),
    dispose: () => inner.dispose(),
    setPace: (multiplier) => {
      pace = multiplier;
      inner.setPace?.(multiplier);
    },
    get status() {
      return inner.status;
    },
    subscribe: (listener) => inner.subscribe?.(listener) ?? (() => {}),
  };
}

export const connectTide = (): ShellBotHandle<CrazyState, CrazyMove> =>
  patient(connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec));
