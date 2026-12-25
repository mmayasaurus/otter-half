// Tide Catch — the complete example from docs/api/gamekit.md: loop, input, particles, HUD, pause
// menu and result card around the pure rules in ./catchLogic.

import { useMemo, useRef, useState } from 'react';
import { floatText, haptics, semitones, sfx } from '@/core/fx';
import {
  GameCanvas,
  GameHud,
  GameOver,
  PauseOverlay,
  clamp,
  createParticles,
  createShake,
  lerp,
  useThemeColors,
  type GameCanvasHandle,
  type Seed,
  type Surface,
} from '@/core/gamekit';
import { BASKET_HALF, BASKET_Y, H, W, createCatch, stepCatch, type Drop } from './catchLogic';

const EMOJI: Record<Drop['kind'], string> = { shell: '🐚', pearl: '⚪', urchin: '🦔' };

export function CatchGame({ seed, onExit }: { seed: Seed; onExit?: () => void }) {
  const [round, setRound] = useState(0);
  return <Run key={round} seed={`${seed}:${round}`} onAgain={() => setRound(round + 1)} onExit={onExit} />;
}

function Run({ seed, onAgain, onExit }: { seed: Seed; onAgain: () => void; onExit?: () => void }) {
  // Everything that changes every frame lives outside React state.
  const game = useMemo(() => createCatch(seed), [seed]);
  const particles = useMemo(() => createParticles({ max: 120 }), []);
  const shake = useMemo(() => createShake(), []);
  const targetX = useRef(W / 2);
  const canvas = useRef<GameCanvasHandle>(null);
  const colors = useThemeColors(['cove-soft', 'cove', 'primary', 'surface', 'accent']);

  // React state only for what the HUD shows; setting the same value again does not re-render.
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);

  function update(dt: number): void {
    const input = canvas.current?.input;
    if (input) targetX.current = clamp(targetX.current + input.axisX() * 420 * dt, 0, W);
    stepCatch(game, targetX.current, dt);
    particles.update(dt);
    shake.update(dt);

    for (const e of game.events) {
      if (e.type === 'catch') {
        sfx.play(e.kind === 'pearl' ? 'pearl' : 'pop', { pitch: semitones(Math.min(e.chain, 12)) });
        particles.burst(e.kind === 'pearl' ? 'sparkle' : 'splash', e.x, BASKET_Y);
        haptics.tap();
        if (e.kind === 'pearl') floatText(`+${e.points}`, canvas.current!.surface.toClient(e.x, BASKET_Y - 30));
      } else if (e.type === 'ouch') {
        sfx.play('error');
        haptics.heavy();
        shake.add(0.6);
      }
    }
    setScore(game.score);
    setLives(game.lives);
    if (game.over) setOver(true);
  }

  function render(ctx: CanvasRenderingContext2D, s: Surface, alpha: number): void {
    ctx.fillStyle = colors['cove-soft'];
    ctx.fillRect(0, 0, s.width, s.height);
    ctx.translate(shake.x, shake.y);

    ctx.font = '30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.primary; // emoji ignore it, but it must be opaque
    for (const d of game.drops) ctx.fillText(EMOJI[d.kind], d.x, lerp(d.prevY, d.y, alpha));

    const x = lerp(game.prevBasketX, game.basketX, alpha);
    ctx.beginPath();
    ctx.moveTo(x - BASKET_HALF, BASKET_Y - 4);
    ctx.quadraticCurveTo(x, BASKET_Y + 58, x + BASKET_HALF, BASKET_Y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.roundRect(x - BASKET_HALF - 5, BASKET_Y - 10, BASKET_HALF * 2 + 10, 11, 5.5);
    ctx.fill();
    particles.draw(ctx);
  }

  return (
    <GameCanvas
      ref={canvas}
      width={W}
      height={H}
      label="Tide Catch: slide to move the basket under the shells"
      update={update}
      render={render}
      paused={paused || over}
      input={{
        onDown: (e) => (targetX.current = e.x),
        onMove: (e) => (targetX.current = e.x),
        onAction: (e) => {
          if (e.action === 'pause' && e.down && !over) setPaused((p) => !p);
        },
      }}
    >
      <GameHud
        slots={[
          { label: 'Score', value: score, tone: 'primary' },
          { label: 'Lives', value: lives, icon: '💛' },
        ]}
        paused={paused}
        onPause={() => setPaused(true)}
      />
      <PauseOverlay
        open={paused}
        body="Catch shells, dodge the spiky ones."
        onResume={() => setPaused(false)}
        onRestart={onAgain}
        onQuit={onExit}
      />
      <GameOver
        open={over}
        score={score}
        stats={[{ label: 'Longest chain', value: game.bestChain }]}
        rewards={{ shells: 5 }}
        onAgain={onAgain}
        onExit={onExit}
      />
    </GameCanvas>
  );
}
