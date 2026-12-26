// Jar day (spec 3.4): stand at the rim, tip, and turn the pieces over one at a time, alone or side by side.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { db, now, setPresence, useChannel, useConnection, type Json, type Member, type OtterLook } from '@/core/sdk';
import { day } from '@/core/services';
import { Badge, Button, Card, DEFAULT_OTTER_LOOK, OtterAvatar, Row, Screen, Skeleton, Stack, type OtterMood } from '@/core/ui';
import { CARE_CURRENTS, hasMoment, moment, openThanks, RefChip, WaveButton, type LocalDay, type MemberId, type ThanksView } from '@/kits/us-common-kit';
import { memberOf, OPENINGS, useJar, useSteady } from './context';
import { CLOSING, COPY } from './content/copy';
import { Glass, GlassArt } from './Glass';
import { toneOf } from './glass';
import { GLASS_EDGE, JarVessel } from './JarVessel';
import { background, FaceDown, FaceUp, spokenText, Turnable } from './PieceCard';
import { inJar, mineOf } from './pieces';
import { chimeFor, faceDownCount, nextFor, phaseOf, sinceOf, spillOf, togetherNow, turnedCount, type Handful, type Spill } from './pour';
import { jarRef, pourRef } from './refs';

type PourMsg = { t: 'tip'; day: LocalDay } | { t: 'aww' };

const TIP_MS = 950;
const FOLLOW_MS = 600;
const GATHER_MS = 120;
const AWW_MS = 800;
const PLEASED_MS = 1800;
const HOP: Keyframe[] = [{ transform: 'none' }, { transform: 'translateY(-14px) rotate(-4deg)', offset: 0.35 }, { transform: 'scale(1.05, 0.94)', offset: 0.7 }, { transform: 'none' }];
/** A look down at the piece that is turning. */
const LEAN: Keyframe[] = [{ transform: 'none' }, { transform: 'translateY(5px) rotate(9deg)', offset: 0.3 }, { transform: 'translateY(5px) rotate(9deg)', offset: 0.65 }, { transform: 'none' }];

export function Pour({ pourDay }: { pourDay: LocalDay }): ReactElement {
  const jar = useJar();
  const { me, partner, all, today, openings, ready, partnerPour } = jar;
  const nav = useNav();
  const reduced = useReducedMotion();
  const online = useSteady(useConnection().online, 1500);
  const [mountedAt] = useState(now);
  const opening = openings.get(pourDay);
  const partnerHere = partner !== null && partnerPour === pourDay;

  useEffect(() => {
    setPresence({ usJarPour: pourDay });
    return () => setPresence({ usJarPour: null });
  }, [pourDay]);

  const startOfToday = day.startOf(today);
  const since = sinceOf(opening, mountedAt, startOfToday);
  const spill = useMemo(
    () => spillOf(all, partnerHere && partner ? [me.id, partner.id] : [me.id], today, since),
    [all, me.id, partner, partnerHere, today, since],
  );
  const phase = phaseOf(opening, me.id, startOfToday, faceDownCount(spill));

  // ── The two otters, and the small joys they send ──
  const myOtter = useRef<HTMLButtonElement>(null);
  const theirOtter = useRef<HTMLSpanElement>(null);
  const lastAww = useRef(0);
  const joy = (el: HTMLElement | null): void => {
    if (!el) return;
    if (!reduced) el.animate(HOP, { duration: 520, easing: 'ease-out' });
    const r = el.getBoundingClientRect();
    const spot = { x: r.left + r.width / 2, y: r.top + r.height / 3 };
    for (let i = 0; i < 3; i++) setTimeout(() => floatText('♥', { x: spot.x + (i - 1) * 12, y: spot.y }, { size: 18 + i * 3, rise: 44 + i * 16 }), i * 110);
  };
  const [pleased, setPleased] = useState<MemberId | null>(null);
  useEffect(() => {
    if (!pleased) return;
    const timer = setTimeout(() => setPleased(null), PLEASED_MS);
    return () => clearTimeout(timer);
  }, [pleased]);
  const lean = useCallback((el: HTMLElement | null, who: MemberId): void => {
    if (!reduced) el?.animate?.(LEAN, { duration: 900, easing: 'ease-in-out' });
    setPleased(who);
  }, [reduced]);
  const [heardTip, setHeardTip] = useState(false);
  const send = useChannel<PourMsg>('us-jar.pour', (msg) => {
    if (msg.t === 'tip' && msg.day === pourDay) setHeardTip(true);
    if (msg.t === 'aww') {
      joy(theirOtter.current);
      sfx.play('pop');
    }
  });
  const aww = (): void => {
    if (now() - lastAww.current < AWW_MS) return;
    lastAww.current = now();
    joy(myOtter.current);
    haptics.tap();
    send({ t: 'aww' });
  };

  // ── Tipping: my tap, or half a second after my partner's ──
  const [tipping, setTipping] = useState(false);
  const tip = useCallback((): void => {
    const at = now();
    const patch = { day: pourDay, tips: { [me.id]: at }, ...(opening?.firstTipAt ? {} : { firstTipAt: at }) };
    background('tipping the jar', db.merge(OPENINGS, pourDay, patch as Json));
    send({ t: 'tip', day: pourDay });
    sfx.play('whoosh');
    haptics.medium();
    if (!reduced) setTipping(true);
  }, [pourDay, me.id, opening?.firstTipAt, reduced, send]);
  useEffect(() => {
    if (!tipping) return;
    const timer = setTimeout(() => setTipping(false), TIP_MS);
    return () => clearTimeout(timer);
  }, [tipping]);
  const theyTipped = partner !== null && phase === 'rim' && (heardTip || (opening?.tips?.[partner.id] ?? 0) > mountedAt);
  useEffect(() => {
    if (!theyTipped) return;
    const timer = setTimeout(tip, FOLLOW_MS);
    return () => clearTimeout(timer);
  }, [theyTipped, tip]);

  // ── Turning over ──
  const paidSolo = useRef(false);
  const touched = useRef(new Set<string>());
  const turned = turnedCount(spill);
  const chimed = useRef(turned);
  const turn = (t: ThanksView, step = 1): void => {
    // A card that is still turning can be tapped again, holding the piece as it was.
    if (t.openedAt !== undefined || touched.current.has(t.id)) return;
    touched.current.add(t.id);
    background('turning over a piece', openThanks(t.id));
    sfx.tone(chimeFor(Math.max(chimed.current, turned)), 0.6, { volume: 0.5 });
    chimed.current = Math.max(chimed.current, turned) + step;
    haptics.tap();
    lean(myOtter.current, me.id);
    if (!paidSolo.current && !partnerHere) moment('jar.opened-solo');
    paidSolo.current = true;
  };
  const [gathering, setGathering] = useState(false);
  const gather = async (chips: ThanksView[]): Promise<void> => {
    if (gathering) return;
    setGathering(true);
    for (const t of chips) {
      turn(t, 2);
      await new Promise((next) => setTimeout(next, GATHER_MS));
    }
    setGathering(false);
  };

  // ── What the other phone does, as it happens ──
  const body = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const known = useRef<Set<string> | null>(null);
  const [news, setNews] = useState('');
  useEffect(() => {
    const open = spill.all.filter((t) => t.openedAt !== undefined);
    const before = known.current;
    known.current = new Set([...(before ?? []), ...open.map((t) => t.id)]);
    if (!before || !ready) return;
    // A piece that was already open when its reader walked in is not news.
    const fresh = open.filter((t) => !before.has(t.id) && (t.openedAt ?? 0) >= mountedAt);
    if (!fresh.length) return;
    setNews(fresh.map((t) => spokenText(jar, t)).join('. '));
    const theirs = fresh.find((t) => t.to !== me.id);
    if (!theirs) return;
    sfx.tone(chimeFor(Math.max(0, open.length - 1)), 0.6, { volume: 0.25 });
    chimed.current = Math.max(chimed.current, open.length);
    lean(theirOtter.current, theirs.to);
    if (!touching.current) {
      body.current?.querySelector(`[data-card="${CSS.escape(theirs.kind === 'stamp' ? `chips-${theirs.to}` : theirs.id)}"]`)?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [spill, ready, jar, me.id, mountedAt, reduced, lean]);

  // ── The Pearl: both here, and something turned over ──
  const together = phase !== 'rim' && togetherNow(partnerHere, spill, since);
  const pearlKey = day.weekKey(pourDay);
  const before = useRef<boolean | null>(null);
  useEffect(() => {
    if (ready && before.current === null) before.current = opening?.together === true || hasMoment('jar.opened-together', pearlKey);
  }, [ready, opening, pearlKey]);
  const fired = useRef(false);
  const [pearl, setPearl] = useState(false);
  useEffect(() => {
    if (!together || fired.current) return;
    fired.current = true;
    if (!hasMoment('jar.opened-together', pearlKey)) moment('jar.opened-together', { key: pearlKey, about: jarRef });
    background('remembering we opened it together', db.merge(OPENINGS, pourDay, { together: true }));
    if (before.current) return;
    setPearl(true);
    sfx.play('pearl');
    haptics.success();
    celebrate('pearls');
  }, [together, pearlKey, pourDay]);

  const otters = (
    <div className="relative flex items-end justify-center">
      <button ref={myOtter} type="button" className="rounded-card active:scale-95" aria-label={partnerHere ? `A little joy for ${partner?.name}` : 'Your otter'} onClick={aww}>
        <OtterAvatar look={me.otter} size={64} mood={pleased === me.id ? 'excited' : moodOf(phase, together)} />
      </button>
      {partnerHere && partner ? (
        <span ref={theirOtter} className="-ml-3 usj-in" data-partner-otter>
          <OtterAvatar look={partner.otter} size={64} mood={pleased === partner.id ? 'excited' : moodOf(phase, together)} title={partner.name} />
        </span>
      ) : null}
      {pearl && !reduced ? (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -ml-2.5 size-5 rounded-pill bg-pearl shadow-card"
          initial={{ y: -160, opacity: 1 }}
          animate={{ y: [-160, 34, 8, 34, 50], opacity: [1, 1, 1, 1, 0] }}
          transition={{ duration: 1.1, times: [0, 0.4, 0.58, 0.76, 1], ease: 'easeInOut' }}
        />
      ) : null}
    </div>
  );

  const atRim = phase === 'rim' || tipping;
  return (
    <Screen
      title="Jar day"
      back
      bodyRef={body}
      bodyClassName={atRim ? 'flex flex-col' : undefined}
      headerExtra={atRim ? undefined : (
        <Row gap={3} justify="center">
          {otters}
          {together || opening?.together ? <Badge tone="pearl" icon="🫧">{COPY.together}</Badge> : null}
        </Row>
      )}
    >
      <p className="sr-only" aria-live="polite">{news}</p>
      {!ready ? <Skeleton height={300} /> : atRim ? (
        <Rim pourDay={pourDay} partnerHere={partnerHere} online={online} tipping={tipping} theyTipped={theyTipped} otters={otters} onTip={tip} />
      ) : (
        <div onPointerDown={() => { touching.current = true; }} onPointerUp={() => { touching.current = false; }} onPointerCancel={() => { touching.current = false; }}>
          <Column spill={spill} next={nextFor(spill, me.id)} gathering={gathering} onTurn={(t) => turn(t)} onGather={(chips) => void gather(chips)} />
          {phase === 'done' ? (
            <Card tone="primary" className="usj-in mt-5 text-center" data-closing>
              <Stack gap={3} align="center">
                {partnerHere ? null : <span aria-hidden="true"><OtterAvatar look={me.otter} size={72} mood="love" /></span>}
                <p className="font-display text-2xl leading-tight text-ink">{rng(pourDay).pick(CLOSING)}</p>
                {turned ? <p className="text-ink-2">{COPY.newPieces(turned)}</p> : null}
                <Button variant="primary" block onClick={() => nav.go('/mosaic')}>{COPY.seeMosaic}</Button>
                {partner ? <Button variant="ghost" onClick={() => nav.go('/new?hold=1')}>{COPY.dropOne}</Button> : null}
              </Stack>
            </Card>
          ) : null}
        </div>
      )}
    </Screen>
  );
}

const moodOf = (phase: string, together: boolean): OtterMood => (together ? 'love' : phase === 'rim' ? 'calm' : 'happy');

function Rim({ pourDay, partnerHere, online, tipping, theyTipped, otters, onTip }: { pourDay: LocalDay; partnerHere: boolean; online: boolean; tipping: boolean; theyTipped: boolean; otters: ReactNode; onTip(): void }): ReactElement {
  const { me, partner, all, today } = useJar();
  const nav = useNav();
  const pieces = useMemo(() => inJar(all), [all]);
  const mine = mineOf(all, me.id, today);
  const some = mine.due.length + mine.fresh.length + mine.chips.length > 0;
  const later = !some && mine.held.some((t) => (t.openDay ?? '') <= pourDay);
  const name = partner?.name ?? '';
  const busy = tipping || theyTipped;

  const line = theyTipped ? COPY.tippedBy(name)
    : partnerHere ? (later ? COPY.rimLater(name) : COPY.rimBoth)
    : some ? COPY.rimMine : COPY.rimLight;
  return (
    <div className="flex flex-1 flex-col items-center gap-4 pt-2 text-center">
      <div className="my-auto flex flex-col items-center gap-4">
        <JarVessel pieces={pieces} height={264} open rocking={!busy && some} tipping={tipping} />
        {otters}
        <p className="font-display text-xl leading-snug text-ink" role="status">{line}</p>
      </div>
      <div className="flex w-full flex-col items-center gap-2">
        {partnerHere ? (
          <Button variant="primary" size="lg" block disabled={busy} onClick={onTip}>{COPY.tipTogether}</Button>
        ) : some ? (
          <>
            <Button variant="primary" size="lg" block disabled={busy} onClick={onTip}>{COPY.tipIt}</Button>
            {!partner ? null : online ? (
              <WaveButton about={pourRef(pourDay)} presets={['wave', 'left-you-something']} label={COPY.waveOver(name)} />
            ) : (
              <p className="text-sm text-ink-2">{COPY.rimOffline}</p>
            )}
          </>
        ) : (
          <>
            {partner ? <Button block onClick={() => nav.go('/new?hold=1')}>{COPY.dropOne}</Button> : null}
            <Button variant="ghost" onClick={() => nav.go('/mosaic')}>{COPY.seeMosaic}</Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Every piece of the spill in the order it was written; the handfuls come last. */
function Column({ spill, next, gathering, onTurn, onGather }: { spill: Spill; next: ReturnType<typeof nextFor>; gathering: boolean; onTurn(t: ThanksView): void; onGather(chips: ThanksView[]): void }): ReactElement {
  const jar = useJar();
  const waiting = spill.notes.filter((t) => t.to === jar.me.id && t.openedAt === undefined && !(next?.kind === 'note' && next.id === t.id)).length;
  // Pieces that were already face-up when I came in do not flood with colour again.
  const old = useRef(new Set(spill.notes.filter((t) => t.openedAt !== undefined).map((t) => t.id)));
  return (
    <div className="usj-in flex flex-col gap-4" data-column>
      {spill.notes.map((t) => {
        const isNext = next?.kind === 'note' && next.id === t.id;
        const mine = t.to === jar.me.id;
        if (mine && t.openedAt === undefined && !isNext) return null;
        return (
          <div key={t.id} data-card={t.id} data-face={t.openedAt === undefined ? 'down' : 'up'} className="usj-in">
            <Turnable up={t.openedAt !== undefined} down={mine ? <MyNext t={t} onTurn={() => onTurn(t)} /> : <Theirs t={t} />} face={<Card><FaceUp t={t} size={84} fresh={!old.current.has(t.id)} /></Card>} />
            {isNext ? <StackEdges depth={waiting} /> : null}
          </div>
        );
      })}
      {spill.handfuls.map((h) => <HandfulCard key={h.to} handful={h} ready={h.to === jar.me.id && next?.kind === 'handful'} gathering={gathering} onGather={onGather} />)}
    </div>
  );
}

function MyNext({ t, onTurn }: { t: ThanksView; onTurn(): void }): ReactElement {
  const jar = useJar();
  return (
    <Card tone="cove" onClick={onTurn} aria-label={`Turn over a piece from ${memberOf(jar, t.from)?.name ?? 'your partner'}`}>
      <span className="flex flex-col items-center gap-3 py-2">
        <FaceDown t={t} size={92} />
        <span className="font-display text-lg text-ink">{COPY.turnOver}</span>
      </span>
    </Card>
  );
}

function Theirs({ t }: { t: ThanksView }): ReactElement {
  const jar = useJar();
  return (
    <Card variant="flat">
      <Row gap={4}>
        <Glass seed={t.id} size={56} frosted />
        <span className="min-w-0 flex-1 text-ink-2">{COPY.theirsToTurn(memberOf(jar, t.to)?.name ?? 'your partner')}</span>
      </Row>
    </Card>
  );
}

/** The rest of my pieces: edges of a pile under the next one. Never a number. */
function StackEdges({ depth }: { depth: number }): ReactElement | null {
  if (!depth) return null;
  return (
    <div aria-hidden="true">
      {Array.from({ length: Math.min(depth, 3) }, (_, i) => (
        <div key={i} className="mx-auto h-2 rounded-b-card border-x border-b border-line-strong/40 bg-cove-soft" style={{ width: `${94 - i * 6}%`, opacity: 0.7 - i * 0.18 }} />
      ))}
    </div>
  );
}

function HandfulCard({ handful, ready, gathering, onGather }: { handful: Handful; ready: boolean; gathering: boolean; onGather(chips: ThanksView[]): void }): ReactElement {
  const jar = useJar();
  const mine = handful.to === jar.me.id;
  const shut = handful.chips.filter((t) => t.openedAt === undefined);
  const open = handful.chips.filter((t) => t.openedAt !== undefined);
  return (
    <div data-card={`chips-${handful.to}`}>
      <Card variant={ready ? 'raised' : 'flat'} tone={ready ? 'cove' : undefined}>
        <Stack gap={3} align="center">
          {shut.length ? (
            <>
              <Cupped chips={shut} look={memberOf(jar, handful.to)?.otter} />
              <p className="font-display text-lg text-ink">{COPY.handful}</p>
              {!mine ? <p className="text-ink-2">{COPY.theirsToGather(memberOf(jar, handful.to)?.name ?? 'your partner')}</p> : ready || gathering ? <Button variant="primary" block disabled={gathering} onClick={() => onGather(shut)}>{COPY.gather}</Button> : null}
            </>
          ) : null}
          {open.length ? (
            <ul className="flex w-full flex-col gap-1">
              {open.map((t) => <ChipLine key={t.id} t={t} giver={giverOf(jar.me, memberOf(jar, t.from), t.from)} />)}
            </ul>
          ) : null}
        </Stack>
      </Card>
    </div>
  );
}

const giverOf = (me: Member, giver: Member | null, id: MemberId): string => (id === me.id ? 'You' : (giver?.name ?? 'Your partner'));

function ChipLine({ t, giver }: { t: ThanksView; giver: string }): ReactElement {
  const current = t.current ? CARE_CURRENTS[t.current] : undefined;
  return (
    <li className="usj-in flex items-center gap-2 text-ink">
      <Glass seed={t.id} tone={toneOf(t)} size={28} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
        <span>{giver} saw:</span>
        {t.about ? <RefChip target={t.about} size="sm" /> : null}
      </span>
      {current ? <span role="img" aria-label={current.label}>{current.emoji}</span> : null}
    </li>
  );
}

const PAW = 'M6 20C2 44 20 62 52 62H80V46C62 48 40 42 28 18C22 8 9 8 6 20Z';

/** A few chips in the reader's own cupped paws. */
function Cupped({ chips, look }: { chips: ThanksView[]; look?: OtterLook }): ReactElement {
  const [fur, pad] = [look?.fur ?? DEFAULT_OTTER_LOOK.fur, look?.belly ?? DEFAULT_OTTER_LOOK.belly];
  const shown = chips.slice(0, 5);
  return (
    <svg viewBox="0 0 160 68" width="176" height="75" aria-hidden="true" className="block">
      {shown.map((t, i) => (
        <g key={t.id} transform={`translate(${80 + (i - (shown.length - 1) / 2) * 17} ${i % 2 ? 24 : 34})`}><GlassArt seed={t.id} radius={14} frosted edge={GLASS_EDGE} /></g>
      ))}
      {['', 'matrix(-1 0 0 1 160 0)'].map((flip) => (
        <g key={flip} transform={flip || undefined}>
          <path d={PAW} fill={fur} stroke="color-mix(in oklab, var(--oh-ink) 45%, transparent)" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M34 47Q48 56 66 55" fill="none" stroke={pad} strokeWidth="5" strokeLinecap="round" />
          {[[13, 21], [16, 31], [23, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill={pad} />)}
        </g>
      ))}
    </svg>
  );
}
