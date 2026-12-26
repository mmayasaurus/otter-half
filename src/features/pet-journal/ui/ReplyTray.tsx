// What I can send back: one gesture, one line, one question. Each replaces the last of its kind (spec 4.7).
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, Card, Section, TextField, cx, toast } from '@/core/ui';
import { OtterReaction } from '@/kits/pet-otter-kit';
import { ASKS, askById } from '../content/asks';
import { GESTURES, gestureById } from '../content/gestures';
import { pickAsks } from '../logic/pick';
import { sendReply, takeReplyBack, useReplies } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { KeptReply, ReplyKind, ReplyRow, ShelfId } from '../types';

export const SORRY = 'That didn’t take. One more tap may do it.';
export const replyText = (r: Pick<KeptReply, 'kind' | 'paw' | 'askId' | 'text'>): string =>
  (r.kind === 'paw' ? gestureById(r.paw)?.label : r.kind === 'ask' ? askById(r.askId)?.text : r.text) ?? '';

/** What the author said to a reply, in the words of whoever reads it. */
export function responseLine(r: ReplyRow, name: string | null): string {
  switch (r.reply?.kind) {
    case 'thanks': return name ? `🐾 ${name} sent a paw back.` : '🐾 You sent a paw back.';
    case 'in-person': return `${name ?? 'You'}: “I’ll tell you in person.”`;
    case 'answer': return `${name ?? 'You'}: “${r.reply.text ?? ''}”`;
    default: return '';
  }
}

function Choice({ on, icon, children, onClick }: { on: boolean; icon?: string; children: ReactNode; onClick(): void }): ReactNode {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cx('flex min-h-12 w-full items-center gap-3 rounded-control border-2 px-3.5 py-2 text-left font-bold text-ink transition-transform active:scale-[0.98]', on ? 'border-cove bg-cove-soft' : 'border-line bg-surface')}>
      {icon && <span aria-hidden="true" className="text-2xl leading-none">{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {on && <span className="text-sm text-cove">sent</span>}
    </button>
  );
}

export function ReplyTray({ who, target, about, name }: { who: Who; target: string; about: ShelfId | 'tides' | undefined; name: string }): ReactNode {
  const replies = useReplies(target);
  const sent = replies.filter((r) => r.from === who.me.id);
  const asks = useMemo(() => pickAsks(ASKS, target, about), [target, about]);
  const [own, setOwn] = useState('');
  const [playing, setPlaying] = useState<{ id: string; n: number } | null>(null);
  const mine = (kind: ReplyKind): ReplyRow | undefined => sent.find((r) => r.kind === kind);

  const send = (kind: ReplyKind, what: { paw?: string; text?: string; askId?: string }): void => {
    // Resolves false when the page went home while I was choosing: the screen has already gone quiet.
    void sendReply(who, target, kind, what).then((ok) => { if (ok && kind !== 'paw') sfx.play('pop'); }, () => toast(SORRY, { tone: 'warn' }));
  };
  const gesture = (id: string): void => {
    setPlaying((p) => ({ id, n: (p?.n ?? 0) + 1 }));
    haptics.light();
    if (mine('paw')?.paw !== id) send('paw', { paw: id });
  };
  const playingCall = gestureById(playing?.id)?.call;

  return (
    <div className="grid gap-6">
      <Section className="mt-0" title="Send something back">
        {playing && playingCall && <div className="mb-3 flex justify-center rounded-card bg-cove-soft py-2"><OtterReaction key={playing.n} memberId={who.me.id} call={playingCall} size={120} onDone={() => setPlaying(null)} /></div>}
        <div role="group" aria-label="Gestures" className="grid gap-2">
          {GESTURES.map((g) => <Choice key={g.id} on={mine('paw')?.paw === g.id} icon={g.icon} onClick={() => gesture(g.id)}>{g.label}</Choice>)}
        </div>
      </Section>
      {asks.length > 0 && (
        <Section className="mt-0" title="Tell me more">
          <div role="group" aria-label="Questions" className="grid gap-2">
            {asks.map((a) => <Choice key={a.id} on={mine('ask')?.askId === a.id} onClick={() => { if (mine('ask')?.askId !== a.id) send('ask', { askId: a.id }); }}>{a.text}</Choice>)}
          </div>
        </Section>
      )}
      <Section className="mt-0" title="In your own words">
        <form className="flex items-end gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!own.trim()) return;
          send('line', { text: own });
          setOwn('');
        }}>
          <TextField className="min-w-0 flex-1" label="A line" hideLabel placeholder={mine('line') ? 'Say it another way' : 'A line back'} value={own} onChange={setOwn} maxLength={LIMITS.reply} showCount={own.length > 119} autoComplete="off" />
          <Button type="submit" variant="secondary" disabled={!own.trim()}>Send</Button>
        </form>
      </Section>
      {sent.length > 0 && (
        <Section className="mt-0" title="You sent">
          <Card padded={false}>
            <ul aria-label="You sent" className="divide-y divide-line">
              {sent.map((r) => replyText(r) && (
                <li key={r.id} className="flex items-center gap-2 py-2 pl-4 pr-2">
                  <div className="min-w-0 flex-1">
                    <p className="wrap-anywhere font-bold text-ink">{replyText(r)}</p>
                    {r.reply && <p className="mt-0.5 wrap-anywhere text-ink-2">{responseLine(r, name)}</p>}
                  </div>
                  <Button variant="ghost" size="sm" className="shrink-0" aria-label={`Take it back: ${replyText(r)}`} onClick={() => void takeReplyBack(who, r).catch(() => toast(SORRY, { tone: 'warn' }))}>Take it back</Button>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      )}
    </div>
  );
}
