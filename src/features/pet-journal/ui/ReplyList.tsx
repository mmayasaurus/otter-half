// What came back to me, and what I kept of it. A gesture plays once, the first time I see it.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Card, Chip, Section, TextField, toast } from '@/core/ui';
import { OtterAvatar, OtterReaction } from '@/kits/pet-otter-kit';
import { gestureById } from '../content/gestures';
import { respond, saveQuietly, useReplies, useSeenPawAt } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { KeptReply, ReplyRow } from '../types';
import { SORRY, replyText, responseLine } from './ReplyTray';

function AnswerForm({ who, reply, onDone }: { who: Who; reply: ReplyRow; onDone(): void }): ReactNode {
  const [text, setText] = useState(reply.reply?.kind === 'answer' ? reply.reply.text ?? '' : '');
  const send = (kind: 'answer' | 'in-person'): void => {
    void respond(who, reply, kind, text).catch(() => toast(SORRY, { tone: 'warn' }));
    onDone();
  };
  return (
    <form className="mt-2.5 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send('answer'); }}>
      <TextField label="Your answer" value={text} onChange={setText} maxLength={LIMITS.answer} showCount={text.length > 239} autoComplete="off" />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={!text.trim()}>Answer</Button>
        <Chip onClick={() => send('in-person')}>I’ll tell you in person</Chip>
      </div>
    </form>
  );
}

function Row({ who, reply: r }: { who: Who; reply: ReplyRow }): ReactNode {
  const [editing, setEditing] = useState(false);
  const words = replyText(r);
  if (!words) return null; // sent by a newer version of the app: nothing sensible to show
  return (
    <li className="flex gap-3 p-3.5">
      <OtterAvatar memberId={r.from} size={40} face={gestureById(r.paw)?.face} />
      <div className="min-w-0 flex-1">
        <p className="inline-block wrap-anywhere rounded-card rounded-tl-none bg-cove-soft px-3.5 py-2 font-bold text-ink">
          {r.kind === 'paw' && <span aria-hidden="true">{gestureById(r.paw)?.icon} </span>}{words}
        </p>
        {r.reply && !editing && <p className="mt-1.5 wrap-anywhere font-semibold text-ink-2">{responseLine(r, null)}</p>}
        {r.kind === 'ask' && (r.reply && !editing
          ? <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setEditing(true)}>Change my answer</Button>
          : <AnswerForm who={who} reply={r} onDone={() => setEditing(false)} />)}
        {r.kind !== 'ask' && !r.reply && <Button size="sm" variant="secondary" icon="🐾" className="mt-2" aria-label={`Thanks for: ${words}`} onClick={() => saveQuietly(respond(who, r, 'thanks'))}>Thanks</Button>}
      </div>
    </li>
  );
}

export function ReplyList({ who, target, name }: { who: Who; target: string; name: string }): ReactNode {
  const replies = useReplies(target).filter((r) => r.from !== who.me.id);
  const [seenAt, setSeenAt] = useSeenPawAt();
  const [settled, setSettled] = useState(false);
  const [playing, setPlaying] = useState<ReplyRow | null>(null);
  const played = useRef(new Set<number>());
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 400); // let the screen arrive first
    return () => clearTimeout(t);
  }, []);
  const paw = replies.find((r) => r.kind === 'paw' && gestureById(r.paw) && r.at > seenAt);
  useEffect(() => {
    if (!settled || !paw || played.current.has(paw.at)) return;
    played.current.add(paw.at);
    setPlaying(paw);
    saveQuietly(setSeenAt(paw.at));
  }, [settled, paw, setSeenAt]);
  const call = gestureById(playing?.paw)?.call;
  if (!replies.length) return null;
  return (
    <Section className="mt-0" title={`From ${name}`}>
      {playing && call && <div className="mb-3 flex justify-center rounded-card bg-cove-soft py-2"><OtterReaction key={playing.id} memberId={playing.from} call={call} size={120} onDone={() => setPlaying(null)} /></div>}
      <Card padded={false}><ul aria-label={`From ${name}`} className="divide-y divide-line">{replies.map((r) => <Row key={r.id} who={who} reply={r} />)}</ul></Card>
    </Section>
  );
}

/** Replies folded into a page or set when it was taken back. Only its owner ever sees them. */
export function KeptReplies({ kept = [], name }: { kept?: readonly KeptReply[]; name: string }): ReactNode {
  const lines = kept.map((k) => ({ at: k.at, text: replyText(k) })).filter((k) => k.text);
  if (!lines.length) return null;
  return (
    <Section className="mt-0" title={`Kept from ${name}`} description="Only you can see these.">
      <Card variant="flat"><ul className="grid gap-1.5">{lines.map((k, i) => <li key={`${k.at}.${i}`} className="wrap-anywhere text-ink">“{k.text}”</li>)}</ul></Card>
    </Section>
  );
}
