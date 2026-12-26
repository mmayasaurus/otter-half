// Everything that is true about the fight, at a glance. Takes plain values; knows nothing about plans, sync or time.
import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { cx } from '@/core/ui';
import { Fx, HeroFigure, type Pose } from '@/kits/rpg-art';
import { FrayMascot, RegionBackdrop } from '@/kits/rpg-art-world';
import type { BattleState, ConditionDef, ContentIndex, FoeIntent, HeroLook, Id, WeatherDef } from '@/kits/rpg-engine';
import type { Beat } from '../logic/beat';
import type { Seat } from '../logic/types';
import { foesOf, isReversed, unit } from '../logic/units';
import { say, T } from '../strings';
import { FoeSpot } from './FoeSpot';

export interface StageProps {
  state: BattleState; c: ContentIndex; regionId: Id; names: Record<string, string>; me: Seat;
  heroes: Record<Seat, { look?: HeroLook; gear: Id[] }>;
  /** The hero Fray is holding for. */
  held: Seat | null;
  intents: readonly FoeIntent[];
  aim: { legal: readonly string[]; chosen: readonly string[] } | null;
  preview: Record<string, { min: number; max: number }>;
  look: { uid: string; name: string } | null;
  beat: Beat | null;
  /** `close` while a round is played, `far` when it is over and the page is about something else. */
  shot: 'close' | 'wide' | 'far';
  entering: boolean; cheering: boolean; waving: boolean;
  onFoe(uid: string, at: HTMLElement): void; onHero(seat: Seat): void; onSky(): void;
  labels: Record<string, string>;
  overlay?: ReactNode;
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
/** The height of the stage follows the phone, and the figures follow the stage. It steps closer while a round is played. */
function useStageHeight(shot: StageProps['shot']): number {
  const [phone, setPhone] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = (): void => setPhone(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  if (shot === 'close') return clamp(Math.round(phone * 0.42), 200, 360);
  if (shot === 'far') return clamp(Math.round(phone * 0.2), 132, 180);
  return clamp(Math.round(phone * 0.3), 168, 260);
}

export function Stage(p: StageProps): JSX.Element {
  const { state: s, c, beat, names } = p;
  const height = useStageHeight(p.shot);
  const foes = foesOf(s);
  const snarl = foes.find((u) => u.kind === 'snarl');
  const small = foes.filter((u) => u !== snarl);
  const plate = 40;
  const size = snarl ? 56 : small.length <= 2 ? Math.min(p.shot === 'close' ? 104 : 84, height - plate - 26) : small.length === 3 ? Math.min(72, height / 2 - plate + 6) : Math.min(62, height / 2 - plate + 6);
  const heroSize = Math.min(112, Math.round(height * 0.38));
  const weather = s.weather ? c.get<WeatherDef>('weather', s.weather) : undefined;
  const region = c.get<{ conditionId?: Id }>('region', p.regionId);
  const day = region?.conditionId ? c.get<ConditionDef>('condition', region.conditionId) : undefined;
  const flip = [0, 1, 2].map((n) => s.round + n).find((r) => isReversed(s, r));

  const floats = (uid: string): JSX.Element[] => [
    ...(beat?.floats ?? []).filter((f) => f.uid === uid).map((f) => (
      <span key={f.key} className="rpgb-float nums" data-tone={f.tone} aria-hidden="true">{f.text}{f.sub && <span className="rpgb-float__sub">{f.sub}</span>}</span>
    )),
    ...(beat?.fx ?? []).filter((f) => f.uid === uid).map((f) => <Fx key={f.key} kind={f.kind} size={88} at={[50, 45]} />),
    ...(beat?.says ?? []).filter((x) => x.uid === uid).slice(-1).map((x) => <span key={x.key} className="rpgb-say" aria-hidden="true">{x.text}</span>),
  ];

  const spot = (u: (typeof foes)[number], i: number, px: number): JSX.Element => {
    const intent = p.intents.find((x) => x.uid === u.uid);
    const heroes = intent?.targets.filter((t) => t === 'a' || t === 'b') ?? [];
    const who = heroes.length > 1 ? say(T.targetsBoth) : heroes.length === 1 && intent?.tell !== 'none' ? (names[heroes[0]!] ?? '') : '';
    const mine = s.knots.filter((k) => k.src === u.uid);
    return (
      <FoeSpot
        key={u.uid} unit={u} c={c} name={names[u.uid] ?? ''} size={px} target={who} phase={s.phase ?? 0}
        knots={mine.map((k) => ({ need: k.need, untied: k.untied, by: k.by }))} label={p.labels[u.uid] ?? names[u.uid] ?? ''}
        aim={p.aim ? { legal: p.aim.legal.includes(u.uid), chosen: p.aim.chosen.includes(u.uid) } : null}
        settling={Boolean(beat?.settling.includes(u.uid))} staggered={Boolean(beat?.staggered.includes(u.uid))} leaving={Boolean(beat?.leaving.includes(u.uid))}
        acting={Boolean(beat?.acting[u.uid])} onPress={(at) => p.onFoe(u.uid, at)} compact={small.length > 2 || (Boolean(snarl) && u !== snarl)}
        {...(intent && { intent })} {...(p.preview[u.uid] && { preview: p.preview[u.uid] })} {...(p.look?.uid === u.uid && { watched: p.look.name })}
        {...(p.entering && { delay: i * 120 })} {...(s.windUp?.foe === u.uid && { windUpIn: Math.max(0, s.windUp.lands - s.round) })}
        // a wanderer edges toward the way out until somebody corners it
        {...(!u.settled && !u.away && u.kind === 'looseEnd' && c.get<{ behaviors: string[] }>('looseEnd', u.defId)?.behaviors.includes('flees-unless-cornered') && !u.mem.cornered && { edge: Math.min(3, s.round - 1) * 3 })}
      >
        {floats(u.uid)}
      </FoeSpot>
    );
  };

  const hero = (seat: Seat): JSX.Element | null => {
    const u = unit(s, seat);
    if (!u) return null;
    const act = beat?.acting[seat];
    const pose: Pose = beat?.rising.includes(seat) ? 'cheer' : u.frazzled ? 'frazzled' : p.cheering ? 'cheer' : act ?? (p.waving ? 'wave' : 'idle');
    const { look, gear } = p.heroes[seat];
    return (
      <button
        type="button" key={seat} className="rpgb-hero" data-seat={seat} data-me={seat === p.me || undefined} data-acting={act === 'act' || undefined}
        aria-label={p.labels[seat] ?? names[seat]} onClick={() => p.onHero(seat)}
      >
        {look && <HeroFigure look={look} gearArt={gear} pose={pose} size={heroSize} facing="right" {...(u.frazzled && { expression: 'oops' as const })} />}
        {seat === p.me && <span className="rpgb-tick" aria-hidden="true" />}
        {p.held === seat && <span className="rpgb-fray"><FrayMascot mood={p.cheering ? 'proud' : u.frazzled ? 'tangled' : act ? 'bouncy' : 'holding'} size={36} side="left" decorative /></span>}
        {floats(seat)}
      </button>
    );
  };

  return (
    <div role="group" aria-label={say(T.clearing)} className="rpgb-stage" style={{ height }} data-snarl={snarl ? true : undefined} data-aiming={p.aim ? true : undefined} data-dim={beat?.splice ? true : undefined}>
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true"><RegionBackdrop regionId={p.regionId} variant="battle" decorative {...(s.weather && { weather: s.weather })} /></div>
      {(weather || day || flip !== undefined) && (
        <button type="button" className="rpgb-sky" onClick={p.onSky}>
          {weather && <span className="rpgb-chip">{weather.name}</span>}
          {!weather && day && <span className="rpgb-chip">{day.name}</span>}
          {flip !== undefined && <span className="rpgb-chip">{flip === s.round ? say(T.reversedNow) : say(T.reversedSoon, { n: flip })}</span>}
        </button>
      )}
      <div className="rpgb-heroes">{hero('b')}{hero('a')}</div>
      <div className={cx('rpgb-foes', small.length > 2 && !snarl && 'rpgb-foes--grid')} data-n={small.length}>
        {snarl && spot(snarl, 0, Math.min(p.shot === 'close' ? 260 : 220, Math.round((height - 78) * 1.3333)))}
        {small.map((u, i) => spot(u, i, size))}
      </div>
      {beat?.round !== undefined && <span key={beat.round} className="rpgb-round" aria-hidden="true">{say(T.round, { n: beat.round })}</span>}
      {p.overlay}
    </div>
  );
}
