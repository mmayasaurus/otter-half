// Developer playground for @/core/fx and @/core/gamekit. Not part of the app build.
// http://127.0.0.1:5173/src/core/gamekit/dev/playground.html   (#fx, #controls, #overlays, #game; ?theme=dark)

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import '@/styles.css';
import {
  celebrate, clearCelebrations, floatText, haptics, music, prefersReducedMotion, pulse, semitones, sfx, shake,
  type CelebrateKind, type SfxName,
} from '@/core/fx';
import {
  ActionButton, DPad, GameCanvas, GameHud, GameOver, PauseOverlay, clamp, createParticles, themeColors, useThemeColors,
  type GameCanvasHandle, type Input,
} from '@/core/gamekit';
import { PREF, usePref } from '@/core/prefs';
import { Button } from '@/core/ui';
import { CatchGame } from './CatchGame';

const theme = new URLSearchParams(location.search).get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

// Handles for browser checks (Playwright): window.__play.sfx.render('coin') …
declare global {
  interface Window {
    __play: Record<string, unknown>;
    __playRoot?: Root; // kept across hot updates, which run this file again
  }
}
window.__play = { sfx, music, haptics, celebrate, clearCelebrations, floatText, themeColors, prefersReducedMotion };

const TABS = ['game', 'fx', 'controls', 'overlays'] as const;
type Tab = (typeof TABS)[number];
const readTab = (): Tab => TABS.find((t) => `#${t}` === location.hash) ?? 'game';

function App() {
  const [tab, setTab] = useState<Tab>(readTab);
  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return (
    <div className="flex h-full flex-col bg-bg text-ink">
      <nav className="flex gap-1 p-2" aria-label="Playground">
        {TABS.map((t) => (
          <a
            key={t}
            href={`#${t}`}
            aria-current={t === tab ? 'page' : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-pill text-sm font-bold ${t === tab ? 'bg-primary text-primary-ink' : 'bg-surface-2 text-ink'}`}
          >
            {t}
          </a>
        ))}
      </nav>
      <main className="min-h-0 flex-1">
        {tab === 'game' && <CatchGame seed="playground" onExit={() => (location.hash = 'fx')} />}
        {tab === 'fx' && <Effects />}
        {tab === 'controls' && <Controls />}
        {tab === 'overlays' && <Overlays />}
      </main>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 mt-0 font-display text-lg font-bold">{title}</h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function PrefSwitch({ pref, label, initial }: { pref: string; label: string; initial: boolean }) {
  const [on, set] = usePref<boolean>(pref, initial);
  return (
    <Button size="sm" variant={on ? 'primary' : 'secondary'} aria-pressed={on} onClick={() => set(!on)}>
      {label}: {on ? 'on' : 'off'}
    </Button>
  );
}

function Effects() {
  const box = useRef<HTMLDivElement>(null);
  const kinds: CelebrateKind[] = ['confetti', 'shells', 'pearls', 'hearts', 'stars'];
  return (
    <div className="h-full overflow-y-auto p-4">
      <Group title="Preferences">
        <PrefSwitch pref={PREF.sound} label="Sound" initial />
        <PrefSwitch pref={PREF.music} label="Music" initial />
        <PrefSwitch pref={PREF.haptics} label="Haptics" initial />
        <PrefSwitch pref={PREF.reducedMotion} label="Reduced motion" initial={false} />
      </Group>
      <Group title="Sounds">
        {sfx.names.map((name: SfxName) => (
          <Button key={name} size="sm" variant="secondary" data-sfx={name} onClick={() => sfx.play(name)}>
            {name}
          </Button>
        ))}
        <Button size="sm" variant="secondary" onClick={() => [0, 2, 4, 7, 9, 12].forEach((n, i) => sfx.play('combo', { pitch: semitones(n), delay: i * 0.16 }))}>
          rising combo
        </Button>
        <Button size="sm" variant="secondary" onClick={() => [0, 4, 7, 12].forEach((n, i) => sfx.tone(440 * semitones(n), 0.2, { delay: i * 0.1 }))}>
          tone arpeggio
        </Button>
      </Group>
      <Group title="Music">
        {(['cove', 'night', 'play'] as const).map((mood) => (
          <Button key={mood} size="sm" variant="secondary" onClick={() => music.start({ mood })}>
            {mood}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => music.stop()}>
          stop
        </Button>
      </Group>
      <Group title="Celebrations">
        {kinds.map((kind) => (
          <Button key={kind} size="sm" variant="secondary" data-celebrate={kind} onClick={() => celebrate(kind, { sound: true })}>
            {kind}
          </Button>
        ))}
        <Button size="sm" variant="secondary" onClick={() => celebrate('confetti', { style: 'rain' })}>
          rain
        </Button>
        <Button size="sm" variant="secondary" onClick={(e) => celebrate('shells', { origin: e.currentTarget, count: 12, power: 0.7, sound: true })}>
          small, from here
        </Button>
      </Group>
      <Group title="Haptics">
        {(['tap', 'light', 'medium', 'heavy', 'success', 'error'] as const).map((name) => (
          <Button key={name} size="sm" variant="secondary" onClick={() => haptics[name]()}>
            {name}
          </Button>
        ))}
      </Group>
      <Group title="Float, shake, pulse">
        <div ref={box} data-testid="box" className="flex h-16 w-full items-center justify-center rounded-card bg-primary-soft font-bold">
          Me
        </div>
        <Button size="sm" variant="secondary" onClick={() => floatText('+5 Shells', box.current)}>
          floatText
        </Button>
        <Button size="sm" variant="secondary" onClick={() => shake(box.current)}>
          shake
        </Button>
        <Button size="sm" variant="secondary" onClick={() => pulse(box.current)}>
          pulse
        </Button>
      </Group>
    </div>
  );
}

/** A dot steered by the D-pad (or arrow keys), a jump button, and a log of recognised gestures. */
function Controls() {
  const [input, setInput] = useState<Input | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [particles] = useState(() => createParticles());
  const dot = useRef({ x: 180, y: 130 });
  const c = useThemeColors(['cove-soft', 'primary', 'accent']);
  const add = (line: string) => setLog((l) => [line, ...l].slice(0, 5));
  return (
    <div className="flex h-full flex-col gap-3 px-3 pb-3">
      <div className="min-h-0 flex-1 overflow-hidden rounded-card">
        <GameCanvas
          width={360}
          height={300}
          fit="width"
          background={c['cove-soft']}
          label="Gesture test area"
          onReady={(h: GameCanvasHandle) => setInput(h.input)}
          input={{
            onTap: (e) => {
              add(`tap ${Math.round(e.x)},${Math.round(e.y)}`);
              particles.burst('pop', e.x, e.y, c.accent);
            },
            onDoubleTap: () => add('double tap'),
            onLongPress: (e) => {
              add('long press');
              particles.burst('sparkle', e.x, e.y);
            },
            onSwipe: (e) => add(`swipe ${e.dir}`),
            onDrag: (e) => particles.emit({ x: e.x, y: e.y, count: 1, speed: 10, life: 0.5, size: 6, color: c.primary }),
            onPinchEnd: (e) => add(`pinch x${e.scale.toFixed(2)}`),
          }}
          update={(dt) => {
            particles.update(dt);
            if (!input) return;
            const speed = input.held('a') ? 320 : 160;
            dot.current.x = clamp(dot.current.x + input.axisX() * speed * dt, 14, 346);
            dot.current.y = clamp(dot.current.y + input.axisY() * speed * dt, 14, 286);
          }}
          render={(ctx) => {
            ctx.fillStyle = c.primary;
            ctx.beginPath();
            ctx.arc(dot.current.x, dot.current.y, 14, 0, Math.PI * 2);
            ctx.fill();
            particles.draw(ctx);
          }}
        >
          <ul className="absolute left-3 top-3 m-0 list-none p-0 text-sm font-bold" data-testid="gesture-log">
            {log.map((l, i) => (
              <li key={`${l}${i}`}>{l}</li>
            ))}
          </ul>
        </GameCanvas>
      </div>
      <div className="flex items-center justify-between">
        <DPad input={input} diagonals />
        <div className="flex items-end gap-3">
          <ActionButton label="Splash" tone="accent" input={input} onPress={() => particles.burst('splash', dot.current.x, dot.current.y)}>
            💦
          </ActionButton>
          <ActionButton label="Hurry" action="a" input={input}>
            🦦
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

function Overlays() {
  const [show, setShow] = useState<'none' | 'pause' | 'win' | 'lose' | 'full'>('none');
  const close = () => setShow('none');
  return (
    <div className="relative h-full overflow-hidden bg-cove-soft">
      <GameHud
        slots={[
          { label: 'Score', value: 12840, tone: 'primary' },
          { label: 'Best', value: 15200 },
          { label: 'Time', value: '1:42' },
          { label: 'Lives', value: 3, icon: '💛' },
        ]}
        paused={show === 'pause'}
        onPause={() => setShow('pause')}
      >
        <div className="mx-auto w-fit rounded-pill bg-surface px-4 py-1 text-sm font-bold shadow-card">Your turn</div>
      </GameHud>
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-2 p-4">
        {(['pause', 'win', 'lose', 'full'] as const).map((k) => (
          <Button key={k} size="sm" variant="secondary" data-show={k} onClick={() => setShow(k)}>
            {k}
          </Button>
        ))}
      </div>
      <PauseOverlay open={show === 'pause'} body="First to three lagoons wins." onResume={close} onRestart={close} onQuit={close} />
      <GameOver open={show === 'win'} outcome="win" score={128} newBest rewards={{ shells: 12, pearls: 1, xp: 5 }} onAgain={close} onExit={close} />
      <GameOver open={show === 'lose'} outcome="lose" score={64} best={128} onAgain={close} />
      <GameOver
        open={show === 'full'}
        outcome="draw"
        body="You both cleared the reef in the same number of moves."
        score="12 : 12"
        scoreLabel="Final"
        stats={[
          { label: 'Longest chain', value: 7 },
          { label: 'Moves', value: 42 },
          { label: 'Pearls found', value: 3 },
        ]}
        rewards={{ shells: 8, xp: 5 }}
        onRematch={close}
        onAgain={close}
        onExit={close}
      />
    </div>
  );
}

window.__playRoot ??= createRoot(document.getElementById('root')!);
window.__playRoot.render(<App />);
