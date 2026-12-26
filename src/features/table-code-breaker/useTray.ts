// Keeps the tray in step with the shell (spec 5.3). The tray is mine alone; the shell only knows a finished one, as a proposal.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ViewProps } from '@/kits/table-shell-kit';
import { TEXT } from './content';
import { encode, game, step } from './rules';
import type { CbEvent, CbMove, CbState } from './rules';
import { contradicted } from './solve';
import { codeOf, emptyTray, isEmpty, trayReducer } from './tray';
import type { Tray, TrayAction } from './tray';

type Props = ViewProps<CbState, CbMove, CbEvent>;

interface Held {
  /** The number of moves I had made when this was put in. */
  of: number;
  tray: Tray;
  note: string;
}

export interface TrayDesk {
  tray: Tray;
  note: string;
  setNote(note: string): void;
  act(a: TrayAction): void;
}

/** My hidden codes and guesses: it changes with every move of mine, and with nothing my partner does. */
export const movesOf = (view: CbState, me: 0 | 1): number => view.rounds.reduce((n, q) => n + (q.codes[me] ? 1 : 0) + q.rows[me].length, 0);

export function useTray(p: Props): TrayDesk {
  const { view, me, interactive, proposed, propose, cancel, why, say, hints, session, playing } = p;
  const count = movesOf(view, me);
  const [held, setHeld] = useState<Held>(() => ({ of: count, tray: emptyTray(view.slots), note: '' }));
  // whatever was in the tray belongs to the move before: once that is on the table, the tray is empty
  const fresh = (from: Held): Held => (from.of === count ? from : { of: count, tray: emptyTray(view.slots), note: '' });
  const now = fresh(held);
  const { tray, note } = now;

  const code = codeOf(tray);
  const kind = step(view, me)?.t;
  const wanted: CbMove | null = !code || !kind ? null : kind === 'set' ? { t: 'set', code, ...(note ? { note } : {}) } : { t: 'guess', code };
  const wantedKey = wanted ? encode(wanted) : '';
  const proposedKey = proposed ? encode(proposed) : '';
  /** What I last asked the shell to hold, and whether it has been seen holding it. */
  const asked = useRef({ key: '', seen: false });
  /** Somebody else's move was played since: a proposal that went away then was not taken back by me. */
  const between = useRef(false);
  if (playing && !playing.some((e) => 'seat' in e && e.seat === me)) between.current = true;

  const latest = useRef({ wanted, proposed, propose, cancel, why, say, hints, view, me, now, fresh });
  latest.current = { wanted, proposed, propose, cancel, why, say, hints, view, me, now, fresh };
  const ready = interactive && !session.busy;
  useEffect(() => {
    if (!ready) return;
    const { current: l } = latest;
    const last = asked.current;
    const ask = (): void => {
      asked.current = { key: wantedKey, seen: false };
      between.current = false;
      if (!l.wanted) return;
      const problem = game.explainIllegal!(l.view, l.wanted, l.me);
      if (problem) {
        if (l.proposed) l.cancel();
        l.why(problem);
        return;
      }
      l.propose(l.wanted);
      const round = step(l.view, l.me)?.round ?? 0;
      const against = l.wanted.t === 'guess' && l.hints ? contradicted(l.view.rounds[round]!.rows[l.me], l.wanted.code) : 0;
      if (against) l.say(TEXT.rulesOut(against));
    };
    if (l.proposed) {
      if (proposedKey === wantedKey) asked.current = { key: wantedKey, seen: true };
      else if (last.key !== proposedKey) {
        // back from a phone without signal: the shell still holds what I chose, so it goes back into the tray
        const { code: kept } = l.proposed;
        asked.current = { key: proposedKey, seen: true };
        setHeld({ of: l.now.of, tray: { slots: [...kept], at: null }, note: l.proposed.t === 'set' ? (l.proposed.note ?? '') : '' });
      } else if (wantedKey) ask();
      else {
        asked.current = { key: '', seen: false };
        l.cancel();
      }
      return;
    }
    if (!wantedKey) asked.current = { key: '', seen: false };
    else if (last.key !== wantedKey || !last.seen || between.current) ask();
    else {
      // it was there and is gone: Undo, or the table said no
      asked.current = { key: '', seen: false };
      setHeld({ of: l.now.of, tray: emptyTray(l.view.slots), note: l.now.note });
    }
  }, [ready, wantedKey, proposedKey]);

  const act = useCallback((a: TrayAction) => setHeld((old) => {
    const from = latest.current.fresh(old);
    return { ...from, tray: trayReducer(from.tray, a) };
  }), []);
  const setNote = useCallback((text: string) => setHeld((old) => ({ ...latest.current.fresh(old), note: text })), []);
  return { tray, note, setNote, act };
}

export const trayHolds = (desk: TrayDesk): boolean => !isEmpty(desk.tray);
