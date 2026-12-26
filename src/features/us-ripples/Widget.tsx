// Home card (spec 3.10): both skies, the newest ripple for me with one tap to answer it, three quick hellos.
// It counts nothing.
import { useEffect, useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { go, link } from '@/core/nav';
import { Button, toast } from '@/core/ui';
import { SkyBadge, useSky, useUs } from '@/kits/us-common-kit';
import { answerRipple, sendRipple, takeBack } from './actions';
import { COPY, RIPPLES } from './catalog';
import { COLL, FEATURE, TAKE_BACK_TOAST_MS } from './constants';
import { useRows, useWaterClock } from './hooks';
import { receivedLive } from './ripples';
import type { AnswerKind, Ripple } from './types';

/** How long the card says that an answer went out before it offers the next ripple. */
const SENT_BACK_MS = 4000;
const QUICK = ['thinking', 'miss', 'hug'] as const;
/** The answer offered on the card. "Tell me more" leaves for Chat, so the card offers a wave instead. */
const firstAnswer = (r: Ripple): { kind: AnswerKind; label: string } =>
  (r.kind === 'hug' || r.kind === 'miss' || r.kind === 'proud' ? { kind: 'squeeze', label: 'Squeeze' } : { kind: 'wave', label: 'Wave back' });

export default function Widget(): ReactElement {
  const raft = useUs();
  const { me, partner, profile } = raft;
  const { rows } = useRows<Ripple>(COLL.ripples);
  const at = useWaterClock(rows);
  const partnerSky = useSky(partner?.id ?? '');
  const [answered, setAnswered] = useState(false);
  const open = (sub: string): void => go(link(FEATURE, sub));
  // The next ripple stays back for a moment: its answer would otherwise slip under the finger that just gave this one.
  const [resting, setResting] = useState(false);
  useEffect(() => {
    if (!resting) return;
    const timer = setTimeout(() => setResting(false), SENT_BACK_MS);
    return () => clearTimeout(timer);
  }, [resting]);
  const newest = resting ? undefined : receivedLive(rows, me.id, at).find((r) => !r.data.answer);
  const answer = newest ? firstAnswer(newest.data) : null;

  const quick = (kind: (typeof QUICK)[number]): void => {
    if (!partner) return open('/');
    const result = sendRipple(raft, { kind }, { partnerSky, partnerTz: profile.places[partner.id]?.tz });
    if (!result.ok) return void toast(COPY.cooldown, { key: 'us-ripples.pace' });
    sfx.play('pop');
    haptics.light();
    toast(RIPPLES[kind].sent, {
      icon: RIPPLES[kind].emoji, duration: TAKE_BACK_TOAST_MS, key: 'us-ripples.sent',
      action: { label: COPY.takeBack, onClick: () => { if (takeBack({ id: result.id, data: result.ripple }, me)) toast(COPY.tookBack); } },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 items-center gap-1">
        <SkyBadge member={me.id} size="sm" showEmpty />
        {partner ? <SkyBadge member={partner.id} size="sm" /> : null}
        {newest && answer && partner ? (
          <>
            <button type="button" onClick={() => open(`/ripple/${encodeURIComponent(newest.id)}`)} className="min-h-11 min-w-0 flex-1 pl-1 text-left active:opacity-70">
              <span className="line-clamp-2 font-bold leading-tight text-ink" aria-live="polite">{partner.name}: {newest.data.label.toLowerCase()} <span aria-hidden="true">{newest.data.emoji}</span></span>
            </button>
            <Button size="sm" variant="secondary" onClick={() => { if (answerRipple(raft, newest, answer.kind)) { sfx.play('pop'); haptics.light(); setAnswered(true); setResting(true); } }}>{answer.label}</Button>
          </>
        ) : <p role="status" className="min-w-0 flex-1 pl-1 text-ink-2">{answered ? 'Sent back across the water.' : 'Send a ripple'}</p>}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {QUICK.map((kind) => (
          <button key={kind} type="button" onClick={() => quick(kind)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control bg-surface-2 px-1 py-1.5 text-center active:scale-95">
            <span aria-hidden="true" className="text-xl leading-none">{RIPPLES[kind].emoji}</span>
            <span className="text-xs font-bold leading-tight text-ink">{RIPPLES[kind].tile}</span>
          </button>
        ))}
        <button type="button" onClick={() => open('/squeeze')} className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control bg-tone-soft px-1 py-1.5 active:scale-95">
          <span aria-hidden="true" className="text-xl leading-none">🐾</span>
          <span className="text-xs font-bold leading-tight text-ink">Squeeze</span>
        </button>
      </div>
    </div>
  );
}
