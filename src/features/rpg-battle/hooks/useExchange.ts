// Takes one exchange out of the run and keeps it until it has been shown, whatever arrives in the meantime.
import { useCallback, useMemo, useState } from 'react';
import type { BattleState, ContentIndex } from '@/kits/rpg-engine';
import type { BattleDriver } from '@/kits/rpg-save';
import type { ExchangeView } from '../logic/types';
import { rewind } from '../logic/rewind';

interface Held { runId: string; known?: BattleState; x: ExchangeView | null; doneKey?: string; revealed?: string }
export interface ExchangeHook {
  x: ExchangeView | null;
  revealed: boolean;
  /** The two plans have been read; now show what came of them. */
  onRevealed(): void;
  /** Shown to the end, or skipped: only now does the phone say so. */
  finish(): void;
}

export function useExchange(runId: string, driver: BattleDriver, c: ContentIndex | null): ExchangeHook {
  const [held, setHeld] = useState<Held>({ runId, x: null });
  const battle = driver.run?.battle;
  const { eventsToPlay, playingFrom, ackPlayed } = driver;

  let now = held.runId === runId ? held : { runId, x: null };
  if (battle && c && !now.x) {
    const key = `${runId}:${playingFrom}`;
    if (!eventsToPlay.length) {
      if (now.known !== battle.state) now = { ...now, known: battle.state };
    } else if (now.doneKey !== key) {
      // the board I planned on, when this phone still has it; else worked out backwards
      const start = now.known?.round === playingFrom && !now.known.outcome ? now.known : rewind(battle.state, eventsToPlay);
      now = { ...now, x: { key, from: playingFrom, round: battle.round, events: eventsToPlay, start, end: battle.state, tempo: battle.tempo, by: battle.resolvedBy, since: now.known?.round ?? 1 } };
    }
  }
  if (now !== held) setHeld(now);

  const { x } = now;
  const onRevealed = useCallback(() => setHeld((h) => (h.x ? { ...h, revealed: h.x.key } : h)), []);
  const finish = useCallback(() => {
    if (!x) return;
    ackPlayed(x.round);
    setHeld((h) => ({ ...h, known: x.end, x: null, doneKey: x.key }));
  }, [x, ackPlayed]);
  const revealed = x !== null && now.revealed === x.key;
  return useMemo(() => ({ x, revealed, onRevealed, finish }), [x, revealed, onRevealed, finish]);
}
