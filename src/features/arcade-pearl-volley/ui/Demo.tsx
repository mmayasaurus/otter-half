// Small looping scenes: the lobby's strip of water and the pictures of the how-to cards. The how-to pictures are the
// real court with the real rules, played by nobody.
import { useMemo, useRef, useState } from 'react';
import { GameCanvas, lerp } from '@/core/gamekit';
import { drawArcadeOtter, drawWater, useCalmEffects } from '@/kits/arcade-board-kit';
import type { Look } from '../content/looks';
import { LOOKS } from '../content/looks';
import { copy } from '../content/copy';
import { LocalGame, type CourtView } from '../logic/game';
import { COURT } from '../logic/tuning';
import type { Band, Seat, SeatInput } from '../logic/types';
import { CourtScene, type SeatLook } from './drawCourt';
import { drawPearl } from './drawPearl';

/** Two otters on the lobby's water, batting a pearl in a slow loop. */
export function Hero({ left, right, look }: { left: SeatLook; right: SeatLook; look: Look }) {
  const calm = useCalmEffects();
  const time = useRef(0);
  const LEG = 1.7;
  return (
    <div className="overflow-hidden rounded-card shadow-card" style={{ height: 120 }} role="img" aria-label={copy.hero} data-testid="pv-hero">
      <GameCanvas
        width={360} height={120} fit="cover" paused={calm} label={copy.hero}
        update={(dt) => {
          time.current += dt;
        }}
        render={(ctx, surface) => {
          const t = calm ? LEG * 0.4 : time.current;
          const { view } = surface;
          drawWater(ctx, { x: view.x, y: 14, w: view.w, h: 110 }, t * 1000);
          const leg = Math.floor(t / LEG);
          const f = (t % LEG) / LEG;
          const going = leg % 2 === 0 ? f : 1 - f;
          const hit = (side: 0 | 1): number => (leg % 2 === side ? Math.max(0, 1 - f * 5) : 0);
          const bob = (k: number): number => Math.sin(t * 2 + k) * 2;
          drawArcadeOtter(ctx, 74 - hit(0) * 4, 82 + bob(0), 104, 'bat', left.otter, { flip: true });
          drawArcadeOtter(ctx, 286 + hit(1) * 4, 82 + bob(2), 104, 'bat', right.otter);
          // Up and over, with the little sideways lean a current gives it.
          const x = lerp(130, 230, going + Math.sin(f * Math.PI * 2) * 0.05);
          drawPearl(ctx, x, 74 - Math.sin(f * Math.PI) * 44, 10, look);
        }}
      />
    </div>
  );
}

type Card = 'slide' | 'aim' | 'read';
const CROP: Readonly<Record<Card, readonly [number, number]>> = { slide: [375, 225], aim: [375, 225], read: [185, 230] };
const SEED: Readonly<Record<Card, number>> = { slide: 3, aim: 8, read: 12 };
/** For reading the water: a rally whose currents have grown up. */
const STRONG_PAIR: Band[] = [{ cy: 220, h: 80, a: 0.0062 }, { cy: 380, h: 80, a: -0.0062 }];
/** Begin with the pearl well in the picture, on its way down: with calm effects this is all there is to see. */
const MAX_WARM_UP = 900;

/** How the bottom otter plays in each picture, by the number of returns so far. */
const SPOT: Readonly<Record<Card, readonly number[]>> = { slide: [0.3, -0.4, 0.1], aim: [-0.9, 0, 0.9], read: [0.2, -0.2, 0] };

export function HowToScene({ card, seats }: { card: Card; seats: readonly [SeatLook, SeatLook] }) {
  const calm = useCalmEffects();
  const [top, height] = CROP[card];
  const [scene] = useState(() => new CourtScene({ seats, reader: 0, bottom: 0, mine: 0, together: true, look: LOOKS[0], quiet: true }));
  const play = useMemo(() => {
    const make = (): LocalGame => {
      const fresh = new LocalGame({ mode: 'rally', seed: SEED[card], widths: [76, 76] });
      if (card === 'read') fresh.state.bands = STRONG_PAIR;
      return fresh;
    };
    let game = make();
    const input = (seat: Seat): SeatInput => {
      const x = game.target(seat);
      const spots = SPOT[card];
      const { paddles, n } = game.view();
      if (x === null) return { to: seat === 1 || card === 'read' ? 180 : paddles[0].x, top: 220 };
      return { to: x - (seat === 0 ? spots[Math.floor(n / 2) % spots.length] * 38 : 0), top: 380 };
    };
    const step = (dt: number): void => {
      const events = game.step([input(0), input(1)]);
      if (game.state.phase === 'over' || game.state.n > 8) game = make();
      scene.update(dt, game.view());
      scene.on(events, game.view());
    };
    const middle = CROP[card][0] + CROP[card][1] * 0.45;
    for (let i = 0; i < MAX_WARM_UP; i++) {
      step(1 / 60);
      const { pearl, toward, n } = game.state;
      if (n >= 1 && toward === 0 && Math.abs(pearl.y - middle) < 8) break;
    }
    return { step, view: (): CourtView => game.view() };
  }, [card, scene]);
  return (
    <div className="overflow-hidden rounded-control" style={{ aspectRatio: `${COURT.w} / ${height}` }} data-testid={`pv-how-${card}`}>
      <GameCanvas
        width={COURT.w} height={height} fit="cover" paused={calm} label="" update={play.step}
        render={(ctx, surface, alpha) => {
          ctx.save();
          ctx.translate(0, -top);
          const { view } = surface;
          scene.draw(ctx, { view: { ...view, y: view.y + top } }, play.view(), alpha);
          ctx.restore();
        }}
      />
    </div>
  );
}
