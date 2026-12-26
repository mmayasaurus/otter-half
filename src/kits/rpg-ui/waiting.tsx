// Fray holding an end, and an invitation for two. Neither has a prop that could say how long anybody was elsewhere.
import { useEffect, useReducer, useRef, type JSX } from 'react';
import { Button } from '@/core/ui';
import { hash32 } from '@/kits/rpg-engine';
import { COPY, FRAY_LINES, INVITES, say, sayTitle } from './copy';
import { frayLine } from './countdown';
import { RopeEnd } from './glyphs';
import { useBusy } from './motion';
import { warnOnce } from './num';
import type { FrayBannerProps, TogetherCardProps } from './types';

export function FrayBanner({ heroName, rule, ruleIndex, tone = 'holding', mascot }: FrayBannerProps): JSX.Element {
  const order = ruleIndex === undefined ? undefined : say(COPY.order, { n: ruleIndex + 1 });
  const quoted = rule ? `“${rule}”` : undefined;
  const second = order || quoted ? [order, quoted].filter(Boolean).join(': ')
    : tone === 'acted' ? say(COPY.byStance) : say(FRAY_LINES[hash32(heroName) % FRAY_LINES.length], { hero: heroName });
  return (
    <div role="status" className="flex min-h-11 w-full items-center gap-2.5 bg-surface-2 px-4 py-2 text-ink">
      {mascot ?? <RopeEnd size={28} />}
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-bold wrap-anywhere">{say(tone === 'acted' ? COPY.byFray : COPY.frayHolding, { hero: heroName })}</span>
        <span className="block text-sm leading-snug text-ink-2 wrap-anywhere">{second}</span>
      </span>
    </div>
  );
}

const MINUTE = 60_000;
/** Milliseconds until `waitUntil`, from the feature's clock reading plus local elapsed time. undefined = unknown. */
function useLeft(waitUntil?: number, nowMs?: number): number | undefined {
  const base = useRef({ nowMs, at: performance.now() });
  if (base.current.nowMs !== nowMs) base.current = { nowMs, at: performance.now() };
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const left = waitUntil === undefined || nowMs === undefined ? undefined : waitUntil - nowMs - (performance.now() - base.current.at);
  const open = left !== undefined && left <= 0;
  useEffect(() => {
    if (waitUntil === undefined || nowMs === undefined || open) return undefined;
    const every = setInterval(tick, MINUTE);
    const rest = waitUntil - nowMs - (performance.now() - base.current.at);
    const atZero = rest < 2 ** 31 ? setTimeout(tick, Math.max(0, rest) + 20) : undefined;
    return () => {
      clearInterval(every);
      clearTimeout(atZero);
    };
  }, [waitUntil, nowMs, open]);
  return left;
}

export function TogetherCard(p: TogetherCardProps): JSX.Element {
  const { what, waitUntil, onContinueWithFray, onElsewhere, nowMs, partnerName = '', invited, onInvite, meanwhile, mascot } = p;
  const left = useLeft(waitUntil, nowMs);
  if (waitUntil !== undefined && nowMs === undefined) warnOnce('TogetherCard needs nowMs together with waitUntil');
  const { busy, press } = useBusy(JSON.stringify([what, waitUntil, invited]));
  const ready = onContinueWithFray !== undefined && (waitUntil === undefined || (left !== undefined && left <= 0));
  const line = ready ? frayLine(0) : onContinueWithFray && left !== undefined ? frayLine(left) : undefined;
  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4 text-center shadow-card">
      <span className="self-center">{mascot ?? <RopeEnd size={64} />}</span>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl leading-tight font-semibold wrap-anywhere">{sayTitle(COPY.oneForTwo, { what })}</h2>
        <p className="leading-snug text-ink-2">{say(INVITES[hash32(what) % INVITES.length])}</p>
        {invited && <p className="text-sm leading-snug font-semibold wrap-anywhere">{say(COPY.invitationWith, { partner: partnerName })}</p>}
        {line && <p className="text-sm leading-snug font-semibold text-ink-2" data-testid="fray-line">{line}</p>}
      </div>
      <div className="flex flex-col gap-2">
        {ready && <Button block size="lg" loading={busy === 'fray'} onClick={() => { if (press('fray')) onContinueWithFray(); }}>{say(COPY.continueFray)}</Button>}
        {onInvite && !invited && <Button block variant="secondary" loading={busy === 'invite'} onClick={() => { if (press('invite')) onInvite(); }}>{say(COPY.invite)}</Button>}
        {invited && <p className="text-sm font-bold text-ink-2" role="status">{say(COPY.invited)}</p>}
        <Button block variant="ghost" onClick={() => onElsewhere()}>{say(COPY.elsewhere)}</Button>
      </div>
      {meanwhile && meanwhile.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <span className="text-sm font-bold text-ink-2">{say(COPY.meanwhile)}</span>
          <div className="flex flex-wrap justify-center gap-2">
            {meanwhile.slice(0, 3).map((m) => (
              <button key={m.id} type="button" className="rpgu-press inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-surface-2 px-4 text-sm font-bold" onClick={() => m.onPress()}>{m.icon}{m.label}</button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
