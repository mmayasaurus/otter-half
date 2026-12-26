// Development only; the app never loads it. Moments of the game that take a while to reach by hand.
//   ?scene=rack | catch | tide | cleared | lost | over | haul | echo | clash | lobby     needs a signed-in phone (shot.mjs signs in)
import { StrictMode, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { now, useSession, type Member } from '@/core/sdk';
import { settings } from '@/core/services';
import { Screen, UiRoot } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { GhostRow } from '../components/Chips';
import '../components/flotsam.css';
import { Floats } from '../components/art';
import { CatchMoment } from '../components/CatchMoment';
import { Words } from '../components/Gate';
import { Haul as Reel } from '../components/Haul';
import { PlayMenu } from '../components/Options';
import { RackGame } from '../components/RackGame';
import { FIXTURE_A } from '../logic/fixtures';
import { solve } from '../logic/rack';
import { accept, buildEntry, buildGhost, EMPTY_HAUL } from '../logic/round';
import { compareLists } from '../logic/score';
import { finishRack, startSolo } from '../logic/solo';
import type { Haul, RackPayload, RoundDoc, Style } from '../logic/types';
import { Lobby } from '../screens/Lobby';
import { Results } from '../screens/RackResult';
import { Breather } from '../screens/Solo';

const scene = new URLSearchParams(location.search).get('scene') ?? 'rack';
const take = (words: readonly string[]): Haul => words.reduce<Haul>((h, w, i) => accept(h, w, 3000 + i * 5000).haul, EMPTY_HAUL);
const later = async (): Promise<void> => undefined;

function Bench({ dict, me, partner }: { dict: Dictionary; me: Member; partner: Member }): ReactElement {
  const [start] = useState(() => now() - (scene === 'tide' ? 84_000 : 34_000));
  const rack = useMemo<RackPayload>(() => {
    const s = solve(dict, FIXTURE_A.letters);
    const byLength: Record<string, number> = {};
    for (const w of s.common) byLength[w.length] = (byLength[w.length] ?? 0) + 1;
    return { letters: ['n', 'e', 'l', 't', 'r', 'a', 'n'], seconds: 90, byLength, commonCount: s.common.length, maxCommonScore: s.maxCommonScore, catchCount: 1, name: 'Knotted Buoy' };
  }, [dict]);
  const many = [...FIXTURE_A.sam, ...solve(dict, FIXTURE_A.letters).common.slice(-9)];
  const [sam, robin] = [take(many), take([...FIXTURE_A.robin, ...many.slice(8, 11)])];

  if (scene === 'cleared' || scene === 'lost' || scene === 'over') {
    const run = { ...startSolo('x', false, rack, start), haul: scene === 'cleared' ? sam : take(FIXTURE_A.sam.slice(1)), index: 4, score: 71, floats: scene === 'over' ? 1 : 3 };
    return <Breather run={finishRack(run, start + 60_000, 'lantern', false)} dict={dict} onNext={() => undefined} onFinish={later} />;
  }
  const meta = { startedAt: start, endedAt: start + 90_000, endedBy: 'clock' as const, dictVersion: dict.version };
  const style: Style = scene === 'echo' ? 'echo' : 'clash';
  const cmp = compareLists(sam.words, robin.words, style);
  if (scene === 'haul') return <Reel shared={cmp.shared} style={style} onDone={() => undefined} />;
  if (scene === 'echo' || scene === 'clash') {
    const round: RoundDoc = { v: 1, kind: 'rack', name: rack.name, style, way: 'ghost', createdBy: me.id, createdAt: start, status: 'done' };
    return <Results dict={dict} rack={rack} roundRef={{ roundId: 'x', round, me, partner }} mine={buildEntry(sam, meta)} theirs={buildEntry(robin, meta)} cmp={cmp} style={style} />;
  }
  const ghost = buildGhost(robin, partner.id, 90_000);
  return (
    <>
      <RackGame
        dict={dict} rack={rack} startedAt={start} endsAt={start + 90_000} initial={scene === 'catch' ? take(many) : take(many.slice(1))} versus onHaul={() => undefined} onEnd={() => undefined}
        chip={scene === 'tide' ? () => <Floats left={1} className="float-right" /> : undefined} extra={(h) => <GhostRow run={ghost} startedAt={start} seconds={90} raw={h.raw} />}
      />
      {scene === 'catch' && <Forever />}
    </>
  );
}

function Forever(): ReactElement {
  const [n, setN] = useState(0);
  return <div className="fixed inset-x-3 top-16"><CatchMoment key={n} word="lantern" line="LANTERN! It was right there the whole time." onOver={() => setN(n + 1)} /></div>;
}

function Demo(): ReactElement | null {
  const { me, partner } = useSession();
  useEffect(() => {
    document.title = `Flotsam · ${scene}`;
  }, []);
  // The guide of a first visit would lie in front of it.
  useEffect(() => {
    if (me && scene === 'lobby') void settings.setMine('word-play-kit.howto.word-flotsam', true);
  }, [me]);
  if (me && scene === 'lobby') return <Lobby />;
  if (!me || !partner) return null;
  return <Screen title="Knotted Buoy" subtitle="Clash" back={false} actions={<PlayMenu />}><Words>{(dict) => <Bench dict={dict} me={me} partner={partner} />}</Words></Screen>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
