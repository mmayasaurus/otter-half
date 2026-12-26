// Development only; the app never loads it. Moments of the game that take a while to reach by hand, over a recorded game.
//   ?scene=mine | draft | theirs | coop | solo | final | won | lost | build | recap | swap | left | log | howto    (shot.mjs signs in)
//   &n=<moves of the recorded game to show>   &set=leftHanded,premiumLabels,values
import { StrictMode, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { settings } from '@/core/services';
import { now, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { UiRoot } from '@/core/ui';
import '../components/raft.css';
import { MODULE } from '../config';
import { replayCached } from '../game/defs';
import { LATE_GAME } from '../game/late-game';
import type { SoloDoc } from '../game/solo';
import { usePlayers, viewOfPartnerGame, viewOfSolo } from '../hooks/useGame';
import type { GameHandle } from '../hooks/useGame';
import { useTileLexicon } from '../platform/lexicon';
import type { PartnerGame } from '../platform/match';
import { stored as storedOf } from '../game/fixtures';
import { Play } from '../screens/Play';
import { RecapGate } from '../screens/Recap';

const query = new URLSearchParams(location.search);
const scene = query.get('scene') ?? 'mine';
const over = ['won', 'lost', 'build', 'recap'].includes(scene);
const count = Number(query.get('n') ?? (over ? LATE_GAME.log.length : scene === 'final' ? 39 : scene === 'theirs' ? 17 : 18));
const no = async () => false;

function Bench({ me, partner }: { me: Member; partner: Member }) {
  const words = useTileLexicon();
  const nameSeats = usePlayers();
  const game = useMemo<GameHandle>(() => {
    const kind = scene === 'coop' || scene === 'build' ? 'coop' as const : 'versus' as const;
    const stored = { ...storedOf(kind, LATE_GAME.log.slice(0, count)), ...(kind === 'coop' ? { par: 335 } : {}) };
    const state = replayCached(stored);
    const mySeat = scene === 'theirs' ? 1 - state.turn : scene === 'lost' ? 1 : scene === 'won' || over ? 0 : state.turn;
    const seats: [string, string] = mySeat === 0 ? [me.id, partner.id] : [partner.id, me.id];
    const rest = { busy: false, online: true, thinking: false, play: no, resign: no, again: async () => null, againWaits: scene === 'lost', message: null, clearMessage: () => undefined };
    if (scene === 'solo') {
      const doc = {
        v: 1, gameId: 'bench', name: 'The Borrowed Anchor', level: 2, humanSeat: state.turn, status: 'active', game: stored, startedAt: now(), updatedAt: now(),
      } as unknown as SoloDoc;
      const view = viewOfSolo(doc, me.id);
      if (typeof view === 'string') throw new Error(view);
      return { ...rest, kind: 'solo', id: 'bench', phase: 'ready', view, players: nameSeats(view.players, 2), paid: null };
    }
    const match: PartnerGame = {
      kind, id: 'bench', name: 'The Lopsided Biscuit', stored, status: over ? 'finished' : 'active', mySeat: mySeat === 0 ? 0 : 1, myTurn: !over && state.turn === mySeat, players: seats,
      result: over ? { winner: kind === 'coop' ? 'coop' : 0, scores: [...state.scores] } as PartnerGame['result'] : null,
      lastMoveAt: now() - 240_000, lastMoveBy: partner.id, startedAt: now() - 9e7, updatedAt: now(), finishedAt: over ? now() : null, seriesGame: 1,
    };
    const view = viewOfPartnerGame(match, me.id);
    if (typeof view === 'string') throw new Error(view);
    return { ...rest, kind, id: 'bench', phase: 'ready', view, players: nameSeats(seats), paid: over ? { shells: 10, pearls: kind === 'coop' ? 1 : 0, xp: 0 } : null };
  }, [me, partner, nameSeats]);

  useEffect(() => {
    if (!words.lex) return;
    const timer = setTimeout(() => {
      if (scene === 'draft') void (window as unknown as { __raftTiles?: { arrange(n: number): Promise<boolean> } }).__raftTiles?.arrange(3);
      const press = (name: string) => [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)?.click();
      if (scene === 'swap') press('Swap');
      if (scene === 'left') document.querySelector<HTMLElement>('[data-testid="bag"]')?.click();
      if (scene === 'recap') press('Work it out');
      if (scene === 'log') {
        press('Game menu');
        setTimeout(() => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((x) => x.textContent?.includes('Turn log'))?.click(), 300);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [words.lex]);

  if (!game.view) return null;
  if (scene === 'recap') return <RecapGate game={game} words={words} base="/m/bench" />;
  return <Play game={game} view={game.view} words={words} recapPath="/m/bench/recap" otherTurn={null} hasSolo />;
}

function Demo() {
  const { me, partner } = useSession();
  useEffect(() => {
    if (!me) return;
    if (scene !== 'howto') void settings.setMine(`word-play-kit.howto.${MODULE}`, true);
    for (const name of query.get('set')?.split(',') ?? []) void (name === 'values' ? settings.setMine(`${MODULE}.boardValues`, 'on') : settings.setMine(`${MODULE}.${name}`, true));
  }, [me]);
  return me && partner ? <Bench me={me} partner={partner} /> : null;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
