// Both bubbles pop: one dilemma, two answers, in the same instant on both phones (spec 3.5).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { FollowUp, PromptCard, RevealStage, TalkingOverlay, popDelay } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { Side } from '../parts/Answer';
import { usePair } from '../hooks/usePair';
import { verdictFor } from '../logic/score';
import type { DilemmaEntry, DilemmaStep } from '../logic/types';
import { TONE_LABELS } from '../logic/types';
import { NO_LEAD } from './DilemmaAnswer';

export function DilemmaReveal(p: {
  step: DilemmaStep; mine: DilemmaEntry; theirs: DilemmaEntry;
  /** Only on the split most worth talking about. */
  followUp?: { text: string; onTellMeLater: () => void; done: boolean };
  onSeen: () => void;
}) {
  const { me, partner, other } = usePair();
  const { step, mine, theirs } = p;
  const [delay] = useState(() => popDelay(Math.max(mine.sealedAt, theirs.sealedAt), now()));
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(false);
  const [talking, setTalking] = useState(false);
  const x = mine.answer!;
  const y = theirs.answer!;
  const { verdict, caption, called } = verdictFor(x, y, mine.prediction);
  const author: Who | undefined = step.authorId === me.id ? me : step.authorId !== undefined && step.authorId === partner?.id ? partner : undefined;

  const { onSeen } = p;
  const seen = useRef(false);
  useEffect(() => {
    if (!settled || seen.current) return;
    seen.current = true;
    onSeen();
  }, [settled, onSeen]);

  return (
    <>
      <motion.div animate={settled && author && !reduced ? { rotate: [0, -2, 2, -1, 0] } : { rotate: 0 }} transition={{ duration: 0.7 }}>
        <PromptCard size="md" text={step.lead ?? NO_LEAD} {...(author ? { from: author } : { eyebrow: step.pack ? TONE_LABELS[step.pack] : 'A bottle' })}
          note={`${step.a}  ·  ${step.b}`} />
      </motion.div>
      <RevealStage me={me} partner={other} verdict={verdict} caption={caption} delayMs={delay} onDone={() => setSettled(true)}
        answers={{ me: step[x], partner: step[y] }}
        left={<Side pick={step[x]} note={mine.note} guess={mine.prediction && { about: other.name, text: step[mine.prediction], called }} />}
        right={<Side pick={step[y]} note={theirs.note} guess={theirs.prediction && { about: me.name, text: step[theirs.prediction], called: theirs.prediction === x }} />} />
      {settled && p.followUp ? (
        <FollowUp text={p.followUp.text} onTellMeLater={p.followUp.onTellMeLater} laterDone={p.followUp.done} onTalking={() => setTalking(true)} />
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
