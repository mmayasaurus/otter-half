// The living scene: sky and water from the kit, both otters or their rings, the Pearl plank, captions (3.1).
import { useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { FloatBackdrop, Otter, OtterPair } from '@/kits/pet-otter-kit';
import type { SkyIcon } from '@/kits/pet-otter-kit';
import { S } from '../strings';
import { LeanTo, PearlArt, Ring } from './props';
import { otterSize, sceneHeight } from './sceneModel';
import type { OtterSlot, SceneModel, Tide3, TimeOfDay, Weather } from './sceneModel';
import './cove-scene.css';

/** The width of the scene, measured before the first paint. */
export function useSceneBox(): { ref: (el: HTMLDivElement | null) => void; width: number; height: number; size: number } {
  const [el, ref] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(() => Math.min(window.innerWidth || 390, 480));
  useLayoutEffect(() => {
    if (!el) return;
    const measure = (): void => { if (el.clientWidth > 0) setWidth(el.clientWidth); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return { ref, width, height: sceneHeight(width), size: otterSize(width) };
}

export interface Backdrop { timeOfDay: TimeOfDay; weather: Weather; tide: Tide3; kelp: number }

/** The pair's picture against one otter's: at this width each of the two is a little larger than an otter alone. */
const PAIR_WIDTH = 3;
const BLEED_X = 0.05;
const BLEED_TOP = 0.08;

/** The water alone, in the scene's own box: painted before any data has answered. */
export function Water({ backdrop, height, width }: { backdrop: Backdrop; height: number; width: number }): ReactNode {
  const reduced = useReducedMotion();
  const [time, setTime] = useState(backdrop.timeOfDay);
  const [old, setOld] = useState<TimeOfDay | null>(null);
  if (time !== backdrop.timeOfDay) {
    setTime(backdrop.timeOfDay);
    if (!reduced) setOld(time);
  }
  // The kit softens the picture's edges into the page. Here it runs edge to edge, so the soft sides and top are
  // drawn just outside the box; the soft foot stays and meets the panel.
  const wide = width * (1 + 2 * BLEED_X);
  const tall = height * (1 + BLEED_TOP);
  const aspect = wide / tall;
  const box: CSSProperties = { left: -width * BLEED_X, top: -height * BLEED_TOP, width: wide, height: tall };
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true"><div className="absolute" style={box}>
      <FloatBackdrop {...backdrop} aspect={aspect} />
      {old && (
        <div className="absolute inset-0 transition-opacity duration-[2000ms] starting:opacity-100 opacity-0" onTransitionEnd={() => setOld(null)}>
          <FloatBackdrop {...backdrop} timeOfDay={old} aspect={aspect} animate={false} />
        </div>
      )}
    </div></div>
  );
}

const at = (x: number, y: number): CSSProperties => ({ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' });

const TARGET = 'grid place-items-center rounded-full transition-transform duration-[120ms] ease-squish active:scale-x-[1.07] active:scale-y-[0.9] focus-visible:outline-3 focus-visible:outline-white';

function Pill({ name, text, accent }: { name?: string; text?: string; accent?: boolean }): ReactNode {
  return (
    <span className={cx('inline-block max-w-full rounded-[14px] px-2.5 py-1 text-center text-xs leading-tight text-balance shadow-card [overflow-wrap:anywhere]', accent ? 'bg-accent text-accent-ink' : 'bg-surface/85 text-ink')}>
      {name && <b>{name}</b>}
      {name && text && <br />}
      {text}
    </span>
  );
}

export interface SceneProps {
  model: SceneModel;
  backdrop: Backdrop;
  members: { me: Member; partner: Member | null };
  sky?: Partial<Record<string, SkyIcon>>;
  flavour?: string;
  /** both documents have answered; otters fade in then */
  ready: boolean;
  onMe?(): void;
  onReturn?(): void;
  onPartner?(): void;
  onSpare?(): void;
  /** the arrival variant: my place is still a ring, with a parcel bobbing beside it until it is opened */
  arriving?: boolean;
  parcel?: ReactNode;
  /** the plank plays its last scene: two halves becoming one */
  joining?: boolean;
  /** floats over the water, bottom right */
  corner?: ReactNode;
}

export function Scene({ model, backdrop, members, sky = {}, flavour, ready, onMe, onReturn, onPartner, onSpare, arriving = false, parcel, joining = false, corner }: SceneProps): ReactNode {
  const { ref, width, height, size } = useSceneBox();
  const reduced = useReducedMotion();
  const [plankOpen, setPlankOpen] = useState(false);

  const slot = (s: OtterSlot, member: Member, onTap: (() => void) | undefined): ReactNode => {
    const px = Math.round(size * s.scale);
    const ring = s.draw === 'ring';
    return (
      <div key={s.who} className="absolute" style={at(s.x, s.y)}>
        {s.inLee && <div className="absolute -top-[22%] -left-[24%]"><LeanTo size={Math.round(px * 1.25)} /></div>}
        <button type="button" onClick={onTap} disabled={!onTap} aria-label={s.label} data-slot={s.who} data-state={s.state} data-pose={ring ? 'ring' : s.pose} className={cx(TARGET, 'relative')} style={{ width: px, height: px }}>
          {ring
            ? <Ring size={Math.round(px * 0.82)} color={member.color} seed={member.id} />
            : <Otter memberId={s.memberId} pose={s.pose} face={s.face} facing={s.facing} size={px} label="" sky={sky[s.memberId]} />}
          {s.who === 'me' && model.pocketBulge && !ring && (
            <span className={cx('absolute right-1 bottom-2 grid size-7 place-items-center rounded-full border-2 border-surface bg-accent text-sm shadow-card', !reduced && 'pc-glow')} title={S.pocketBulge}>
              <span aria-hidden="true">🎁</span>
            </span>
          )}
        </button>
      </div>
    );
  };

  /** Words under an otter or a ring. Each side keeps to its own half, so the plank stays clear between them. */
  const caption = (s: OtterSlot, onTap?: () => void): ReactNode => {
    const left = s.who === 'me' || s.inLee;
    const top = `calc(${s.y}% + ${Math.round(size * (s.draw === 'ring' ? 0.3 : 0.4))}px)`;
    const body = <Pill name={s.name} text={s.caption?.text} accent={s.caption?.accent} />;
    const place: CSSProperties = left ? { left: '2.5%', width: '43%', top } : { right: corner ? 64 : '2.5%', width: corner ? '36%' : '43%', top };
    return (
      <div key={`${s.who}-words`} className="absolute flex justify-center" style={place}>
        {onTap ? <button type="button" onClick={onTap} className="min-h-11">{body}</button> : <span aria-hidden="true">{body}</span>}
      </div>
    );
  };

  const { me, partner, spare, plank, pair } = model;
  const pairWidth = Math.min(width, Math.round(size * PAIR_WIDTH));
  return (
    <div ref={ref} role="group" aria-label={ready ? model.description : S.title} className="relative w-full overflow-hidden" style={{ height }}>
      <Water backdrop={backdrop} width={width} height={height} />
      {ready && (
        <div className={cx('absolute inset-0', !reduced && 'pc-fade')}>
          {pair && members.partner
            ? (
              // The box needs its width said out loud: placed at 50%, it would shrink to half the scene, and the otters with it.
              <div className="absolute" style={{ ...at(pair.x, pair.y), width: pairWidth }} data-slot="pair">
                <OtterPair scene="raft-up" size={pairWidth} label="" />
                <button type="button" className="absolute inset-y-[18%] left-0 w-1/2 rounded-full" aria-label={me.label} onClick={onMe} />
                <button type="button" className="absolute inset-y-[18%] right-0 w-1/2 rounded-full" aria-label={partner?.label} onClick={onPartner} />
              </div>
            )
            : (
              <>
                {partner && members.partner && slot(partner, members.partner, onPartner)}
                {partner && caption(partner)}
                {spare && (
                  <>
                    <div className="absolute" style={at(spare.x, spare.y)}>
                      <button type="button" onClick={onSpare} disabled={!onSpare} aria-label={spare.label} data-slot="spare" className={TARGET} style={{ width: size, height: size }}>
                        <Ring size={Math.round(size * 0.82)} color="#F2E3C4" />
                      </button>
                    </div>
                    <div className="absolute flex justify-center" style={{ right: '2.5%', width: '43%', top: `calc(${spare.y}% + ${Math.round(size * 0.3)}px)` }}><span aria-hidden="true"><Pill text={spare.caption} /></span></div>
                  </>
                )}
                {arriving
                  ? (
                    <>
                      <div className="absolute" style={at(me.x, me.y)}><Ring size={Math.round(size * 0.82)} color={members.me.color} seed={members.me.id} /></div>
                      {parcel && <div className="absolute" style={at(me.x - 2, me.y + 15)}>{parcel}</div>}
                    </>
                  )
                  : (
                    <>
                      {slot(me, members.me, me.state === 'back' ? onReturn ?? onMe : onMe)}
                      {caption(me, me.state === 'back' ? onReturn : undefined)}
                    </>
                  )}
              </>
            )}
          {(plank || joining) && !arriving && (
            <div className="absolute" style={at(plank?.x ?? 50, plank?.y ?? 76)}>
              {plankOpen && plank && (
                <span role="status" className={cx('absolute bottom-full left-1/2 mb-1 w-56 -translate-x-1/2 rounded-card bg-surface p-3 text-center text-sm text-ink shadow-pop', !reduced && 'pc-fade')}>
                  {plank.waiting === 'mine' ? S.plankMine : S.plankTheirs}
                </span>
              )}
              <button type="button" aria-label={S.plankLabel} aria-expanded={plankOpen} disabled={joining} onClick={() => setPlankOpen((v) => !v)} onBlur={() => setPlankOpen(false)}
                className="grid size-12 place-items-center rounded-full focus-visible:outline-3 focus-visible:outline-white">
                <PearlArt size={46} whole={joining} />
              </button>
            </div>
          )}
          {corner && <div className="absolute right-3 bottom-8">{corner}</div>}
        </div>
      )}
      {flavour && ready && (
        <p aria-live="polite" className="absolute top-3 left-3 m-0 max-w-[78%] rounded-pill bg-surface/85 px-3 py-1.5 text-xs leading-snug text-ink shadow-card">{flavour}</p>
      )}
    </div>
  );
}
