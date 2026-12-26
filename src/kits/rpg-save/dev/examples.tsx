// The examples of README.md as real code: type-checked here, and readme.test.tsx compares them with the README and runs them.
import type { ReactNode } from 'react';
import { go } from '@/core/nav';
import { Button } from '@/core/ui';
import type { Action, Bundle, Id, MemberId } from '@/kits/rpg-engine';
import {
  RpgError, RpgGate, rpg, rpgErrorLine, rpgLinks, rpgMoments, sealCtx, useBattleDriver, useParty, useSealedPair,
} from '../index';

export function App({ children }: { children: ReactNode }): ReactNode {
  return <RpgGate whenNone={<Button onClick={() => go(rpgLinks.hub())}>To the harbor</Button>}>{children}</RpgGate>;
}

export async function openWay(expeditionId: string, nodeId: string): Promise<string> {
  const r = await rpg.openNode(expeditionId, nodeId);
  if (!('blocked' in r)) return r.runId; // r.nodeId may differ from the tapped one: the fork went the other way
  if (r.blocked === 'waiting') return r.runId; // a Together moment: it may be entered, not started
  return r.blocked; // 'steps' or 'vote': say so, nothing is wrong
}

export async function finishScene(runId: string, bundle: Bundle, took: MemberId[]): Promise<string> {
  try {
    const receipt = await rpg.finishRun(runId, { result: 'cleared', bundle, took });
    await rpgMoments.nodeDone(runId, 'rpg-story');
    if (receipt.joint) await rpgMoments.jointAct(`run.${runId}`, 'rpg-story');
    return `${receipt.xp} XP`;
  } catch (err) {
    if (err instanceof RpgError) return rpgErrorLine(err.reason);
    throw err;
  }
}

export function Vote({ runId, beat, options }: { runId: string; beat: Id; options: Id[] }): ReactNode {
  const vote = useSealedPair<{ option: Id }>(sealCtx('vote', runId, beat), { runId });
  if (vote.bothLocked) return <p>{`${vote.mine?.payload.option} and ${vote.theirs?.option}`}</p>;
  return options.map((option) => (
    <Button key={option} disabled={vote.mine?.locked} onClick={() => void vote.lock({ option })}>{option}</Button>
  ));
}

export function Fight({ runId, actions }: { runId: string; actions: Action[] }): ReactNode {
  const d = useBattleDriver(runId);
  const { partnerHere } = useParty();
  const over = d.run?.battle?.state.outcome;
  // animate d.eventsToPlay here; once the playback has ENDED: d.ackPlayed(d.run.battle.round)
  if (over) return <Button onClick={() => void rpg.finishRun(runId, { result: over, bundle: {} })}>Coil the line</Button>;
  return (
    <>
      <Button disabled={d.plan.mine?.locked} onClick={() => void d.plan.lock({ actions: actions.slice(0, d.maxActions) })}>Seal</Button>
      {!partnerHere && d.canFray && <Button onClick={() => void d.continueWithFray()}>Fray holds the other end</Button>}
    </>
  );
}
