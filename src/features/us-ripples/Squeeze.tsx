// Squeeze: two paws, two phones, one beat (spec 3.9, 4.11, 4.12).
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { now, useConnection, useDoc, usePresence, type Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, Menu, PartnerGate, Screen, TimeAgo, cx, toast } from '@/core/ui';
import { sendWave, useIncomingWaves, whoColor } from '@/kits/us-common-kit';
import { endSqueeze, leavePrint, noteKey, pressPrint, recordSqueeze, takeBackPrint } from './actions';
import { COPY, fill } from './catalog';
import { BEAT_MS, COLL, LINK_MS, PREF_PAW_TAP, SETTING_HOLD_MODE, WARM_MS } from './constants';
import { dayInTz, deviceTz, safeTz } from './delivery';
import { useInboxSweep, useRaft, useRows, useVisible } from './hooks';
import { Paw } from './Paw';
import { PawPad } from './PawPad';
import { squeezeRef } from './refs';
import type { HoldMode } from './SettingsSheet';
import { anchorZone, holdClock, holdSecs, myOpenPrints, pipsFilled, printsForMe, shouldPawTap, type SqueezeView } from './squeeze';
import { Performer, Water } from './Stage';
import type { PawPrint, SqueezeRecord, Totals } from './types';
import { useHold } from './useHold';

export function Squeeze({ printId }: { printId?: string }): ReactElement {
  const { partner } = useRaft();
  if (!partner) return <Screen title="Squeeze"><PartnerGate>{null}</PartnerGate></Screen>;
  return <Pads key={printId ?? 'live'} partner={partner} printId={printId} />;
}

interface Finished { sid: string; linkAt: number; onPrint: boolean; result: Promise<{ won: boolean; first: boolean }> }

function Pads({ partner, printId }: { partner: Member; printId?: string }): ReactElement {
  const raft = useRaft();
  const { me, profile } = raft;
  const name = partner.name;
  const reduced = useReducedMotion();
  const visible = useVisible();
  const presence = usePresence();
  const { online } = useConnection();
  const [mode] = useMySetting<HoldMode>(SETTING_HOLD_MODE, 'press');
  const tapMode = mode === 'tap';
  const prints = useRows<PawPrint>(COLL.prints);
  const records = useRows<SqueezeRecord>(COLL.squeezes);
  const totals = useDoc<Totals>(COLL.state, 'totals').data;
  const zone = safeTz(anchorZone([me.id, partner.id], profile.places, deviceTz()), deviceTz());
  const forMe = printsForMe(prints.rows, me.id);
  const mine = myOpenPrints(prints.rows, me.id);

  const [selected, setSelected] = useState<string | null>(printId ?? null);
  const [offer, setOffer] = useState(false);
  const [summary, setSummary] = useState<{ secs: number; onPrint: boolean } | null>(null);
  const [tapped, setTapped] = useState(false);
  const running = useRef<Finished | null>(null);
  // A print stays selected while its own hold runs on, even though it now counts as pressed.
  const [pressing, setPressing] = useState<string | null>(null);
  const washed = printId != null && !prints.loading && selected === printId && pressing !== printId && !forMe.some((p) => p.id === printId);
  const activePrint = selected && (pressing === selected || forMe.some((p) => p.id === selected)) ? selected : null;

  const done = useMemo(() => new Set(records.rows.map((r) => r.id)), [records.rows]);
  const hold = useHold(activePrint, done);
  const { view, onPrint, release } = hold;
  const linked = view.phase === 'linked' || view.phase === 'complete';

  const { waves, markSeen } = useIncomingWaves();
  useInboxSweep([noteKey.print(partner.id), noteKey.pressed('*'), 'us-wave:*']);
  useEffect(() => {
    if (waves.length > 0 && waves.every((w) => w.about?.module === squeezeRef.module)) markSeen();
  }, [waves, markSeen]);

  // One double thump a second, on both phones at once.
  useEffect(() => {
    if (!linked || view.beat < 0) return;
    haptics.pattern([20, 160, 12]);
    sfx.tone(110, 0.12, { volume: 0.5 });
    sfx.tone(92, 0.1, { volume: 0.35, delay: 0.18 });
  }, [linked, view.beat, view.sid]);

  // Three beats held: the squeeze is complete.
  useEffect(() => {
    if (view.phase !== 'complete' || !view.sid || view.linkAt == null || running.current?.sid === view.sid) return;
    const { sid, linkAt } = view;
    let result: Finished['result'];
    if (onPrint) {
      const id = sid.slice(3);
      setPressing(id);
      result = Promise.resolve({ won: false, first: pressPrint(raft, id, dayInTz(now(), zone)) });
    } else result = recordSqueeze(sid, linkAt, dayInTz(linkAt, zone));
    running.current = { sid, linkAt, onPrint, result };
    haptics.success();
    sfx.play('success');
    celebrate('hearts');
    void result.then((r) => {
      if (r.first) sfx.play('pearl', { delay: 0.35 });
    });
  }, [view, onPrint, raft, zone]);

  // Either paw lifted: time it, and let go here too, so the next hold starts fresh.
  const finish = (): number | null => {
    const run = running.current;
    if (!run) return null;
    running.current = null;
    const secs = holdSecs(run.linkAt, now());
    if (!run.onPrint) void run.result.then((r) => endSqueeze(run.sid, secs, r.won));
    return secs;
  };
  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = finish;
  });
  useEffect(() => {
    const run = running.current;
    if (!run || view.sid === run.sid) return;
    const secs = latestFinish.current();
    if (secs == null) return;
    release();
    setSummary({ secs, onPrint: run.onPrint });
    setPressing(null);
    if (run.onPrint) setSelected(null);
  }, [view.sid, release]);
  useEffect(() => () => {
    latestFinish.current();
  }, []);

  useEffect(() => {
    if (!visible) release();
  }, [visible, release]);

  // The one gentle tap on a partner who is in the app but somewhere else.
  useEffect(() => {
    if (view.phase !== 'alone') return;
    const at = now();
    if (!shouldPawTap({ aloneMs: view.aloneMs, partnerOnline: presence.online, partnerAt: presence.at, lastTapAt: getPref(PREF_PAW_TAP, 0), now: at })) return;
    setPref(PREF_PAW_TAP, at);
    sendWave('paw-tap', squeezeRef).then(
      (result) => setTapped(result === 'sent'),
      (error: unknown) => console.warn('us-ripples: the paw tap failed', error),
    );
  }, [view.phase, view.aloneMs, presence.online, presence.at]);

  const press = (): void => {
    setSummary(null);
    setOffer(false);
    setTapped(false);
    haptics.light();
    hold.press();
  };
  const letGo = (): void => {
    const warmed = view.phase === 'alone' && hold.mine != null && now() - hold.mine >= WARM_MS;
    hold.release();
    if (warmed) setOffer(true);
  };

  const status = statusFor(view, { name, onPrint, printMode: activePrint != null, tapMode, online, tapped, nearby: presence.online });
  const pips = pipsFilled(view);
  const ghostOn = view.phase === 'theirs' || linked;
  const ours = whoColor('both');
  const together = view.phase === 'complete';

  // What comes after a hold sits in the thumb zone, so that it is never below the fold of a short phone.
  const next = offer ? (
    <Next key="offer">
      <p className="font-display text-lg font-semibold leading-snug text-ink">{fill(COPY.leavePrintAsk, { name })}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          className="flex-1" icon="🐾"
          onClick={() => {
            setOffer(false);
            sfx.play('place');
            haptics.medium();
            toast(leavePrint(raft, dayInTz(now(), zone)) ? COPY.printWashed : fill(COPY.printLeft, { name }), { key: 'us-ripples.print' });
          }}
        >
          {COPY.leavePrint}
        </Button>
        <Button variant="ghost" onClick={() => setOffer(false)}>{COPY.notNow}</Button>
      </div>
    </Next>
  ) : summary ? (
    <Next key="summary">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-snug text-ink">{summary.onPrint ? fill(COPY.heldPrint, { name }) : fill(COPY.heldTogether, { secs: Math.max(LINK_MS / 1000, summary.secs) })}</p>
          {totals?.squeezes ? <p className="text-sm text-ink-2">{totals.squeezes === 1 ? COPY.squeezeCountOne : fill(COPY.squeezeCount, { n: totals.squeezes })}</p> : null}
        </div>
        <Button size="sm" variant="secondary" onClick={() => setSummary(null)}>Again</Button>
      </div>
    </Next>
  ) : null;

  return (
    <Screen title="Squeeze" padded={false} footer={next}>
      <Water className="h-[clamp(7.25rem,21dvh,15rem)] w-full shrink-0" glow={linked ? ours : undefined}>
        <div className="absolute inset-0 flex items-end justify-center gap-8 pb-3">
          <motion.div animate={{ x: together && !reduced ? 20 : 0, rotate: together && !reduced ? 6 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
            <Performer member={me} side="left" size={108} playing={null} mood={linked ? 'love' : hold.mine ? 'happy' : 'calm'} />
          </motion.div>
          <motion.div animate={{ x: together && !reduced ? -20 : 0, rotate: together && !reduced ? -6 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
            <Performer member={partner} side="right" size={108} playing={null} mood={linked ? 'love' : ghostOn ? 'happy' : 'calm'} faded={onPrint} />
          </motion.div>
        </div>
        <AnimatePresence>
          {together ? <motion.span key="heart" aria-hidden="true" className="absolute left-1/2 top-3 -translate-x-1/2 text-4xl" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.4 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>💞</motion.span> : null}
        </AnimatePresence>
      </Water>

      <div className="flex flex-1 flex-col items-center gap-3 px-4 pb-7 pt-4">
        <div className="relative flex h-[17.5rem] w-full max-w-80 items-end justify-center">
          <div role="img" className="absolute left-0 top-3 flex items-center gap-2" aria-label={`${pips} of 3 beats`}>
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="size-4 rounded-pill border-2" style={{ borderColor: ours, background: i < pips ? ours : 'transparent' }} animate={i < pips && !reduced ? { scale: [1, 1.5, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} />
            ))}
            {together ? <span className="nums ml-1 font-bold text-ink">{holdClock(view.beat * BEAT_MS / 1000)}</span> : null}
          </div>
          <div className="absolute -right-1 -top-1 z-10 flex flex-col items-center" aria-hidden="true">
            <motion.span
              key={linked ? view.beat : ghostOn ? 'out' : 'rest'}
              className={cx('grid size-24 place-items-center rounded-pill border-[3px]', !ghostOn && 'border-dashed opacity-70')}
              style={{ borderColor: partner.color, background: ghostOn ? `color-mix(in oklab, ${partner.color} 26%, var(--oh-surface))` : 'var(--oh-surface)' }}
              animate={ghostOn && !reduced ? { scale: [1, 1.1, 1] } : { scale: 1 }}
              transition={view.phase === 'theirs' ? { duration: 1.2, repeat: Infinity } : { duration: 0.4 }}
            >
              <Paw color={partner.color} size={60} outline={!ghostOn} warm={ghostOn} />
            </motion.span>
            {activePrint && (onPrint || hold.mine == null) ? <span className="mt-0.5 max-w-28 truncate rounded-pill bg-surface px-2 text-xs font-bold text-ink-2">{fill(COPY.printEarlier, { name })}</span> : null}
          </div>
          <PawPad color={me.color} holding={hold.mine != null} view={view} tapMode={tapMode} describedBy="us-ripples-status" onPress={press} onRelease={letGo} />
        </div>
        <p id="us-ripples-status" role="status" aria-live="polite" className="min-h-12 max-w-80 text-center font-bold leading-snug text-ink">{status}</p>

        {washed ? <p className="text-center text-sm text-ink-2">That paw print has washed out. A live squeeze still works.</p> : null}

        {forMe.length > 0 ? (
          <section className="w-full" aria-label="Prints for you">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Prints for you</h2>
            <div className="flex gap-3">
              {forMe.map((p, i) => (
                <button
                  key={p.id} type="button" aria-pressed={activePrint === p.id} aria-label={`Paw print from ${name}, ${i + 1}`}
                  onClick={() => { setSelected(activePrint === p.id ? null : p.id); setSummary(null); haptics.tap(); }}
                  className={cx('grid size-16 place-items-center rounded-card border-2 active:scale-95', activePrint === p.id ? 'border-tone bg-tone-soft' : 'border-transparent bg-surface shadow-card')}
                >
                  <Paw color={partner.color} size={42} warm />
                </button>
              ))}
            </div>
          </section>
        ) : null}
        {mine.length > 0 ? (
          <section className="w-full" aria-label="Your prints">
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Your prints</h2>
            <ul className="flex flex-col gap-1">
              {mine.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <Paw color={me.color} size={30} className="opacity-50" />
                  <span className="flex-1 text-sm text-ink-2">In the sand, <TimeAgo ts={p.data.leftAt} /></span>
                  <Menu label="Paw print" items={[{ label: COPY.takeBack, onSelect: () => takeBackPrint(me, p.id) }]} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {linked ? (
        <motion.span
          key={`${view.sid}:${view.beat}`} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20"
          style={{ boxShadow: `inset 0 0 5rem ${ours}` }} initial={{ opacity: 0.75 }} animate={{ opacity: 0.12 }} transition={{ duration: 0.8 }}
        />
      ) : null}
    </Screen>
  );
}

function Next({ children }: { children: ReactNode }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <motion.div initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
      <Card tone="together" padded="sm">{children}</Card>
    </motion.div>
  );
}

function statusFor(view: SqueezeView, s: { name: string; onPrint: boolean; printMode: boolean; tapMode: boolean; online: boolean; tapped: boolean; nearby: boolean }): string {
  const vars = { name: s.name };
  switch (view.phase) {
    case 'complete':
      return COPY.sqComplete;
    case 'linked':
      return s.onPrint ? COPY.sqPrintLinked : COPY.sqLinked;
    case 'theirs':
      return fill(s.printMode && s.onPrint ? COPY.sqPrintMode : COPY.sqTheirs, vars);
    case 'alone':
      if (view.warmed) return COPY.sqWarm;
      if (s.tapped) return fill(COPY.sqAloneOnline, vars);
      return s.nearby ? fill(COPY.sqAloneNear, vars) : COPY.sqAloneAway;
    default:
      if (!s.online) return COPY.sqOffline;
      return s.tapMode ? COPY.sqIdleTap : fill(COPY.sqIdle, vars);
  }
}
