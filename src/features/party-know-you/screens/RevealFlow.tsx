// The bubbles pop: two beats per question in Both Ways, one in About Us; then one thing worth asking about.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { Button } from '@/core/ui';
import { barnacle, usePartnerState, useStoryQueue } from '@/kits/party-play-kit';
import { FollowUp, HostLine, PromptCard, RevealStage, SessionShell, StageLabelsProvider, TalkingOverlay } from '@/kits/party-stage-kit';
import type { Verdict, Who } from '@/kits/party-stage-kit';
import { areaOf } from '../areas';
import { quietly } from '../commit';
import { QuestionMenu } from '../components/QuestionMenu';
import { TileStrip } from '../components/TileStrip';
import type { TileState } from '../components/TileStrip';
import { cardArea } from '../decks';
import { beatsOf, pickLabel } from '../rules';
import type { KyResult, Surprise } from '../rules';
import { MODULE_ID } from '../types';
import type { KyCard, KyPick } from '../types';
import type { RoundData } from '../useRound';
import { titleOf } from './AnswerFlow';

const WORDS = {
  me: { reveal: { verdict: { twin: 'In sync.', split: 'Two tellings.', discovery: 'New discovery.' } } },
  us: { reveal: { verdict: { twin: 'Twin Tide.', split: 'Two tellings.', discovery: 'New discovery.' } } },
};
const TILE: Record<KyResult['kind'], TileState> = { insync: 'insync', twin: 'insync', discovery: 'discovery', tellings: 'discovery', shared: 'shared', void: 'shared' };
const VERDICT: Record<KyResult['kind'], Verdict> = { insync: 'twin', twin: 'twin', discovery: 'discovery', tellings: 'split', shared: 'none', void: 'none' };

/** Every tile of the round: `shown` = beats of `step` already popped. */
function tilesOf(round: RoundData, step: number, shown: number): TileState[] {
  const at = new Map(round.outcome.steps.map((o) => [o.step, o]));
  return round.live.flatMap((s): TileState[] => {
    const o = at.get(s);
    const beats = o ? beatsOf(o, round.pair.members) : null;
    if (!beats) return round.family === 'me' ? ['waiting', 'waiting'] : ['waiting'];
    const done = s === step ? shown : round.view.watched.has(s) ? beats.length : 0;
    return beats.map((r, i) => (i < done ? TILE[r.kind] : 'waiting'));
  });
}

function Said({ head, text, note }: { head: string; text: string; note?: string }): JSX.Element {
  return (
    <>
      <p className="text-[0.8125rem] font-bold text-ink-2">{head}</p>
      <p className="mt-1 font-display text-[1.125rem] font-semibold leading-snug [overflow-wrap:anywhere]">{text}</p>
      {note ? <p className="mt-2 text-[0.9375rem] italic leading-snug text-ink-2 [overflow-wrap:anywhere]">“{note}”</p> : null}
    </>
  );
}

interface Half { shown: ReactNode; said: string | null }
function halves(r: KyResult, card: KyCard, round: RoundData, partner: Who): { left: Half; right: Half } {
  const label = (p: KyPick) => pickLabel(card, p, round.pair.names);
  const said = (verb: string, p: KyPick, note?: string) => `${verb} ${label(p)}${note ? `, with a note: ${note}` : ''}`;
  const empty: Half = { shown: <p className="pt-2 text-ink-3" aria-hidden="true">·</p>, said: '' };
  if (r.family === 'us') {
    const side = (id: string, head: string): Half => {
      const v = r.views[id];
      return v ? { shown: <Said head={head} text={label(v.pick)} note={v.note} />, said: said('said', v.pick, v.note) } : empty;
    };
    return { left: side(round.pair.me, 'Your telling'), right: side(partner.id, `${partner.name}'s telling`) };
  }
  const aboutMe = r.subject === round.pair.me;
  const answer: Half = { shown: <Said head={aboutMe ? 'Your answer' : `${partner.name}'s answer`} text={label(r.answer!)} note={r.note} />, said: said('answered', r.answer!, r.note) };
  const guess: Half = r.guess ? { shown: <Said head={aboutMe ? `${partner.name}'s guess` : 'Your guess'} text={label(r.guess)} />, said: said('guessed', r.guess) } : empty;
  return aboutMe ? { left: answer, right: guess } : { left: guess, right: answer };
}

export function RevealView({ round, step, partner, onExit, onWatched }: { round: RoundData; step: number; partner: Who; onExit: () => void; onWatched: (step: number) => void }): JSX.Element | null {
  const { family, pair, live, id } = round;
  const card = round.card(step)!;
  const outcome = round.outcome.steps.find((o) => o.step === step);
  const beats = useMemo(() => (outcome ? beatsOf(outcome, pair.members) : []), [outcome, pair.members]);
  const [at, setAt] = useState(0);
  const [popped, setPopped] = useState(false);
  const { state } = usePartnerState(id, step);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [at]);
  const beat = beats[at];
  if (!beat || !outcome) return null;

  const step0 = round.session?.steps[step];
  const author = step0?.source === 'custom' ? (step0.authorId === pair.me ? round.me : partner) : undefined;
  const area = areaOf(cardArea(card));
  const final = at === beats.length - 1;
  const { left, right } = halves(beat, card, round, partner);
  const next = () => {
    if (final) onWatched(step);
    else { setPopped(false); setAt(at + 1); }
  };
  return (
    <SessionShell title={titleOf(family)} step={Math.max(0, live.indexOf(step))} steps={live.length} me={round.me} partner={partner} partnerState={state} onExit={onExit}
      menu={<QuestionMenu family={family} sessionId={id} step={step} cardId={card.id} canSetAside={false} />}
      footer={<Button size="lg" block disabled={!popped} onClick={next}>Next</Button>}>
      <TileStrip tiles={tilesOf(round, step, at + (popped ? 1 : 0))} chip={popped ? { key: `${step}.${at}`, text: `+1 ${area.title}` } : null} />
      <div className="text-center">
        <h2 ref={heading} tabIndex={-1} className="font-display text-[1.375rem] font-semibold leading-tight outline-none" data-beat={`${step}.${at}`}>
          {beat.family === 'us' ? 'About the two of you' : beat.subject === pair.me ? 'About you' : `About ${partner.name}`}
        </h2>
        {author ? null : <p className="mt-1.5 text-[1rem] leading-snug text-ink-2">{card.text}</p>}
      </div>
      {author ? <PromptCard size="md" text={card.text} from={author} /> : null}
      <StageLabelsProvider value={WORDS[family]}>
        <RevealStage key={`${step}.${at}`} me={round.me} partner={partner} left={left.shown} right={right.shown} verdict={VERDICT[beat.kind]}
          caption={beat.kind === 'shared' ? 'Now you know.' : undefined} answers={left.said && right.said ? { me: left.said, partner: right.said } : undefined} delayMs={at === 0 ? 900 : 650}
          onDone={() => {
            setPopped(true);
            if (beat.kind === 'insync' || beat.kind === 'twin') haptics.success();
            else haptics.light();
          }} />
      </StageLabelsProvider>
      {family === 'me' && final && popped && outcome.twin ? <HostLine text={barnacle.line('twin', `${id}.${step}`)} /> : null}
    </SessionShell>
  );
}

/** The one follow-up, after the last bubble. */
export function FollowUpView({ round, surprise, partner, onExit, onNext }: { round: RoundData; surprise: Surprise; partner: Who; onExit: () => void; onNext: () => void }): JSX.Element {
  const { add } = useStoryQueue();
  const [talking, setTalking] = useState(false);
  const card = round.card(surprise.step)!;
  const text = surprise.kind === 'called' ? 'You called it. Ask for the story anyway.' : card.followUps?.[0] ?? "Ask them: what's the story there?";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const outcome = round.outcome.steps.find((o) => o.step === surprise.step);
  const result = outcome?.results.find((r) => r.family === 'us' || r.subject === partner.id);
  const theirs = result?.family === 'me' ? result.answer : result?.views[partner.id]?.pick;
  return (
    <SessionShell title={titleOf(round.family)} me={round.me} partner={partner} onExit={onExit} footer={<Button size="lg" block onClick={onNext}>See what grew</Button>}>
      <TileStrip tiles={tilesOf(round, -1, 0)} />
      <h2 ref={heading} tabIndex={-1} className="text-center font-display text-[1.375rem] font-semibold outline-none">One worth a story</h2>
      <PromptCard size="md" text={card.text} note={theirs ? `${partner.name}: ${pickLabel(card, theirs, round.pair.names)}` : undefined} />
      <FollowUp text={text} onTalking={() => setTalking(true)}
        onTellMeLater={() => quietly(add(`The story behind “${theirs ? pickLabel(card, theirs, round.pair.names) : card.reef}” (${card.reef})`.slice(0, 120), { moduleId: MODULE_ID, owedBy: partner.id }))} />
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </SessionShell>
  );
}
