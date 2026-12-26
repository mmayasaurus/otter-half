// At the water. The game itself is in logic/phases.ts; this screen steps it, draws it and hands it one thumb.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, JSX, PointerEvent as ReactPointerEvent } from 'react';
import { Settings } from 'lucide-react';
import { createParticles, GameCanvas, PauseOverlay, useThemeColors, type GameCanvasHandle, type Surface } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { Button, IconButton } from '@/core/ui';
import { HeroFigure } from '@/kits/rpg-art';
import { FrayMascot, RegionBackdrop, REGION_PALETTES } from '@/kits/rpg-art-world';
import { RpgScreen } from '@/kits/rpg-ui';
import { entryOf } from '../content';
import { T } from '../content/lines';
import { bucketOf } from '../logic/cast';
import { advice, cancel, createGame, press, release, resume, stepGame, wantsLeadIn, type Game, type Phase } from '../logic/phases';
import { GULL_AFTER, LANDED, REEL } from '../logic/tuning';
import type { Bucket, CastPlan, SpotDef } from '../model';
import { an, say } from '../say';
import { devNext } from '../state/dev';
import { REELED } from '../state/settings';
import { useFishing, type LandNews } from '../state/useFishing';
import { cues } from './cues';
import { createView, drawWater, lineEnd, moveView, ring, TINT, type View } from './drawWater';
import { FishArt } from './FishArt';
import './fishing.css';
import { LandingCard } from './LandingCard';
import { Gull } from './parts';
import { RemarkSheet, type PinRequest } from './RemarkSheet';
import { HERO, sceneFor, type HeroPose, type Point, type Scene } from './scene';
import { SettingsSheet } from './SettingsSheet';
import { landedLine, moodKey, stripOf, verbOf, voiceOf, type Mood } from './status';

/** What React shows. It changes a few times per cast, never per frame. */
interface Hud { phase: Phase; strip: string; verb: string; warn: boolean; down: boolean; pose: HeroPose; card: boolean; swing: boolean; offer: boolean; window: number }
const FIRST: Hud = { phase: 'ready', strip: '', verb: '', warn: false, down: false, pose: 'sit', card: false, swing: false, offer: false, window: 1.5 };
const same = (a: Hud, b: Hud): boolean => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

interface DevHook { advance(steps: number, held?: boolean | 'auto'): string; next(species: string): void; state(): Record<string, unknown> }
declare global { interface Window { __fishing?: DevHook } }

/** Says the strip aloud, at most once a second, and always the latest. */
function Announce({ text }: { text: string }): JSX.Element {
  const [said, setSaid] = useState(text);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + 1000 - performance.now());
    const timer = setTimeout(() => { last.current = performance.now(); setSaid(text); }, wait);
    return () => clearTimeout(timer);
  }, [text]);
  return <p className="sr-only" role="status" aria-live="polite">{said}</p>;
}

export function Water({ spot }: { spot: SpotDef }): JSX.Element {
  const f = useFishing();
  const nav = useNav();
  const { settings } = f;
  const [hud, setHud] = useState<Hud>(FIRST);
  const [news, setNews] = useState<LandNews | null>(null);
  const [sheet, setSheet] = useState<'settings' | null>(null);
  const [pin, setPin] = useState<PinRequest | null>(null);
  const [held, setHeld] = useState(false);
  const [gull, setGull] = useState(false);
  const [bucket, setBucket] = useState<Bucket>(() => bucketOf(new Date(now()).getHours()));
  const [scene, setScene] = useState<Scene>(() => sceneFor(560, 108, settings.side === 'right'));
  const [scale, setScale] = useState(1);
  const theme = useThemeColors(['bg']);
  const thumb = useRef<HTMLButtonElement>(null);
  const handle = useRef<GameCanvasHandle | null>(null);
  const surface = useRef<Surface | null>(null);
  const owner = useRef<number | null>(null);

  // ---- one game per visit
  const latest = useRef({ f, spot });
  useLayoutEffect(() => { latest.current = { f, spot }; });
  const rig = useMemo(() => {
    const g: Game = createGame({
      seed: latest.current.f.seed, plan: (d) => latest.current.f.plan(latest.current.spot, d),
      relaxed: () => latest.current.f.settings.relaxed, taps: () => latest.current.f.settings.taps, teach: () => !getPref(REELED, false),
      landingTime: (p) => stillFor(p) + (latest.current.f.settings.calm ? 0 : LANDED.stop + LANDED.swing),
      onLand: (p) => {
        const n = latest.current.f.land(p);
        const size = p.mm === null ? null : latest.current.f.settings.size(p.mm);
        const { name } = entryOf(p.species)!.def;
        mood.landed = n?.newForPair ? say(T.firstEver, { fish: name, hero: latest.current.f.me.name }) : landedLine(p.species, size);
        memo.isNew = Boolean(n?.newForPair);
        setNews(n);
      },
    });
    /** A shy one met for the first time: everything holds its breath before the splash. */
    const stillFor = (p: CastPlan): number => (p.shy && !latest.current.f.hasLanded(p.species) && !latest.current.f.settings.calm ? LANDED.shy : 0);
    const mood: Mood = { voice: 0, gone: 0, hint: 'hold', eased: 9, landed: '' };
    const memo = { stop: 0, still: 0, cued: true, isNew: false, tick: 0, note: 9, lap: 2, offered: false, offering: false, gull: false, cheer: 0, key: -1 };
    return { g, mood, memo, stillFor, parts: createParticles(), view: createView(sceneFor(560, 108, true), latest.current.spot.regionId) };
  }, []);
  const { g, view, mood, memo, parts } = rig;

  // the painter's side of the settings
  useLayoutEffect(() => {
    view.scene = scene; view.calm = settings.calm; view.bucket = bucket;
    view.dark = Number(getComputedStyle(document.documentElement).getPropertyValue('--rw-dusk')) > 0;
    const { fontFamily } = getComputedStyle(document.body);
    view.small = `700 14px ${fontFamily}`;
    view.word = `800 15px ${fontFamily}`;
    handle.current?.loop.renderNow();
  }, [view, scene, settings.calm, bucket, theme]);
  const friendHere = f.partner !== null && f.partnerSpot === spot.id;
  useLayoutEffect(() => { view.friend = friendHere; }, [view, friendHere]);

  const fit = useCallback((s: Surface) => {
    surface.current = s;
    const foot = thumb.current ? s.cssHeight - thumb.current.offsetTop : 108;
    const next = sceneFor(s.height, foot / s.scale, latest.current.f.settings.side === 'right');
    view.scene = next;
    setScale(s.scale);
    setScene(next);
  }, [view]);
  useEffect(() => { if (surface.current) fit(surface.current); }, [fit, settings.side]);

  const sync = useCallback((always = true) => {
    const showing = g.phase === 'landed' && g.deaf <= LANDED.deaf;
    const warn = g.phase === 'reeling' && g.reel !== null && Math.max(g.reel.strain, g.reel.slack) > REEL.warn;
    view.pose = g.phase === 'reeling' || g.phase === 'take' ? 'pull' : (g.phase === 'landed' && memo.cued && memo.cheer > 0) || view.friendUp > 0 ? 'cheer' : 'sit';
    // asked in every step, so the question is one number and only an answer makes objects
    const key = (moodKey(g, mood) * 8 + (view.pose === 'pull' ? 2 : view.pose === 'cheer' ? 1 : 0)) * 16
      + (showing ? 8 : 0) + (warn ? 4 : 0) + (memo.cued ? 2 : 0) + (memo.offering ? 1 : 0);
    if (!always && key === memo.key) return;
    memo.key = key;
    const next: Hud = {
      phase: g.phase, strip: stripOf(g, mood), verb: verbOf(g, mood), down: g.down, pose: view.pose, card: showing, warn,
      swing: g.phase === 'landed' && memo.cued && !showing && !view.calm, offer: g.phase === 'gone' && memo.offering, window: g.plan?.window ?? 1.5,
    };
    setHud((was) => (same(was, next) ? was : next));
  }, [g, mood, memo, view]);

  // ---- events of the game, as sound, water and touch
  const spotOn = useRef<Point>({ x: 0, y: 0 });
  const splash = useCallback((big: number) => {
    lineEnd(g, view, spotOn.current);
    const { x, y } = spotOn.current;
    if (!view.calm) parts.burst('splash', x, y);
    ring(view, x, y, big);
  }, [g, view, parts]);
  const step = useCallback((dt: number) => {
    if (memo.stop > 0) { memo.stop -= dt; return; }
    stepGame(g, dt);
    mood.eased += dt; memo.note += dt; memo.tick += dt;
    memo.cheer = Math.max(0, memo.cheer - dt);
    view.friendUp = Math.max(0, view.friendUp - dt);
    if (g.events.length) for (const e of g.events) {
      switch (e) {
        case 'release': cues.release(); memo.offering = false; setNews(null); break;
        case 'splash': voiceOf(g, mood); cues.splash(); splash(0.8); view.bucket = g.plan!.bucket; setBucket(g.plan!.bucket); memo.lap = 1; break;
        case 'hop': view.hop = 0; cues.hop(); splash(0.4); break;
        case 'tell': cues.tell(g.plan!.tell); if (g.plan!.tell === 'tap' || g.plan!.tell === 'tug') splash(0.3); break;
        case 'take': cues.take(); splash(1); break;
        case 'hook': mood.hint = 'let-go'; mood.eased = 9; if (g.teaching) setPref(REELED, true); break;
        case 'tight': case 'slack': if (memo.note > 0.6) { memo.note = 0; cues[e](); } break;
        case 'ease': mood.eased = 0; cues.ease(); splash(0.6); break;
        case 'landed': memo.cued = false; memo.still = rig.stillFor(g.plan!); break;
        case 'slipped': case 'drifted':
          cues.gone(); splash(0.7);
          if (g.slips >= 2 && !memo.offered && !latest.current.f.settings.relaxed) { memo.offered = true; memo.offering = true; }
          break;
        default:
      }
    }
    g.events.length = 0;
    if (g.phase === 'landed' && !memo.cued) {
      memo.still -= dt;
      if (memo.still > 0) { sync(false); return; } // the scene holds still: nothing moves, not even the water
      memo.cued = true;
      memo.cheer = 2.4;
      if (!view.calm) memo.stop = LANDED.stop;
      cues.landed(memo.isNew);
      splash(1.4);
    }
    if (g.phase === 'reeling') {
      mood.hint = advice(g, mood.hint);
      if (g.winding && g.side === 0 && memo.tick > 0.12) { memo.tick = 0; cues.wind(g.reel!.P); }
    } else if (g.phase === 'waiting' || g.phase === 'nibble') {
      memo.lap -= dt;
      const hush = g.phase === 'nibble' && g.plan!.tell === 'hush';
      if (memo.lap <= 0 && !hush) { memo.lap = 3.6; cues.lap(); }
    }
    if (!memo.gull && g.phase === 'ready' && g.idle >= GULL_AFTER) { memo.gull = true; setGull(true); cues.gull(); }
    moveView(view, dt);
    parts.update(dt);
    sync(false);
  }, [g, mood, memo, view, parts, splash, sync, rig]);
  useEffect(() => sync(), [sync, settings.taps, settings.unit]);
  const stamped = hud.card && news?.newForPair;
  useEffect(() => { if (stamped) { const t = setTimeout(() => cues.stamp(), 380); return () => clearTimeout(t); } }, [stamped]);

  // ---- the partner's line
  const { partnerLast } = f;
  const seen = useRef(partnerLast?.castId);
  const [theirs, setTheirs] = useState<string | null>(null);
  useEffect(() => {
    if (!partnerLast || partnerLast.castId === seen.current) return;
    seen.current = partnerLast.castId;
    const fish = entryOf(partnerLast.species)?.def.name;
    if (!friendHere || !fish) return;
    setTheirs(fish);
    view.friendUp = 1.6;
    cues.friend();
    const t = setTimeout(() => setTheirs(null), 4500);
    return () => clearTimeout(t);
  }, [partnerLast, friendHere, view]);
  useEffect(() => {
    if (!gull) return;
    const t = setTimeout(() => setGull(false), settings.calm ? 3000 : 5300);
    return () => clearTimeout(t);
  }, [gull, settings.calm]);

  // ---- one thumb: anywhere on the water, on the button, or a key
  const down = useCallback(() => { setGull(false); press(g); sync(); }, [g, sync]);
  const up = useCallback(() => { release(g); sync(); }, [g, sync]);
  const drop = useCallback(() => { owner.current = null; cancel(g); sync(); }, [g, sync]);
  const busy = sheet !== null || pin !== null || held;
  const onDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (busy || owner.current !== null || (e.pointerType === 'mouse' && e.button !== 0) || (e.target as Element).closest('[data-nopress]')) return;
    owner.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    down();
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerId !== owner.current) return;
    owner.current = null;
    up();
  };
  const onLost = (e: ReactPointerEvent<HTMLDivElement>): void => { if (e.pointerId === owner.current) drop(); };
  useEffect(() => {
    if (busy) return;
    const isThumb = (e: KeyboardEvent): boolean => (e.key === ' ' || e.key === 'Enter')
      && !(e.target instanceof Element && e.target !== thumb.current && e.target.closest('button, a, input, select, textarea, [role="tab"], [role="dialog"]'));
    let mine = false;
    const keyDown = (e: KeyboardEvent): void => { if (!isThumb(e)) return; e.preventDefault(); if (!e.repeat) { mine = true; down(); } };
    const keyUp = (e: KeyboardEvent): void => { if (!mine || !isThumb(e)) return; e.preventDefault(); mine = false; up(); };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    return () => { window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); };
  }, [busy, down, up]);

  // ---- going out of sight, or behind a sheet
  const stop = useCallback(() => { drop(); if (wantsLeadIn(g)) setHeld(true); }, [drop, g]);
  useEffect(() => {
    const hidden = (): void => { if (document.visibilityState === 'hidden') stop(); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('blur', drop);
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('blur', drop); };
  }, [stop, drop]);

  // ---- a deterministic thumb for scenarios; not in the app that ships
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__fishing = {
      advance(steps, how) {
        for (let i = 0; i < steps; i++) {
          const want = how === 'auto' ? (g.phase === 'take' && !g.down) || (g.phase === 'reeling' && g.reel!.T + g.reel!.v * 0.1 < g.reel!.B) : how;
          if (want !== undefined && want !== g.down) { if (want) press(g); else release(g); }
          handle.current?.loop.advance(1);
        }
        return g.phase;
      },
      next: (species) => { devNext.species = species; },
      state: () => ({ phase: g.phase, plan: g.plan, P: g.reel?.P, T: g.reel?.T, B: g.reel?.B, gone: g.gone, casts: g.casts, slips: g.slips, time: view.time, H: view.scene.H, stats: { ...handle.current?.loop.stats } }),
    };
    return () => { delete window.__fishing; };
  }, [g, view]);

  const tint = TINT[bucket];
  const mirror = settings.side === 'left';
  const stage: CSSProperties = { width: 360, height: scene.H, transform: `scale(${scale})`, transformOrigin: '0 0' };
  const cardFoot = (scene.H - scene.me.y - 4) * scale;
  const quiet = hud.phase === 'flying' || hud.phase === 'waiting' || hud.phase === 'nibble';
  const swingAt = { x: scene.hand.cheer.x + (mirror ? 42 : -42), y: scene.hand.cheer.y - 48 };

  return (
    <RpgScreen
      title={spot.name} regionId={spot.regionId} tint={REGION_PALETTES[spot.regionId as keyof typeof REGION_PALETTES]?.a} onBack={() => nav.go('/')} scroll={false} padded={false}
      actions={<IconButton label={say(T.settingsButton)} icon={Settings} onClick={() => { stop(); setSheet('settings'); }} />}
    >
      <div className="fish-frame min-h-0 w-full flex-1">
        {/* the button inside is the control; the water around it only makes it bigger */}
        <div
          className={settings.calm ? 'fish-stage fish-water fish-calm' : 'fish-stage fish-water'} data-phase={hud.phase}
          onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onLost} onLostPointerCapture={onLost} onContextMenu={(e) => e.preventDefault()}
        >
          <div className="absolute inset-x-0 top-0 h-[45%] overflow-hidden"><RegionBackdrop regionId={spot.regionId} variant="scene" still={settings.calm} /></div>
          <div className="absolute inset-x-0 top-0 h-[45%]" style={{ background: tint[0], opacity: tint[1] }} />
          <GameCanvas
            className="absolute! inset-0" width={360} height={500} fit="width" label={say(T.canvas)} paused={busy} update={step} onResize={fit}
            onReady={(h) => { handle.current = h; fit(h.surface); }}
            render={(ctx) => { drawWater(ctx, g, view); parts.draw(ctx); }}
          />
          <div className="pointer-events-none absolute top-0 left-0" style={stage}>
            {friendHere && f.partner?.look && (
              <div className="absolute" style={{ left: scene.friend.x - HERO / 2, top: scene.friend.y }}>
                <HeroFigure look={f.partner.look} pose={theirs || (hud.phase === 'landed' && hud.pose === 'cheer') ? 'cheer' : 'sit'} size={HERO} facing={mirror ? 'right' : 'left'} shadow={false} animate={!settings.calm} />
              </div>
            )}
            {f.me.look && (
              <div className="absolute" style={{ left: scene.me.x - HERO / 2, top: scene.me.y }}>
                <HeroFigure look={f.me.look} pose={hud.pose} size={HERO} facing={mirror ? 'right' : 'left'} shadow={false} animate={false} />
              </div>
            )}
            <div className="absolute" style={{ left: scene.bollard.x - 22, top: scene.bollard.y - 76 }}><FrayMascot mood={hud.phase === 'landed' && news?.plan.oddity ? 'bouncy' : 'asleep'} size={44} /></div>
            {gull && <div className="absolute" style={{ left: scene.hand.sit.x + (mirror ? 40 : -96), top: scene.hand.sit.y - 146 }}><Gull /></div>}
            {hud.swing && news && (
              <div className="absolute" style={{ left: swingAt.x - 60, top: swingAt.y }}>
                <div className="fish-swing" style={{ '--fx': `${(mirror ? 220 : 140) - swingAt.x}px`, '--fy': `${scene.deck - 60 - swingAt.y}px` } as CSSProperties}><FishArt id={news.plan.species} size={120} /></div>
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-3 top-2 flex flex-col items-center gap-1.5">
            <p data-warn={hud.warn} data-testid="strip" aria-hidden="true" className="fish-strip w-full rounded-control bg-surface px-3 py-1.5 text-center text-base leading-snug font-bold text-ink">{hud.strip}</p>
            {friendHere && !hud.card && (
              <p data-testid="partner-here" className="max-w-full rounded-full border border-line-strong bg-surface px-3 py-0.5 text-center text-sm font-bold text-ink-2" role={theirs ? 'status' : undefined}>
                {theirs ? say(an(theirs) ? T.partnerLandedAn : T.partnerLanded, { partner: f.partner!.name, fish: theirs }) : say(T.partnerHere, { partner: f.partner!.name })}
              </p>
            )}
          </div>
          <Announce text={hud.strip} />

          {hud.card && news && (
            <div className="pointer-events-none absolute inset-x-3" style={{ bottom: cardFoot }}>
              <LandingCard news={news} onPin={() => setPin({ species: news.plan.species, mm: news.plan.mm })} onPage={() => nav.go(`/book/${news.plan.species}`)} />
            </div>
          )}
          {hud.offer && !settings.relaxed && (
            <div className="absolute inset-x-3 flex justify-center" style={{ bottom: cardFoot + 28 }} data-nopress>
              <Button variant="secondary" onClick={() => { memo.offering = false; settings.setRelaxed(true); sync(); }}>{say(T.tryRelaxed)}</Button>
            </div>
          )}

          <button
            ref={thumb} type="button" className="fish-thumb" data-down={hud.down} data-quiet={quiet} data-now={hud.phase === 'take'}
            // a screen reader clicks without a finger: that is one short press
            onClick={(e) => { if (e.detail === 0 && owner.current === null && !busy) { down(); up(); } }}
          >
            {hud.verb}
            {hud.phase === 'take' && <span className="fish-ring" style={{ '--fish-window': `${hud.window}s` } as CSSProperties} aria-hidden="true" />}
          </button>
          <PauseOverlay open={held && sheet === null} title={say(T.paused)} body={say(T.pausedBody)} resumeLabel={say(T.resume)} settings={false} onResume={() => { resume(g); setHeld(false); }} />
        </div>
      </div>
      <SettingsSheet open={sheet === 'settings'} onClose={() => setSheet(null)} />
      <RemarkSheet pin={pin} onClose={() => setPin(null)} />
    </RpgScreen>
  );
}
