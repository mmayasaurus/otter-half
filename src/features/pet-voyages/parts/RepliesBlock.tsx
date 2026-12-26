// Who said what, for whoever is looking. It never says that somebody has not answered.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, Card } from '@/core/ui';
import { Otter, OtterAvatar, OtterPair } from '@/kits/pet-otter-kit';
import { fillBlank } from '@/kits/pet-world-kit';
import type { Discovery } from '@/kits/pet-world-kit';
import { COPY, fill, pickLine } from '../content/copy';
import { CONTRAST_LINES, MATCH_LINES, STAND_IN_INTROS } from '../content/lines';
import { blankFor } from '../data/places';
import type { Otters } from '../data/store';
import { currentPair } from '../logic/reveal';
import type { RepliesView, ReplyFace } from '../logic/reveal';
import type { MemberId, ReplyView, Voyage } from '../types';
import { Clam } from './Clam';

interface Props {
  voyage: Voyage; view: RepliesView; replies: readonly ReplyView[]; found: Discovery | null; otters: Otters; me: MemberId | undefined;
  /** I sealed mine a moment ago: let the shell snap shut */
  justSent: boolean; onAnswer: () => void;
}

export function RepliesBlock({ voyage, view, replies, found, otters, me, justSent, onAnswer }: Props): ReactNode {
  const { id, data } = voyage;
  const { state, faces } = view;
  const opened = state === 'open' || state === 'open-standin';
  // The moment both open while I am looking, it should be heard and felt.
  const before = useRef(state);
  useEffect(() => {
    if (opened && before.current !== state && faces.length > 1) { sfx.play('match'); haptics.success(); }
    before.current = state;
  }, [state, opened, faces.length]);
  const snapped = useRef(false);
  useEffect(() => {
    if (!justSent || snapped.current || state !== 'waiting') return;
    snapped.current = true;
    sfx.play('flip');
    haptics.medium();
  }, [justSent, state]);

  const text = (replyId: string): string => found?.replies.find((r) => r.id === replyId)?.text ?? '…';
  const sentence = (m: MemberId, line: string): string => (data.story ? fillBlank(blankFor(data.story, m).stem, line) : line);
  const mine = faces.find((f) => f.memberId === me);
  const other = faces.find((f) => f.memberId !== me);

  const real = (f: Extract<ReplyFace, { kind: 'real' }>): ReactNode => (
    <Card key={f.memberId} variant="flat" className="pvy-rise flex flex-col gap-2" data-testid={`answer-${f.memberId}`}>
      <p className="flex items-center gap-2 text-sm font-bold text-ink-2"><OtterAvatar memberId={f.memberId} size={32} />{f.memberId === me ? 'You' : otters.human(f.memberId)}</p>
      <p className="font-bold text-ink">{text(f.replyId)}</p>
      <p className="pvy-hand text-[1.0625rem] leading-snug [overflow-wrap:anywhere] text-ink">{sentence(f.memberId, f.line)}</p>
      {f.auto && <p className="text-sm text-ink-2">{fill(COPY.otterFilled, otters.named(f.memberId))}</p>}
    </Card>
  );
  const guess = (m: MemberId, replyId: string, line: string, intro: string): ReactNode => (
    <div key={m} className="pvy-rise flex items-center gap-3 rounded-card border-2 border-dashed border-line p-3" data-testid={`standin-${m}`}>
      <Otter memberId={m} size={88} pose="write" face="cheeky" label={`${otters.named(m).name} with a pencil`} className="shrink-0" />
      <div className="min-w-0">
        <p className="text-sm text-ink-2">{intro}</p>
        <p className="pvy-pencil mt-1 text-ink">{text(replyId)}</p>
        <p className="pvy-pencil mt-0.5 text-lg leading-snug [overflow-wrap:anywhere] text-ink">{sentence(m, line)}</p>
      </div>
    </div>
  );
  const ask = (label: string): ReactNode => <Button block onClick={onAnswer}>{label}</Button>;

  if (state === 'outside-none') return null;
  if (state === 'outside-sealed') return <Card variant="flat" className="text-ink-2">{COPY.sealedOutside}</Card>;
  if (state === 'ask') {
    return (
      <Card className="flex flex-col gap-4">
        {found && <p className="font-display text-lg font-semibold text-balance text-ink">{found.question}</p>}
        {ask(COPY.answer)}
      </Card>
    );
  }
  if (state === 'theirs-sealed' && other) {
    return (
      <Card className="flex flex-col items-center gap-3 text-center" data-testid="sealed-theirs">
        <Clam memberId={other.memberId} open={false} size={120} label={`A closed clam from ${otters.human(other.memberId)}`} />
        <p className="font-bold text-ink">{fill(COPY.sealedByThem, undefined, { name: otters.human(other.memberId) })}</p>
        {ask(COPY.answerOpens)}
      </Card>
    );
  }
  if (state === 'standin-for-me' && mine?.kind === 'standin') {
    return (
      <Card className="flex flex-col gap-4">
        {guess(mine.memberId, mine.replyId, mine.line, fill(COPY.keptSeat, otters.named(mine.memberId)))}
        {ask(COPY.addYourOwn)}
      </Card>
    );
  }
  if (state === 'waiting' && mine?.kind === 'real' && other) {
    return (
      <div className="flex flex-col gap-3">
        <Card className="flex flex-col items-center gap-2 text-center" data-testid="sealed-mine">
          <Clam memberId={mine.memberId} open={false} snap={justSent} size={120} label="Your sealed reply" />
          <p className="font-bold text-ink">{fill(COPY.sealedWaiting, undefined, { name: otters.named(other.memberId).name })}</p>
        </Card>
        {real(mine)}
      </div>
    );
  }

  const pair = faces.length > 1 ? currentPair(data, replies) : undefined;
  return (
    <div className="flex flex-col gap-3" data-testid="replies-open">
      {pair && (
        <Card className="flex flex-col items-center gap-2 overflow-hidden text-center">
          <div className={pair === 'match' ? '-mt-4' : '-mt-12'}><OtterPair scene={pair === 'match' ? 'cheer' : 'side-by-side'} size={260} {...(pair === 'match' ? {} : { faces: ['cheeky', 'curious'] as ['cheeky', 'curious'] })} /></div>
          <p className="font-display text-lg font-semibold text-balance text-ink" data-testid="pair-line">{fill(pickLine(pair === 'match' ? MATCH_LINES : CONTRAST_LINES, id), otters.named(data.launchedBy))}</p>
        </Card>
      )}
      {faces.map((f) => f.kind === 'real' ? real(f) : f.kind === 'standin'
        ? guess(f.memberId, f.replyId, f.line, fill(pickLine(STAND_IN_INTROS, id), otters.named(f.memberId), { partner: otters.human(f.memberId) })) : null)}
      {view.footnotes.map((n) => (
        <p key={n.memberId} className="pvy-pencil px-2 text-ink-2">{fill(COPY.footnote, otters.named(n.memberId), { line: `${text(n.replyId)} ${sentence(n.memberId, n.line)}` })}</p>
      ))}
    </div>
  );
}
