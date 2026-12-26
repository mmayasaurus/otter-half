// Every bar state, sheet and small part of the kit, drawn from fakes: nothing here reads or writes a match.
import { useState, type ReactElement, type ReactNode } from 'react';
import { Button, Card, Section } from '@/core/ui';
import type { Outcome, TableSession } from '@/kits/table-core-kit';
import { duo, pebbles } from '../bench';
import type { Pile } from '../bench/pebbles';
import { CatchUp, CatchUpBar, Postcard } from '../CatchUp';
import { ComfortSheet } from '../ComfortSheet';
import { MoveLog } from '../MoveLog';
import { OurRulesSheet } from '../OurRulesSheet';
import { ResultCard } from '../ResultCard';
import { RulesSheet } from '../RulesSheet';
import { TurnBar } from '../TurnBar';
import { STATUS, fill, savedBy } from '../copy';
import { fakeSession, seat, TIDE_SEAT } from '../dev/fake';
import { StakeChip } from '../small/chips';
import { Curtain } from '../small/Curtain';
import { FairShakeCard } from '../small/FairShakeCard';
import { RaceTrack } from '../small/RaceTrack';
import { ScoreSheet } from '../small/ScoreSheet';
import { TideMark } from '../small/TideMark';

const pile: Pile = { pile: 8, turn: 0, taken: [4, 2], most: 3 };
const RULES = { pile: 14, most: 3, quiet: true };
const nothing = (): void => {};
const mine = fakeSession(pebbles.game, pile, { commitNo: 5 });
const theirs = fakeSession(pebbles.game, { ...pile, turn: 1 }, { commitNo: 6 });
const tide = fakeSession(pebbles.game, { ...pile, turn: 1 }, { mode: 'solo', seats: [seat(0), seat(1, TIDE_SEAT)], botLevel: 'swell' });
const ended = (outcome: Outcome, over: Partial<TableSession<any, any, any>> = {}): TableSession<any, any, any> =>
  fakeSession(pebbles.game, { ...pile, pile: 0, taken: [8, 6] }, { phase: 'over', outcome, toMove: null, myTurn: false, commitNo: 12, ...over });
const took = (n: number, by: 0 | 1, count: number, note?: string) => ({
  n, seat: by, by: by === 0 ? 'm-sam' : 'm-robin', move: { take: count }, events: [{ t: 'take' as const, seat: by, count, from: 14 }], at: 0, ...(note ? { note } : {}),
});
const logged = fakeSession(pebbles.game, pile, {
  commitNo: 3, history: () => Promise.resolve([took(1, 0, 2), took(2, 1, 1, 'I had a better one, but this is funnier'), { ...took(3, 0, 3), reactions: { 'm-robin': 'wow' as const } }]),
});

function Bar({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <div className="-mx-1 flex flex-col gap-1">
      <span className="px-1 text-xs font-semibold text-ink-2">{name}</span>
      <div className="overflow-hidden rounded-control border border-line">{children}</div>
    </div>
  );
}

export default function Gallery(): ReactElement {
  const [curtain, setCurtain] = useState(false);
  const [run, setRun] = useState(0);
  const [picked, setPicked] = useState<number | null>(1);
  const [ours, setOurs] = useState(RULES);
  const press = { onPress: nothing };
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-6 bg-bg px-4 pt-6 pb-10 text-ink" data-tone="play">
      <h1 className="font-display text-2xl">Table Shell</h1>
        <Section title="Turn bar">
          <Bar name="Your go"><TurnBar session={mine} status={STATUS.mine} secondary={{ label: 'Oops…', ...press }} onReplay={nothing} /></Bar>
          <Bar name="Preview"><TurnBar session={mine} status={STATUS.proposal} primary={{ label: 'Play', ...press }} secondary={{ label: 'Undo', ...press }} /></Bar>
          <Bar name="Preview that shows something new"><TurnBar session={mine} status={STATUS.proposal} primary={{ label: 'Play', ...press }} primaryNote="Can't be taken back" secondary={{ label: 'Undo', ...press }} leftHanded /></Bar>
          <Bar name="Live undo"><TurnBar session={{ ...theirs, partnerHere: true }} status={fill(STATUS.here, { name: 'Robin' })} undoChip={{ msLeft: 3000, ...press }} /></Bar>
          <Bar name="Their go"><TurnBar session={theirs} status={fill(STATUS.away, { name: 'Robin' })} secondary={{ label: 'Take it back', ...press }} /></Bar>
          <Bar name="The Tide"><TurnBar session={tide} status="The Tide is having a think…" /></Bar>
          <Bar name="Both, one step short"><TurnBar session={fakeSession(duo.game, { first: [null, null], extra: [null, null] })} status={fill(STATUS.both, { name: 'Robin' })} primary={{ label: 'End turn', ...press, disabled: true }} /></Bar>
          <Bar name="Long names, big scores">
            <TurnBar
              session={{ ...theirs, seats: [seat(0, { name: 'Maximiliane' }), seat(1, { name: 'Bartholomew-James' })] }} scores={['12,480', '9,975']}
              status={fill(STATUS.away, { name: 'Bartholomew-James' })}
            />
          </Bar>
          <Bar name="Loading"><TurnBar session={{ ...mine, phase: 'loading' }} status="" /></Bar>
        </Section>
        <Section title="Catch-up" action={<Button size="sm" variant="ghost" onClick={() => setRun((n) => n + 1)}>Again</Button>}>
          <Bar name="Three moves"><CatchUpBar by={{ name: 'Robin', look: seat(1).otter! }} lines={['Robin takes 2 pebbles.', 'Robin hums a little tune.', 'And another']} step={1} total={3} onSkip={nothing} /></Bar>
          <Bar name="Eight moves"><CatchUpBar by={{ name: 'The Tide', tide: true }} lines={['The Tide takes a pebble.']} step={4} total={8} onSkip={nothing} /></Bar>
          <Postcard by={{ name: 'Robin', look: seat(1).otter! }} text="Consider this a love letter with corners" />
          <Bar name="By itself">
            <div className="flex h-40 flex-col">
              <CatchUp
                key={run} events={[]} lines={[]} speed={1} onDone={nothing} by={{ name: 'Robin', look: seat(1).otter! }} earlier={4}
                steps={[took(1, 1, 2), took(2, 1, 1, 'Your go, sleepyhead'), took(3, 1, 3)].map((t) => ({ events: t.events, lines: t.events.map(mine.describe), ...('note' in t ? { note: t.note } : {}) }))}
              >
                {(playing, onPlayed) => <Echo key={playing ? 'on' : 'off'} on={playing !== null} onPlayed={onPlayed} />}
              </CatchUp>
            </div>
          </Bar>
        </Section>
        <Section title="Results">
          <ResultCard
            session={ended({ kind: 'win', winner: 1, reason: 'last-pebble', margin: 2 }, { stake: 'The good blanket until bedtime' })} onRematch={nothing} onLobby={nothing} onDismiss={nothing}
            lines={[{ label: 'Pebbles taken', values: [8, 6] }]} feats={[{ id: 'a', line: 'One was enough', feed: false }]} gameTitle="Four in a Row"
            luck={{ headline: 'The basket liked Robin.', lines: [{ label: 'Shells drawn', values: ['4', '3'] }, { label: 'Average shell', values: ['5.2', '8.1'], expected: '6.5' }] }}
            record={{ matchId: 'match-1', game: 'x', mode: 'partner', finishedAt: 0, outcome: { kind: 'win', winner: 1, reason: '' }, seats: ['m-sam', 'm-robin'], firstSeat: 0, commits: 12, feats: [], tags: {}, rewarded: true, weight: 1, passport: true }}
          />
          <ResultCard session={ended({ kind: 'draw', reason: 'agreed' }, { matchId: 'match-2' })} onRematch={nothing} onLobby={nothing} />
          <ResultCard session={ended({ kind: 'together', reason: 'added-up', tier: 2, score: 48 }, { matchId: 'match-3' })} onRematch={nothing} onLobby={nothing} />
          <ResultCard session={{ ...ended({ kind: 'win', winner: 1, reason: '' }), mode: 'solo', seats: [seat(0), seat(1, TIDE_SEAT)], botLevel: 'surge' }} onRematch={nothing} onLobby={nothing} onNew={nothing} />
          <ResultCard session={{ ...ended({ kind: 'draw', reason: '' }), outcome: null, calledOff: true }} onNew={nothing} onLobby={nothing} />
        </Section>
        <Section title="Small parts">
          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-4"><TideMark size={56} thinking /><TideMark size={44} level="ripple" /><TideMark size={44} level="swell" /><TideMark size={44} level="surge" /><TideMark size={24} /></div>
            <div className="flex flex-wrap gap-2"><StakeChip text="One cup of tea, delivered to the sofa" /><StakeChip text="" /></div>
            <RaceTrack target={121} scores={[87, 64]} previous={[79, 64]} marks={[30, 61, 91]} names={['Sam', 'Robin']} />
            <RaceTrack target={100} scores={[100, 0]} />
            <RaceTrack target={2500} scores={[2850, 1200]} marks={[1250]} />
            <ScoreSheet
              columns={['Sam', 'Robin']} pickColumn={0} picked={picked} onPick={setPicked} totals={[45, 58]}
              rows={[
                { label: 'Ones', values: [3, 2] }, { label: 'Pairs', hint: 'Two of a kind, added up', values: [12, 10], open: [true, false] },
                { label: 'Anything', values: [21, 24], open: [true, false] }, { label: 'A very long category name that wraps', values: [30, 22] },
              ]}
            />
            <Button variant="secondary" onClick={() => setCurtain(true)}>Draw the curtain</Button>
          </Card>
          <FairShakeCard fair={mine.fair} />
        </Section>
        <Section title="How to play"><Card><RulesSheet pages={pebbles.rulesPages} honourLine tideLine onOurRules={nothing} /></Card></Section>
        <Section title="Our Rules"><Card><OurRulesSheet specs={pebbles.ruleSpecs} presets={pebbles.presets} value={ours} onChange={setOurs} name="Sofa rules" savedLine={savedBy('Robin', 'yesterday')} /></Card></Section>
        <Section title="Rules for this game"><Card><OurRulesSheet specs={pebbles.ruleSpecs} presets={pebbles.presets} value={RULES} onChange={nothing} mode="view" /></Card></Section>
        <Section title="Comfort"><Card><ComfortSheet {...pebbles.comfort} cards /></Card></Section>
        <Section title="Move log"><Card><MoveLog session={logged} describe={logged.describe} /></Card></Section>
      {curtain && <Curtain toName="Robin" look={seat(1).otter!} onReady={() => setCurtain(false)} />}
    </main>
  );
}

function Echo({ on, onPlayed }: { on: boolean; onPlayed(): void }): ReactElement {
  if (on) setTimeout(onPlayed, 200);
  return <p className="m-auto text-ink-2">{on ? 'moving…' : 'resting'}</p>;
}
