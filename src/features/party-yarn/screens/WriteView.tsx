// My turn (spec 3.3): what I may see, a twist now and then, two dice and one line.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useConnection, useMe } from '@/core/sdk';
import { Button, TextArea, cx, toast } from '@/core/ui';
import { PromptCard, SessionShell } from '@/kits/party-stage-kit';
import { hash32 } from '@/kits/party-deck-kit';
import { DieButton } from '../components/DieFace';
import { Sliver } from '../components/Sliver';
import { YarnMenu } from '../components/YarnMenu';
import { YarnRope } from '../components/YarnRope';
import { COLL, LINE_MAX, LINE_MIN, LINE_WARN, TITLE } from '../config';
import { LAST_LINE_NUDGES } from '../content/lines';
import { isSending, sendLine } from '../data';
import type { SendOutcome } from '../data';
import { usePartnerWho, useWho } from '../hooks/people';
import { useDice, useTwistText } from '../hooks/useDice';
import { useDraft } from '../hooks/useDraft';
import { useLoaded } from '../hooks/useLoaded';
import type { Flow } from '../hooks/useYarnFlow';
import type { useLiveLink } from '../hooks/useLiveLink';
import { claims, diceForTurn, toggleDie } from '../logic/dice';
import { passUsed } from '../logic/rules';
import { cleanLine, countChars, fits, sliver } from '../logic/text';
import type { Claim } from '../logic/types';
import { seatOf } from '../store';

export interface StageProps { flow: Flow; live: ReturnType<typeof useLiveLink>; onExit: () => void }

const OFFLINE = "No signal. Your line is tucked away and will be here when you're back.";

export function WriteView({ flow, live, onExit, onSending, arrived }: StageProps & { /** my line, from the moment it leaves; null = it was not mine after all */ onSending: (text: string | null) => void; /** the pen came back while I was watching */ arrived: boolean }) {
  const me = useMe();
  const partner = usePartnerWho();
  const who = useWho();
  const { online } = useConnection();
  const reduced = useReducedMotion();
  const { yarn, lines, pages, view } = flow;
  // The turn this view was opened for; the state may move on a moment before the view goes away.
  const [t] = useState(yarn.state.n + 1);
  const last = t === yarn.state.length;
  const draft = useDraft(yarn.id, t);
  const [busy, setBusy] = useState(() => isSending(yarn.id, t));
  const sending = view === 'sending';

  const pair = useMemo(() => diceForTurn(yarn.config.dice, t), [yarn.config.dice, t]);
  const dice = useDice(pair);
  const isTwist = t === yarn.config.twist.turn;
  const twist = useTwistText(yarn.config.twist);
  const linesHere = useLoaded(COLL.lines);
  const waiting = t > 1 && !lines.has(t - 1) && !linesHere;
  const seen = useMemo(() => sliver(pages.filter((p) => p.turn < t), yarn.config.vis), [pages, t, yarn.config.vis]);
  const spent = passUsed(yarn.state, seatOf(yarn, me.id));

  const sent = lines.get(t);
  const text = sending ? sent?.text ?? '' : draft.text;
  const claim = sending ? sent?.claim : draft.claim;
  const clean = cleanLine(text);
  const used = countChars(clean);
  const locked = sending || busy;

  const running = useRef(false);
  const run = useCallback(async (line: { text: string; claim: Claim } | undefined, shown: string, quiet: boolean): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onSending(shown);
    let outcome: SendOutcome = 'offline';
    try {
      outcome = await sendLine(yarn, me.id, line);
    } catch (err) {
      console.warn('[party-yarn] the line did not go out', err);
    } finally {
      running.current = false;
      setBusy(false);
    }
    if (outcome === 'offline' && !quiet) toast(OFFLINE, { key: 'yarn-send' });
    if (outcome === 'taken') { onSending(null); toast('This turn was already written.', { key: 'yarn-send' }); }
    if (outcome === 'refused') toast("That didn't go through. Try again.", { key: 'yarn-send', tone: 'warn' });
  }, [yarn, me.id, onSending]);

  const send = (): void => {
    if (!claim || !fits(clean, LINE_MIN, LINE_MAX)) return;
    haptics.tap();
    if (!online) { toast(OFFLINE, { key: 'yarn-send' }); return; }
    draft.release();
    void run({ text: clean, claim }, clean, false);
  };

  // A send that was cut short goes on by itself, once per visit and once per reconnection (spec 4.4).
  const resume = useRef(() => {});
  resume.current = () => void run(undefined, clean, true);
  useEffect(() => { if (sending && online) resume.current(); }, [sending, online]);

  useEffect(() => { if (isTwist) sfx.play('whoosh', { delay: 0.25, volume: 0.6 }); }, [isTwist]);
  const banner = isTwist ? 'Twist turn' : last ? LAST_LINE_NUDGES[hash32(yarn.id) % LAST_LINE_NUDGES.length]! : t === yarn.state.length - 1 ? 'One more after this' : null;
  const ready = claim !== undefined && fits(clean, LINE_MIN, LINE_MAX) && !draft.loading;
  const missing = used < LINE_MIN ? null : claim === undefined ? 'Tap a die, or neither.' : used > LINE_MAX ? `${used - LINE_MAX} over. Trim a little.` : null;

  return (
    <SessionShell title={TITLE} step={t - 1} steps={yarn.state.length} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit}
      menu={<YarnMenu flow={flow} />}
      footer={(
        <div className="flex flex-col gap-1.5">
          {sending && !busy ? <p role="status" className="text-center text-sm font-semibold text-ink-2">{online ? 'Your line is safe. It has not gone out yet.' : "Your line is tucked away. It goes out by itself when you're back."}</p>
            : missing ? <p role="status" className="text-center text-sm font-semibold text-ink-2">{missing}</p> : null}
          {sending && !busy && online ? <Button block size="lg" onClick={() => void run(undefined, clean, false)}>Send it now</Button>
            : <Button block size="lg" loading={busy} disabled={sending ? !busy : !ready} onClick={send}>{last ? 'Tie it off' : 'Fold it over'}</Button>}
        </div>
      )}>
      <div className="flex flex-col gap-4">
        <YarnRope yarn={yarn} />
        {banner ? (
          <p className="self-center rounded-pill bg-accent-soft px-4 py-1.5 text-center font-display text-base font-semibold text-accent">{banner}</p>
        ) : null}
        <motion.div initial={reduced || !arrived ? false : { y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: [0.2, 0.9, 0.3, 1] }}>
          <Sliver view={seen} vis={yarn.config.vis} turn={t} waiting={waiting} who={who} />
        </motion.div>
        {isTwist ? (
          <motion.div initial={reduced ? false : { x: '60%', rotate: 4, opacity: 0 }} animate={{ x: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.4, delay: 0.25, ease: [0.2, 0.9, 0.3, 1] }}>
            <PromptCard size="md" eyebrow="Twist" text={twist} note="Work it in however you like." />
          </motion.div>
        ) : null}
        <div role="group" aria-label="Story dice" className="flex flex-wrap items-start justify-center gap-2">
          {([0, 1] as const).map((i) => (
            <DieButton key={i} die={dice.find(pair[i])} index={i} on={claims(claim, i)} disabled={locked} spin={(hash32(`${yarn.config.seed}.${t}.${i}`) % 140) - 200}
              onToggle={() => draft.setClaim(toggleDie(claim, i))} />
          ))}
          <button type="button" aria-pressed={claim === 'n'} disabled={locked || spent} aria-label={spent ? 'Free pass used' : 'Neither this time, one per yarn'}
            onClick={() => { haptics.tap(); draft.setClaim(claim === 'n' ? undefined : 'n'); }}
            className={cx('mt-4 min-h-11 max-w-28 flex-1 rounded-control px-3 py-2 text-sm font-bold leading-tight transition-colors',
              claim === 'n' ? 'bg-primary-soft text-primary' : spent ? 'text-ink-3' : 'text-ink-2 underline decoration-line-strong decoration-dotted underline-offset-4')}>
            {spent ? 'Free pass used' : 'Neither this time'}
          </button>
        </div>
        <TextArea label="Your line" value={text} disabled={locked} placeholder="One or two sentences." minRows={3} maxRows={8}
          onChange={(v) => { draft.setText(v); live.typed(); }}
          hint={<span className={cx('nums', used >= LINE_WARN && 'font-bold text-warn')}>{`${used} / ${LINE_MAX}`}</span>} />
      </div>
    </SessionShell>
  );
}

