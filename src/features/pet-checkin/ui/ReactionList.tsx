// What came back to me on one entry: gestures replay once, lines are bubbles, questions can be answered (3.4, 4.10).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Card, Chip, Section, TextField } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { GESTURES } from '../content/reactions';
import { earlierReply, isCurrentReply } from '../replies';
import { replyTo } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { KeptReaction, ReactionRow } from '../types';
import { GesturePicture, GestureStage, isGesture } from './GestureStage';
import { EarlierReply, reactionText } from './ReactionTray';

function Thanks({ onClick, what }: { onClick(): void; what: string }): ReactNode {
  return <Button size="sm" variant="secondary" icon="🐾" onClick={onClick} aria-label={`Thanks for: ${what}`}>Thanks</Button>;
}

/** Stays put when the question changes under it: what I have typed is mine to keep, and to look at again. */
function AnswerForm({ who, r, name, onDone }: { who: Who; r: ReactionRow; name: string; onDone(): void }): ReactNode {
  const [asked] = useState(r.contentId);
  const [text, setText] = useState(isCurrentReply(r) && r.reply?.kind === 'answer' ? r.reply.text ?? '' : '');
  return (
    <form className="mt-2 grid gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!text.trim()) return;
      void replyTo(who, r, 'answer', text);
      onDone();
    }}>
      {asked !== r.contentId && text && <p role="status" className="text-sm font-semibold text-ink-2">{name} changed the question.</p>}
      <TextField label="Your answer" value={text} onChange={setText} maxLength={LIMITS.replyText} showCount={text.length > 119} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={!text.trim()}>Answer</Button>
        <Chip onClick={() => { void replyTo(who, r, 'in-person'); onDone(); }}>I'll tell you in person</Chip>
      </div>
    </form>
  );
}

function myReply(r: ReactionRow): string {
  switch (r.reply?.kind) {
    case 'thanks': return 'You sent a paw back.';
    case 'answer': return `You: “${r.reply.text ?? ''}”`;
    case 'in-person': return "You: “I'll tell you in person.”";
    case 'yes': return 'You: “Yes please.”';
    case 'later': return 'You: “Maybe later.”';
    default: return '';
  }
}

function Row({ who, r, name }: { who: Who; r: ReactionRow; name: string }): ReactNode {
  const [editing, setEditing] = useState(false);
  const text = reactionText(r);
  if (!text) return null; // sent by a newer version of the app: nothing sensible to draw
  const thanks = <Thanks what={text} onClick={() => void replyTo(who, r, 'thanks')} />;
  const replied = isCurrentReply(r);
  const earlier = earlierReply(r);
  const said = replied ? <p className="mt-1.5 wrap-anywhere font-semibold text-ink-2">{myReply(r)}</p> : null;
  if (r.kind === 'gesture' && isGesture(r.gesture)) {
    return (
      <li className="flex items-center gap-3 p-3">
        <GesturePicture gesture={r.gesture} from={r.from} size={72} label={GESTURES[r.gesture].label} />
        <div className="min-w-0 flex-1"><p className="font-bold text-ink">{text}</p>{said}</div>
        {!replied && thanks}
      </li>
    );
  }
  return (
    <li className="flex gap-3 p-3">
      <OtterAvatar memberId={r.from} size={40} />
      <div className="min-w-0 flex-1">
        <p className="inline-block wrap-anywhere rounded-card rounded-tl-none bg-cove-soft px-3.5 py-2 font-bold text-ink">{text}</p>
        {!editing && said}
        {earlier && <EarlierReply asked={earlier.asked}>{myReply(r)}</EarlierReply>}
        {r.kind === 'ask' && (replied && !editing
          ? <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setEditing(true)}>Change my answer</Button>
          : <AnswerForm who={who} r={r} name={name} onDone={() => setEditing(false)} />)}
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {r.kind === 'offer' && !replied && (
            <>
              <Button size="sm" onClick={() => void replyTo(who, r, 'yes')}>Yes please</Button>
              <Button size="sm" variant="secondary" onClick={() => void replyTo(who, r, 'later')}>Maybe later</Button>
            </>
          )}
          {!replied && thanks}
        </div>
      </div>
    </li>
  );
}

/** `since` is the newest reaction I had already seen when the screen opened: later gestures play once, in turn. */
export function ReactionList({ who, reactions, name, since }: { who: Who; reactions: ReactionRow[]; name: string; since: number }): ReactNode {
  const base = useRef(since);
  const [played, setPlayed] = useState<ReadonlySet<string>>(new Set());
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 350); // let the screen arrive before anything performs on it
    return () => clearTimeout(t);
  }, []);
  if (!reactions.length) return null;
  const next = settled ? reactions.find((r) => r.kind === 'gesture' && isGesture(r.gesture) && r.at > base.current && !played.has(r.id)) : undefined;
  return (
    <Section className="mt-0" title={`From ${name}`}>
      {next && isGesture(next.gesture) && (
        <div className="mb-3"><GestureStage key={next.id} gesture={next.gesture} from={next.from} name={name} onDone={() => setPlayed((p) => new Set(p).add(next.id))} /></div>
      )}
      <Card padded={false}><ul aria-label={`From ${name}`} className="divide-y divide-line">{reactions.map((r) => <Row key={r.id} who={who} r={r} name={name} />)}</ul></Card>
    </Section>
  );
}

/** Reactions folded into my entry when its share ended. Plain text, and only mine to see. */
export function KeptList({ kept }: { kept: KeptReaction[] }): ReactNode {
  const lines = kept.map((k) => ({ at: k.at, text: reactionText(k) })).filter((k) => k.text);
  if (!lines.length) return null;
  return (
    <Section className="mt-0" title="Kept" description="Things said about this one. Only you can see them.">
      <Card variant="flat"><ul aria-label="Kept" className="grid gap-1.5">{lines.map((k) => <li key={`${k.at}${k.text}`} className="wrap-anywhere text-ink">“{k.text}”</li>)}</ul></Card>
    </Section>
  );
}
