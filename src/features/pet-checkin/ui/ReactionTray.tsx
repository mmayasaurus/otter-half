// What I can send back, built from what they asked for (spec 4.10).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { Button, Card, Section, TextField, cx, toast } from '@/core/ui';
import { GESTURES, LINES, contentText } from '../content/reactions';
import type { GestureId } from '../content/reactions';
import { earlierReply, isCurrentReply } from '../replies';
import { sendReaction, takeReactionBack } from '../store';
import type { Outgoing, Who } from '../store';
import { trayFor } from '../tray';
import { LIMITS } from '../types';
import type { ReactionRow, SharedRow } from '../types';
import { GestureStage, isGesture } from './GestureStage';

function Pick({ on, icon, children, onClick }: { on: boolean; icon?: string; children: ReactNode; onClick(): void }): ReactNode {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cx('flex min-h-12 w-full items-center gap-3 rounded-control border-2 px-3.5 py-2 text-left font-bold transition-transform active:scale-[0.98]',
        on ? 'border-cove bg-cove-soft text-ink' : 'border-line bg-surface text-ink')}>
      {icon && <span aria-hidden="true" className="text-2xl leading-none">{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {on && <span aria-hidden="true" className="text-sm text-cove">sent</span>}
    </button>
  );
}

/** A reply to words that were replaced since, next to the ones it was meant for. */
export function EarlierReply({ asked, children }: { asked: string; children: ReactNode }): ReactNode {
  return (
    <div className="mt-1.5 wrap-anywhere border-l-2 border-line-strong pl-2.5 text-sm text-ink-2">
      <p>To “{asked}”</p>
      <p className="font-semibold">{children}</p>
    </div>
  );
}

/** What came back to me: a paw, or their words. */
export function replyLine(r: ReactionRow, name: string): string {
  switch (r.reply?.kind) {
    case 'thanks': return `🐾 ${name} sent a paw back.`;
    case 'answer': return `${name}: “${r.reply.text ?? ''}”`;
    case 'in-person': return `${name}: “I'll tell you in person.”`;
    case 'yes': return `${name}: “Yes please.”`;
    case 'later': return `${name}: “Maybe later.”`;
    default: return '';
  }
}
export const reactionText = (r: Pick<ReactionRow, 'gesture' | 'contentId' | 'text'>): string =>
  r.text || contentText(r.contentId) || (isGesture(r.gesture) ? GESTURES[r.gesture].label : '');

export function ReactionTray({ who, shared, sent, name }: { who: Who; shared: SharedRow; sent: ReactionRow[]; name: string }): ReactNode {
  const tray = trayFor(shared, shared.id);
  const [playing, setPlaying] = useState<{ gesture: GestureId; n: number } | null>(null);
  const [own, setOwn] = useState('');
  const mine = (kind: ReactionRow['kind']): ReactionRow | undefined => sent.find((r) => r.kind === kind);

  const send = (out: Outgoing): void => {
    sendReaction(who, shared, out).then((ok) => {
      // Withdrawn while I was choosing: the screen has already gone quiet, and nothing needs saying.
      if (ok && out.kind !== 'gesture') sfx.play('pop');
    }, () => toast("That didn't send. One more tap may do it.", { tone: 'warn' }));
  };
  const gesture = (id: GestureId): void => {
    setPlaying((p) => ({ gesture: id, n: (p?.n ?? 0) + 1 }));
    send({ kind: 'gesture', gesture: id });
  };
  const list = (kind: 'line' | 'ask' | 'offer', ids: readonly string[]): ReactNode => ids.map((id) => (
    <Pick key={id} on={mine(kind)?.contentId === id} onClick={() => { if (mine(kind)?.contentId !== id) send({ kind, contentId: id }); }}>{contentText(id)}</Pick>
  ));

  return (
    <div className="grid gap-6">
      <Section className="mt-0" title="Send something back">
        {playing && <div className="mb-3"><GestureStage key={playing.n} gesture={playing.gesture} from={who.me.id} name={who.me.name} onDone={() => setPlaying(null)} /></div>}
        <div role="group" aria-label="Gestures" className="grid gap-2">
          {tray.gestures.map((id) => <Pick key={id} on={sent.some((r) => r.gesture === id)} icon={GESTURES[id].icon} onClick={() => gesture(id)}>{GESTURES[id].label}</Pick>)}
        </div>
      </Section>

      {tray.offers.length > 0 && <Section className="mt-0" title={shared.wish === 'one-thing' ? 'Lend a paw' : 'Offer a distraction'}><div role="group" aria-label="Offers" className="grid gap-2">{list('offer', tray.offers)}</div></Section>}
      {tray.asks.length > 0 && <Section className="mt-0" title="Tell me more"><div role="group" aria-label="Questions" className="grid gap-2">{list('ask', tray.asks)}</div></Section>}

      {(tray.lineBank || tray.ownWords) && (
        <Section className="mt-0" title="A line">
          {tray.lineBank && <div role="group" aria-label="Lines" className="grid gap-2">{list('line', LINES[tray.lineBank].map((l) => l.id))}</div>}
          {tray.ownWords && (
            <form className="mt-3 flex items-end gap-2" onSubmit={(e) => {
              e.preventDefault();
              if (!own.trim()) return;
              send({ kind: 'line', text: own });
              setOwn('');
            }}>
              <TextField className="min-w-0 flex-1" label="In your own words" value={own} onChange={setOwn} maxLength={LIMITS.lineText} showCount={own.length > 119} />
              <Button type="submit" variant="secondary" disabled={!own.trim()}>Send</Button>
            </form>
          )}
        </Section>
      )}

      {sent.length > 0 && (
        <Section className="mt-0" title="You sent">
          <Card padded={false}>
            <ul aria-label="You sent" className="divide-y divide-line">
              {sent.map((r) => {
                const earlier = earlierReply(r);
                return (
                <li key={r.id} className="flex items-center gap-2 py-2 pl-4 pr-2">
                  <div className="min-w-0 flex-1">
                    <p className="wrap-anywhere font-bold text-ink">{reactionText(r)}</p>
                    {isCurrentReply(r) && <p className="mt-0.5 wrap-anywhere text-ink-2">{replyLine(r, name)}</p>}
                    {earlier && <EarlierReply asked={earlier.asked}>{replyLine(r, name)}</EarlierReply>}
                  </div>
                  <Button variant="ghost" size="sm" className="shrink-0" onClick={() => void takeReactionBack(who, r)} aria-label={`Take back: ${reactionText(r)}`}>Take it back</Button>
                </li>
                );
              })}
            </ul>
          </Card>
        </Section>
      )}
    </div>
  );
}
