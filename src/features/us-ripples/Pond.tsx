// The Pond: send, receive, answer, all within one thumb's reach (spec 3.1).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock3, Settings2, Trophy } from 'lucide-react';
import { haptics, pulse, sfx, shake, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getPref, usePref } from '@/core/prefs';
import { now, useChannel, useConnection, usePresence } from '@/core/sdk';
import { useSpaceSetting } from '@/core/services';
import { Button, IconButton, PartnerGate, Screen, Sheet, Skeleton, toast } from '@/core/ui';
import { SkyGlyph, SyncWave, useSky } from '@/kits/us-common-kit';
import { canSend, noteKey, pruneOnce, sendRipple, takeBack, waveAtBundle, type SendWhat } from './actions';
import { answerScene, cheerScene, pokeScene, sendScene, soloScene, type Scene } from './anims';
import { ANSWERS, COPY, RIPPLES, fill } from './catalog';
import { COLL, LIVE_CHANNEL, POKE_MIN_GAP_MS, PREF_ARRIVAL_SOUND, PREF_VISITED, TAKE_BACK_TOAST_MS, hoursSettingKey } from './constants';
import { CustomSheet } from './CustomSheet';
import { ForYou, type Note } from './ForYou';
import { useArrivals, useInboxSweep, useRaft, useRouteSheet, useRows, useWater, useWaterClock } from './hooks';
import { LookSheet } from './LookSheet';
import { Palette } from './Palette';
import { PartnerSky } from './PartnerSky';
import { PondStrip } from './PondStrip';
import { askForWords, statusLine } from './RippleCard';
import { canTakeBack, forYouRows, phaseOf, sentOnWater, visibleTo, type Arrival } from './ripples';
import { SettingsSheet } from './SettingsSheet';
import { asksForQuiet, awayActive } from './sky';
import { SkySheet } from './SkySheet';
import { inTheWater } from './squeeze';
import { useStage } from './Stage';
import type { CustomRipple, Hours, LiveMsg, Ripple, Row } from './types';

export type PondSheet = { name: 'look' } | { name: 'sky' } | { name: 'settings' } | { name: 'custom'; slot: 1 | 2 } | null;

const byId = <T,>(rows: Row<T>[]): Map<string, Row<T>> => new Map(rows.map((r) => [r.id, r]));

export function Pond({ sheet }: { sheet: PondSheet }): ReactElement {
  const raft = useRaft();
  const { me, partner, profile } = raft;
  const nav = useNav();
  const presence = usePresence();
  const { online } = useConnection();
  const water = useWater(me.id);
  const at = useWaterClock(water.ripples);
  const customRows = useRows<CustomRipple>(COLL.custom);
  const mySky = useSky(me.id);
  const partnerSky = useSky(partner?.id ?? '');
  // Live, so a good morning is always planned with the hours they chose.
  const [partnerHours] = useSpaceSetting<Hours | null>(hoursSettingKey(partner?.id ?? me.id), null);
  const stage = useStage();
  const { perform } = stage;
  const [said, setSaid] = useState('');
  const [skyOpen, setSkyOpen] = useState(false);
  const [gate, setGate] = useState(false);
  const [visited, setVisited] = usePref(PREF_VISITED, false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [bundle, setBundle] = useState<{ rows: Row<Ripple>[]; waved: boolean } | null>(null);
  const [sent, setSent] = useState<{ id: string; line: string } | null>(null);
  const cheered = useRef(new Set<string>());
  const partnerHere = partner != null && presence.online;

  const ripples = useMemo(() => byId(water.ripples), [water.ripples]);
  const wins = useMemo(() => byId(water.wins), [water.wins]);
  const prints = useMemo(() => byId(water.prints), [water.prints]);
  const custom = useMemo(() => {
    const slots = byId(customRows.rows);
    return { 1: slots.get('slot-1')?.data ?? null, 2: slots.get('slot-2')?.data ?? null };
  }, [customRows.rows]);

  // ── arrivals ───────────────────────────────────────────────────────────────────────────────────────────
  const note = (n: Note): void => setNotes((prev) => [n, ...prev.filter((p) => p.id !== n.id)].slice(0, 3));
  const land = (a: Arrival): void => {
    if (!partner) return;
    const name = partner.name;
    const volume = getPref(PREF_ARRIVAL_SOUND, true) ? 0.7 : 0;
    const announce = (text: string): void => setSaid(text);
    switch (a.type) {
      case 'ripple': {
        const r = ripples.get(a.id);
        if (!r) return;
        announce(`${name} sent: ${r.data.label.toLowerCase()}`);
        return perform(soloScene(r.data.anim, 'right'), volume);
      }
      case 'bundle': {
        const rows = a.ids.map((id) => ripples.get(id)).filter((r): r is Row<Ripple> => r != null);
        setBundle({ rows, waved: false });
        announce(fill(COPY.bundleTitle, { name }));
        return perform(soloScene('wave', 'right'), volume);
      }
      case 'answer': {
        const r = ripples.get(a.id)?.data;
        const answer = r?.answer;
        if (!answer) return;
        const text = fill(ANSWERS[answer.kind].sender, { name });
        note({ id: a.id, text, ...(visibleTo(r, me.id, now()) ? { link: `/ripple/${encodeURIComponent(a.id)}` } : {}) });
        announce(text);
        return perform(answerScene(answer.kind, 'right'), volume);
      }
      case 'win':
        announce(fill(COPY.winForYou, { name }));
        return perform(soloScene('puff', 'right'), volume);
      case 'win-reply': {
        const reply = wins.get(a.id)?.data.reply;
        announce(fill(COPY.winReplyForYou, { name }));
        if (reply && !cheered.current.has(a.id)) perform(cheerScene(reply.cheer), volume);
        return;
      }
      case 'win-more':
        announce(fill(COPY.winMoreForYou, { name }));
        return perform(soloScene('bounce', 'right'), volume);
      case 'press': {
        const text = fill(COPY.printPressed, { name });
        note({ id: prints.get(a.id)?.id ?? a.id, text });
        announce(text);
        return perform(answerScene('squeeze', 'right'), volume);
      }
    }
  };
  const landed = useArrivals(water, at, land);

  useInboxSweep(
    partner ? [noteKey.ripple(partner.id), noteKey.answer(partner.id), noteKey.sky(partner.id), noteKey.pressed('*')] : [],
    water.loading ? null : water.ripples,
  );
  useEffect(() => {
    if (!water.loading) pruneOnce();
  }, [water.loading]);

  // ── live play ──────────────────────────────────────────────────────────────────────────────────────────
  const lastPoke = useRef(0);
  const send = useChannel<LiveMsg>(LIVE_CHANNEL, (msg) => {
    if (msg?.t === 'poke') perform(pokeScene('left'));
    if (msg?.t === 'cheer') {
      cheered.current.add(msg.winId);
      perform(cheerScene(msg.cheer));
    }
  });
  const poke = (): void => {
    const t = performance.now();
    if (t - lastPoke.current < POKE_MIN_GAP_MS) return;
    lastPoke.current = t;
    perform(pokeScene('right'));
    if (inTheWater(presence)) send({ t: 'poke' });
  };

  // ── sending ────────────────────────────────────────────────────────────────────────────────────────────
  const sentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (sentTimer.current) clearTimeout(sentTimer.current);
  }, []);
  const offer = useCallback((id: string, line: string) => {
    if (sentTimer.current) clearTimeout(sentTimer.current);
    setSent({ id, line });
    sentTimer.current = setTimeout(() => setSent(null), TAKE_BACK_TOAST_MS);
  }, []);

  /** Says that this tile is resting. */
  const rest = (el?: HTMLElement): void => {
    haptics.tap();
    pulse(el);
    toast(COPY.cooldown, { key: 'us-ripples.pace' });
  };
  const release = (what: SendWhat, el?: HTMLElement): boolean => {
    const result = sendRipple(raft, what, { partnerSky, partnerTz: partner ? profile.places[partner.id]?.tz : undefined, partnerHours });
    if (!result.ok) {
      if (result.reason === 'no-partner') {
        setGate(true);
        return false;
      }
      if ('kind' in result) {
        haptics.tap();
        shake(el, { intensity: 3 });
        toast(result.kind === 'morning' ? COPY.morningDup : COPY.nightDup, { key: 'us-ripples.pace' });
      } else rest(el);
      return false;
    }
    const { ripple, id } = result;
    if (!visited) setVisited(true);
    perform(sendScene(ripple.anim, partnerHere));
    const name = partner?.name ?? '';
    let line: string;
    if (ripple.deliverAt != null) line = fill(ripple.kind === 'night' ? COPY.nightScheduled : COPY.morningScheduled, { name });
    else if (what.kind === 'custom' || what.kind === 'care') line = fill(COPY.customSent, { label: ripple.label });
    else line = RIPPLES[what.kind].sent;
    offer(id, line);
    setSaid(line);
    return true;
  };

  const sentRow = sent ? ripples.get(sent.id) : undefined;
  const onWater = partner ? sentOnWater(water.ripples, me.id, at) : [];
  const rows = partner && !water.loading ? forYouRows(water, at).filter((r) => r.key === null || water.seen[r.key] != null || landed.has(r.key)) : [];
  const quiet = partner && asksForQuiet(partnerSky, at);
  const hint = quiet && partner
    ? fill(partnerSky?.help === 'space' || !awayActive(partnerSky, at) ? COPY.quietHint : COPY.openWaterHint, { name: partner.name })
    : !visited && partner ? COPY.firstVisit : null;

  return (
    <Screen
      title="Ripples"
      padded={false}
      actions={(
        <>
          <IconButton label="Trophy shelf" icon={Trophy} onClick={() => nav.go('/wins')} />
          <IconButton label="Settings" icon={Settings2} onClick={() => nav.go('/settings')} />
        </>
      )}
      footer={(
        <div className="flex flex-col gap-2">
          <SendBar
            sent={sent && sentRow && canTakeBack(sentRow.data, me.id, at) ? sent : null}
            onTakeBack={() => {
              if (!sentRow || !takeBack(sentRow, me)) return;
              setSent(null);
              sfx.play('slide', { volume: 0.5 });
              toast(COPY.tookBack, { key: 'us-ripples.pace' });
            }}
            onWords={() => {
              if (!sentRow) return;
              setSent(null);
              void askForWords(me.id, sentRow.id, sentRow.data.note);
            }}
          />
          <div className="@container">
            <div className="grid gap-2 @min-[17rem]:grid-cols-[1fr_1.25fr]">
              <Button icon="🐾" onClick={() => nav.go('/squeeze')}>Squeeze</Button>
              <Button variant="accent" icon="🏆" onClick={() => nav.go('/win/new')}>Share a win</Button>
            </div>
          </div>
        </div>
      )}
    >
      {water.loading ? <Skeleton className="h-[9.25rem] w-full" /> : (
        <PondStrip
          me={me} partner={partner} partnerHere={partnerHere} mySky={mySky} partnerSky={partnerSky} playing={stage.playing}
          onMySky={() => nav.go('/sky')} onPartnerSky={() => setSkyOpen((v) => !v)} onPoke={poke}
        />
      )}
      <div className="flex flex-col gap-5 px-4 pb-7 pt-4">
        {!partner ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-40 flex-1 text-ink-2">{COPY.unpairedStrip}</p>
            <Button size="sm" variant="secondary" onClick={() => setGate(true)}>Invite</Button>
          </div>
        ) : null}
        {partner && partnerSky ? (
          <PartnerSky
            partner={partner} sky={partnerSky} open={skyOpen} onToggle={() => setSkyOpen((v) => !v)}
            onCare={(help) => release({ kind: 'care', help })} onSqueeze={() => nav.go('/squeeze')}
          />
        ) : null}
        {partner ? (
          <ForYou
            partner={partner} rows={rows} ripples={ripples} wins={wins} notes={notes} bundle={bundle} landed={landed}
            onScene={(scene: Scene) => perform(scene)}
            onDropNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            onWaveBundle={() => {
              if (!bundle?.rows[0]) return;
              waveAtBundle(raft, bundle.rows);
              setBundle({ ...bundle, waved: true });
              perform(answerScene('wave', 'left'));
            }}
          />
        ) : null}
        <div className="flex flex-col gap-2">
          <Palette
            custom={custom}
            onSend={(kind, el) => release({ kind }, el)}
            onCustom={(slot, el) => {
              const c = custom[slot];
              if (c) release({ kind: 'custom', slot, custom: c }, el);
            }}
            onDesign={(slot) => nav.go(`/custom/${slot}`)}
            onSky={() => nav.go('/sky')}
            onLook={() => (partner ? nav.go('/look') : setGate(true))}
            skyGlyph={mySky ? <SkyGlyph kind={mySky.kind} size={30} /> : '🌤️'}
          />
          {hint ? <p className="px-1 text-center text-sm text-ink-2">{hint}</p> : null}
        </div>
        {onWater.length > 0 && partner ? <OnTheWater rows={onWater} partnerName={partner.name} at={at} onOpen={(id) => nav.go(`/ripple/${encodeURIComponent(id)}`)} /> : null}
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
      <Sheet open={gate} onClose={() => setGate(false)} label="Invite your partner"><PartnerGate>{null}</PartnerGate></Sheet>
      {sheet?.name === 'look' && !partner ? <LookGate /> : null}
      {sheet?.name === 'look' && partner ? <LookSheet ready={() => canSend(me, { kind: 'look' }) || (rest(), false)} onSend={(photo, words) => release({ kind: 'look', photo, note: words })} online={online} /> : null}
      {sheet?.name === 'sky' ? <SkySheet current={mySky} /> : null}
      {sheet?.name === 'settings' ? <SettingsSheet custom={custom} /> : null}
      {sheet?.name === 'custom' ? <CustomSheet key={sheet.slot} slot={sheet.slot} current={custom[sheet.slot]} loading={customRows.loading} /> : null}
    </Screen>
  );
}

/** A photo has nobody to go to yet, so the route opens the invitation instead of the picker. */
function LookGate(): ReactElement {
  const { open, close } = useRouteSheet();
  return <Sheet open={open} onClose={close} label="Invite your partner"><PartnerGate>{null}</PartnerGate></Sheet>;
}

function SendBar({ sent, onTakeBack, onWords }: { sent: { id: string; line: string } | null; onTakeBack: () => void; onWords: () => void }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {sent ? (
        <motion.div
          key={sent.id}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-card bg-surface px-3 pb-1 pt-2.5 shadow-pop"
        >
          <p className="font-bold leading-snug text-ink">{sent.line}</p>
          <div className="-mx-2 flex flex-wrap">
            <Button size="sm" variant="ghost" onClick={onTakeBack}>{COPY.takeBack}</Button>
            <Button size="sm" variant="ghost" onClick={onWords}>{COPY.addWords}</Button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function OnTheWater({ rows, partnerName, at, onOpen }: { rows: Row<Ripple>[]; partnerName: string; at: number; onOpen: (id: string) => void }): ReactElement {
  return (
    <section aria-label={COPY.outOnTheWater} className="flex flex-col gap-1">
      <h2 className="font-display text-xl font-semibold text-ink">{COPY.outOnTheWater}</h2>
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
        {rows.map((r) => (
          <li key={r.id} className="shrink-0">
            <button type="button" aria-label={`${r.data.label}. ${statusLine(r.data, partnerName, at)}`} onClick={() => onOpen(r.id)} className="relative grid size-12 place-items-center rounded-pill bg-cove-soft text-2xl shadow-card active:scale-95">
              <span aria-hidden="true">{r.data.emoji}</span>
              {r.data.answer ? (
                <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-pill bg-surface text-sm shadow-card">{ANSWERS[r.data.answer.kind].emoji}</span>
              ) : phaseOf(r.data, at) === 'pending' ? (
                <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-pill bg-surface text-ink-2 shadow-card"><Clock3 className="size-4" /></span>
              ) : null}
              <span className="absolute -left-1 -top-1"><SyncWave pending={r.pending === true} /></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
