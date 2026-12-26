// "A fresh tide": who opens, the three rules, and the deal (spec 3.2). Also how a practice board starts.
import { useCallback, useRef } from 'react';
import { haptics, sfx } from '@/core/fx';
import { AI_PLAYER, useMatches, type MatchView } from '@/core/match';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { AvatarPair, Button, Sheet, toast } from '@/core/ui';
import { byComfort, useComfort } from '@/kits/arcade-kit';
import type { Move } from '@/kits/arcade-seaglass-kit';
import { notice, startSheet } from '../content';
import { GAME_ID, RULES_VERSION } from '../rules/constants';
import type { DuelState } from '../rules/duel';
import { passGame } from '../rules/game';
import { lastPartnerMatch, nextOpener } from '../rules/opener';

export type PassView = MatchView<DuelState, Move, Record<string, never>>;
export const isPractice = (view: Pick<PassView, 'data'>): boolean => view.data.players.includes(AI_PLAYER);

/** Everything the mode cards and the start sheet need to know about the passed boards. */
export function useBoards() {
  const nav = useNav();
  const me = useMe();
  const matches = useMatches(passGame);
  const [comfort] = useComfort(GAME_ID);
  const { active, finished, create, creating, loading } = matches;
  // A board from another version of the rules cannot be played on, so it never stands in the way of a fresh one.
  const playable = active.filter((view) => view.data.state.rules === RULES_VERSION);
  const running = playable.find((view) => !isPractice(view));
  const practising = playable.find((view) => isPractice(view) && view.mySeat !== null);
  const opener = nextOpener(lastPartnerMatch(active, finished), me.id);
  const problem = useRef(matches.error);
  problem.current = matches.error;

  const open = useCallback((id: string) => nav.go(`/pass/m/${id}`), [nav]);
  const start = async (opts: Parameters<typeof create>[0]): Promise<boolean> => {
    const id = await create(opts);
    if (!id) {
      haptics.error();
      // The hook's own sentence arrives with the next render.
      setTimeout(() => toast(problem.current ?? notice.noStart, { tone: 'warn' }), 30);
      return false;
    }
    sfx.play('whoosh');
    open(id);
    return true;
  };
  return {
    loading, creating, running, practising, opener, open,
    waiting: playable.some((view) => !isPractice(view) && view.myTurn),
    startPass: () => start({ vs: 'partner', first: opener }),
    practise: async () => {
      if (practising) open(practising.id);
      else if (!creating) await start({ vs: 'ai', first: 'me', aiLevel: byComfort(comfort, { calm: 'easy', rolling: 'medium', choppy: 'hard' }) });
    },
  };
}

export type Boards = ReturnType<typeof useBoards>;

export function StartSheet({ open, onClose, boards }: { open: boolean; onClose: () => void; boards: Boards }) {
  const partner = usePartner();
  return (
    <Sheet
      open={open} onClose={onClose} title={startSheet.title} tone="play"
      footer={(
        <div className="flex flex-col gap-2">
          {partner && (
            <Button block size="lg" loading={boards.creating} onClick={() => { void boards.startPass().then((ok) => { if (ok) onClose(); }); }}>
              {startSheet.go}
            </Button>
          )}
          <Button block variant={partner ? 'ghost' : 'primary'} disabled={boards.creating && !!partner} onClick={() => { onClose(); void boards.practise(); }}>
            {partner ? startSheet.practice : startSheet.practiceOnly}
          </Button>
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-4 text-center" data-testid="tot-start">
        <AvatarPair size={72} />
        <p className="text-balance font-display text-lg leading-snug" data-testid="tot-opener">
          {!partner ? startSheet.alone : boards.opener === 'me' ? startSheet.iOpen(partner.name) : startSheet.theyOpen(partner.name)}
        </p>
        <ul className="flex flex-wrap justify-center gap-2">
          {startSheet.rules.map((rule) => <li key={rule} className="rounded-pill bg-surface-2 px-3 py-1.5 text-sm font-bold">{rule}</li>)}
        </ul>
        {partner && <p className="text-sm text-ink-2">{startSheet.dealt}</p>}
      </div>
    </Sheet>
  );
}
