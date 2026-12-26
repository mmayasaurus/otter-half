// Every component with made-up members and results. Nothing here is stored.
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Card, ChipGroup, EmptyState, Section, Stepper, toast } from '@/core/ui';
import type { Member } from '@/core/sdk';
import {
  DuoSettings, duoLine, ghostAt, GhostBar, HintGiftSheet, MailList, PuzzleShimmer, SealedRevealCard, SealedWaiting, TeaseBanner,
  type GhostRun, type HintGift, type PuzzleMail, type SealedPhase, type SealedRound, type TeaseValue, type VerdictTone,
} from '../index';
import { DuoMembersContext } from '../ui/members';

const robin: Member = { id: 'm_robin', name: 'Robin', color: '#e8674f', joinedAt: 0, otter: { fur: '#8a5a3c', belly: '#f1dcb9', eyes: 'round', accessory: 'scarf' } };
const sam: Member = { id: 'm_sam', name: 'Sam', color: '#1e9e94', joinedAt: 0, otter: { fur: '#5f707b', belly: '#e4e9e6', eyes: 'sparkle', hat: 'beanie' } };
const params = new URLSearchParams(window.location.search);

function Members({ alone = false, children }: { alone?: boolean; children: ReactNode }) {
  const [value] = useState({ me: robin, partner: sam });
  const [single] = useState({ me: robin, partner: null });
  return <DuoMembersContext value={alone ? single : value}>{children}</DuoMembersContext>;
}

/** A toy result: how many rows were needed, drawn as pebbles. */
function Rows({ solved, wide }: { solved: number; wide?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-col gap-1" aria-hidden="true">
        {Array.from({ length: solved }, (_, r) => (
          <div key={r} className="flex gap-1">
            {Array.from({ length: wide ? 9 : 5 }, (_, c) => (
              <span key={c} className={`h-5 w-5 rounded-md ${r === solved - 1 || (r * 3 + c * 5) % 7 === 0 ? 'bg-good' : (r + c) % 3 === 0 ? 'bg-shell' : 'bg-line'}`} />
            ))}
          </div>
        ))}
      </div>
      <p className="font-display text-xl font-bold">{solved} rows</p>
    </div>
  );
}

const TONES = ['win', 'loss', 'draw', 'together', 'neutral'] as const;

export function Reveal() {
  const [tone, setTone] = useState<VerdictTone>(() => TONES.find((t) => t === params.get('tone')) ?? 'win');
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<'full' | 'instant' | 'shut' | 'wide'>(() => (['instant', 'shut', 'wide'] as const).find((m) => m === params.get('mode')) ?? 'full');
  const verdict: Record<VerdictTone, string> = {
    win: duoLine('win-by', 'demo', { w: 'Robin', d: 2 }), loss: duoLine('win-by', 'demo', { w: 'Sam', d: 1 }),
    draw: duoLine('draw', 'demo'), together: duoLine('both-solved', 'demo'), neutral: 'Two very different maps of the same sea.',
  };
  const mine = tone === 'loss' ? 5 : tone === 'win' ? 2 : 4;
  return (
    <Members>
      <SealedRevealCard
        key={`${tone}${mode}${run}`} title="Tide Table, Friday"
        left={<Rows solved={mine} wide={mode === 'wide'} />} right={<Rows solved={4} wide={mode === 'wide'} />}
        verdict={verdict[tone]} verdictTone={tone} ready={mode !== 'shut'} instant={mode === 'instant'}
        onDone={() => toast('Done', { key: 'done' })}
      />
      <Card>
        <ChipGroup label="Verdict" options={TONES} value={tone} onChange={setTone} />
        <div className="mt-3"><ChipGroup label="Kind" options={['full', 'instant', 'shut', 'wide'] as const} value={mode} onChange={setMode} /></div>
        <Button className="mt-3" size="sm" variant="secondary" onClick={() => setRun(run + 1)}>From the start</Button>
      </Card>
    </Members>
  );
}

const PHASES = ['waiting', 'partner-in', 'opening', 'closed', 'closed-theirs'] as const;

type Phase = SealedPhase | 'alone' | 'closed-theirs';

export function Waiting() {
  const [phase, setPhase] = useState<Phase>(() => (params.get('phase') as Phase | null) ?? 'waiting');
  const [tease, setTease] = useState<TeaseValue>();
  const [closesAt] = useState(() => new Date().setHours(28, 30, 0, 0));
  const alone = phase === 'alone';
  const lonely = phase === 'closed-theirs';
  const real: SealedPhase = phase === 'alone' ? 'waiting' : phase === 'closed-theirs' ? 'closed' : phase;
  const round: SealedRound<unknown> = {
    id: 'demo-round', sealing: 'casual', loading: false, phase: real, mine: 4, theirs: null, myDone: real !== 'partner-in' && !lonely, theirDone: real === 'opening' || real === 'partner-in' || lonely,
    revealed: lonely, closed: real === 'closed', mineAt: 0, theirsAt: null,
  };
  return (
    <Members alone={alone}>
      <SealedWaiting
        round={round} moduleId="word-tide-table" mine={<Rows solved={4} />} theirs={<Rows solved={3} />} closesAt={closesAt}
        actions={[{ label: 'Practise a tide', icon: '🐚', hint: 'Fresh letters, nobody watching', onPress: () => toast('Practice') }]}
        tease={{ current: tease, onSend: (t) => setTease({ by: robin.id, text: t }) }}
      />
      <Card><ChipGroup label="Phase" options={[...PHASES, 'alone'] as const} value={phase as (typeof PHASES)[number] | 'alone'} onChange={setPhase} /></Card>
    </Members>
  );
}

const run: GhostRun = {
  by: sam.id, durationMs: 14_000, finalScore: 34,
  events: [2, 5, 9, 12, 18, 22, 29, 34].map((s, i) => ({ t: 1200 + i * 1500, k: 'w', v: 'KELP', s })),
};

function Ghosts() {
  const [from, setFrom] = useState(() => Date.now());
  const [at, setAt] = useState(0);
  const mine = Math.floor(at / 700);
  useEffect(() => {
    const timer = setInterval(() => setAt(Math.min(Date.now() - from, 16_000)), 100);
    return () => clearInterval(timer);
  }, [from]);
  return (
    <Section title="Ghost runs">
      <Card>
        <GhostBar run={run} elapsedMs={at} myScore={mine} />
        <div className="mt-4"><GhostBar run={run} elapsedMs={at} compact /></div>
        <p className="nums mt-3 text-sm text-ink-2">{(at / 1000).toFixed(1)} s, {ghostAt(run, at).events.length} words, mine {mine}</p>
        <Button className="mt-2" size="sm" variant="secondary" onClick={() => setFrom(Date.now())}>Race again</Button>
      </Card>
    </Section>
  );
}

function Gifts() {
  const [open, setOpen] = useState(params.get('sheet') === 'gifts');
  const [openedAt, setOpenedAt] = useState<number>();
  const base = { from: sam.id, to: robin.id, puzzleKey: 'demo', kind: 'letter' };
  const gifts: HintGift[] = [
    { ...base, id: 'g1', payload: 'E', note: 'You use this one every time you say my name wrong.', sentAt: 1, openedAt: 2 },
    { ...base, id: 'g2', payload: 'K', sentAt: 2, openedAt },
    { ...base, id: 'g3', from: robin.id, to: sam.id, payload: 'W', sentAt: 3 },
  ];
  return (
    <Section title="Hint gifts">
      <Button variant="secondary" onClick={() => setOpen(true)}>Hints from the tide</Button>
      <HintGiftSheet open={open} onClose={() => setOpen(false)} gifts={gifts} onOpen={() => setOpenedAt(Date.now())} render={(g) => <p className="font-display text-xl font-bold">The third letter is {String(g.payload)}</p>} />
    </Section>
  );
}

function Mail() {
  const hour = 3_600_000;
  const [sentAt] = useState(() => Date.now() - hour);
  const mail = (id: string, over: Partial<PuzzleMail<number>>): PuzzleMail<number> => ({
    id, from: sam.id, to: robin.id, kind: 'hunt', pub: 1, status: 'sent', hasSecret: false, revealOn: 'finished', secretOpen: false, sentAt, ...over,
  });
  const items = [
    mail('1', { title: 'Things I keep in my left pocket' }),
    mail('2', { title: 'Our kitchen, in nine words', status: 'opened', sentAt: sentAt - 5 * hour }),
    mail('3', { status: 'solved', hasSecret: true, sentAt: sentAt - 30 * hour, finishedAt: sentAt - 20 * hour }),
    mail('4', { title: 'Bad birds', status: 'gave-up', sentAt: sentAt - 80 * hour }),
  ];
  const label = (): string => 'Word hunt';
  return (
    <>
      <Section title="Puzzle mail"><MailList items={items} perspective="inbox" onOpen={(id) => toast(`Open ${id}`)} empty={null} kindLabel={label} /></Section>
      <Section title="Sent"><MailList items={items.slice(0, 1)} perspective="sent" onOpen={() => undefined} empty={null} kindLabel={label} /></Section>
      <MailList items={[]} perspective="inbox" onOpen={() => undefined} empty={<EmptyState compact title="No mail on this beach" body="Sam can send you one." />} />
    </>
  );
}

export function Parts() {
  const [key, setKey] = useState(0);
  return (
    <Members>
      <TeaseBanner key={key} tease={{ by: sam.id, text: 'You will hate row three.' }} />
      <Section title="Loading a puzzle">
        <Card><PuzzleShimmer puzzleKey={`demo${key}`} /></Card>
        <div className="mt-2"><Stepper label="Another line" value={key} onChange={setKey} min={0} max={20} /></div>
      </Section>
      <Ghosts />
      <Gifts />
      <Mail />
      <Section title="Settings"><DuoSettings /></Section>
    </Members>
  );
}
