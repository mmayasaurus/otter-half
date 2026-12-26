// Both bubbles pop: one card, two answers, and what they lead to (spec 3.5).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { barnacle } from '@/kits/party-play-kit';
import { FollowUp, HostLine, PromptCard, RevealStage, TalkingOverlay, popDelay } from '@/kits/party-stage-kit';
import { CaseCard } from '../components/CaseCard';
import { HAVE_WORD, HaveMark } from '../components/HaveMark';
import { TitleCard, holdersOf } from '../components/TitleCard';
import { WhoPick } from '../components/WhoPick';
import { CASE_SECONDS, CASE_SETTING } from '../config';
import { packTitle } from '../decks';
import type { Later } from '../hooks/useLater';
import type { CaseStart } from '../hooks/useLiveLink';
import { usePair } from '../hooks/usePair';
import { isContested, neverVerdict, outcomeOf, whichVerdict } from '../logic/score';
import { caseLine, firstSpeaker, followUpFor } from '../logic/stories';
import { titleText } from '../logic/titles';
import type { AnyEntry, ConfSession, Have, Seats } from '../logic/types';
import { nameOfPick, normalizeWho } from '../logic/who';

/** After the first reveal of a visit there is nobody to wait for. */
const NEXT_DELAY_MS = 500;

export function Reveal(p: {
  session: ConfSession; index: number; seats: Seats; mine: AnyEntry; theirs: AnyEntry; first: boolean;
  /** Has this holder held this very title since an earlier session? */
  heldBefore: (holder: string) => boolean;
  later: Later; remoteCase: CaseStart | null; onCase: (c: CaseStart) => void;
  onSeen: () => void;
}) {
  const { session, index, seats } = p;
  const { me, partner, other } = usePair();
  const reduced = useReducedMotion();
  const [seconds] = useMySetting<30 | 60 | 0>(CASE_SETTING, CASE_SECONDS);
  const [delay] = useState(() => (p.first || session.reveal === 'per-step' ? popDelay(Math.max(p.mine.sealedAt, p.theirs.sealedAt), now()) : NEXT_DELAY_MS));
  const [settled, setSettled] = useState(false);
  const [talking, setTalking] = useState(false);
  const { onSeen } = p;
  const seen = useRef(false);
  // The title or the debate is what a reveal is for: bring it above the buttons on a short phone.
  const below = useRef<HTMLDivElement>(null);
  useEffect(() => { if (settled) below.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }, [settled, reduced]);
  useEffect(() => {
    if (!settled || seen.current) return;
    seen.current = true;
    onSeen();
  }, [settled, onSeen]);

  const step = session.steps[index]!;
  const { deck } = session.config;
  const people = [me, other] as const;
  const author = step.source !== 'custom' ? undefined : step.authorId === me.id ? me : step.authorId === partner?.id ? partner ?? undefined : undefined;
  const eyebrow = author ? undefined : step.source === 'custom' ? 'A bottle' : packTitle(deck, step.pack) ?? 'From the deck';

  let stage;
  let under = null;
  let verdictKind: string;
  if (deck === 'which') {
    const x = normalizeWho(p.mine.answer!, me.id, seats);
    const y = normalizeWho(p.theirs.answer!, other.id, seats);
    const out = me.id === seats[0] ? outcomeOf(x, y, seats) : outcomeOf(y, x, seats);
    const { verdict, caption } = whichVerdict(out, x, me.id, other.name);
    verdictKind = verdict;
    const mood = (id: string) => (!settled ? 'idle' as const : out === 'one' ? (id === x ? 'delighted' as const : 'smug' as const) : isContested(out) ? 'curious' as const : 'delighted' as const);
    stage = (
      <RevealStage me={me} partner={other} verdict={verdict} caption={caption} delayMs={delay} onDone={() => setSettled(true)}
        answers={{ me: nameOfPick(x, people), partner: nameOfPick(y, people) }}
        left={<WhoPick who={x} people={people} mood={mood} />} right={<WhoPick who={y} people={people} mood={mood} />} />
    );
    if (settled && (out === 'one' || out === 'both')) {
      const held = p.heldBefore(x);
      under = <TitleCard holders={holdersOf(x, people)} text={titleText(step)} mood="delighted" announce entrance={held ? 'glint' : 'drop'} footnote={held ? 'Still holding it.' : 'New for the shelf.'} />;
    } else if (settled && isContested(out)) {
      const first = firstSpeaker(session.seed, index, seats);
      under = (
        <CaseCard step={index} headline={caseLine(session.seed, index)} speakers={first === me.id ? [me, other] : [other, me]} seconds={seconds}
          later={p.later} onTalking={() => setTalking(true)} remote={p.remoteCase} onStart={p.onCase} />
      );
    }
  } else {
    const x = p.mine.answer as Have;
    const y = p.theirs.answer as Have;
    const { verdict, caption } = neverVerdict(x, y, p.mine.prediction as Have | undefined);
    verdictKind = verdict;
    const guess = (about: string, said: string | undefined, truth: Have) => (said ? { about, said: said as Have, called: said === truth } : undefined);
    stage = (
      <RevealStage me={me} partner={other} verdict={verdict} caption={caption} delayMs={delay} onDone={() => setSettled(true)}
        answers={{ me: HAVE_WORD[x].toLowerCase(), partner: HAVE_WORD[y].toLowerCase() }}
        left={<HaveMark have={x} guess={guess(other.name, p.mine.prediction, y)} />}
        right={<HaveMark have={y} guess={guess(me.name, p.theirs.prediction, x)} />} />
    );
    const nudge = followUpFor({ step, seed: session.seed, index, mine: x, theirs: y, partner: other });
    if (settled && nudge) {
      // Only the listener pins a story. Once it is pinned both phones say so.
      under = <FollowUp text={nudge.text} onTellMeLater={nudge.pin || p.later.done ? p.later.onTellMeLater : undefined} laterDone={p.later.done} onTalking={() => setTalking(true)} />;
    }
  }

  return (
    <>
      <motion.div animate={settled && author && !reduced ? { rotate: [0, -2, 2, -1, 0] } : { rotate: 0 }} transition={{ duration: 0.7 }}>
        <PromptCard size="md" text={deck === 'which' ? `Which of us would ${step.text}?` : `Never have I otter ${step.text}`} from={author} eyebrow={eyebrow} />
      </motion.div>
      {stage}
      {under ? <div ref={below} className="scroll-mb-5">{under}</div> : null}
      {settled && session.launch && (verdictKind === 'twin' || verdictKind === 'discovery') ? <HostLine text={barnacle.line(verdictKind, `${session.seed}:${index}`)} /> : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
