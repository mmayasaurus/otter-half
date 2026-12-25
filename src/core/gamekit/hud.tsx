// The frame around a game: <GameHud> (score slots and a pause button), <PauseOverlay> and
// <GameOver>. They are plain DOM drawn over the canvas — put them inside <GameCanvas> as children,
// or in any positioned container. The HUD itself lets touches through to the game; only its buttons
// and the two overlays take them.

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import clsx from 'clsx';
import { Music, Pause, Play, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { celebrate, haptics, prefersReducedMotion, pulse, sfx, type CelebrateKind } from '@/core/fx';
import { PREF, usePref } from '@/core/prefs';
import { Badge, Button, Currency, IconButton } from '@/core/ui';

// ---------------------------------------------------------------------------------------------
// GameHud
// ---------------------------------------------------------------------------------------------

export type HudTone = 'default' | 'primary' | 'accent' | 'shell' | 'pearl' | 'good' | 'warn' | 'bad';

const TONE_TEXT: Record<HudTone, string> = {
  default: 'text-ink',
  primary: 'text-primary',
  accent: 'text-accent',
  shell: 'text-shell',
  pearl: 'text-pearl',
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
};

export interface HudSlot {
  /** Small caption, also the accessible name: 'Score', 'Time', 'Lives'. */
  label: string;
  value: ReactNode;
  /** An emoji or icon before the value. */
  icon?: ReactNode;
  tone?: HudTone;
  /** Give the value a little bounce whenever it changes. Default true for numbers, false otherwise. */
  bump?: boolean;
}

export interface GameHudProps {
  /** Up to four slots fit at 360 px, shown left to right. */
  slots?: readonly HudSlot[];
  /** Shows a pause button at the right end. */
  onPause?: () => void;
  /** Turns the pause button into a resume button. */
  paused?: boolean;
  /** Extra buttons before the pause button (hint, undo …). Give them 44 px touch targets. */
  actions?: ReactNode;
  /** A second row under the slots, e.g. a progress bar or a banner. */
  children?: ReactNode;
  /** Add the top safe area — only for full-screen games with no <Screen> header above. Default false. */
  safeTop?: boolean;
  className?: string;
}

function Slot({ slot }: { slot: HudSlot }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(slot.value);
  const bump = slot.bump ?? typeof slot.value === 'number';
  useEffect(() => {
    if (last.current === slot.value) return;
    last.current = slot.value;
    if (bump) pulse(ref.current, { scale: 1.18, duration: 220 });
  }, [slot.value, bump]);
  return (
    <div className="flex min-w-0 flex-col items-center px-1.5" data-slot={slot.label}>
      <dt className="max-w-full truncate text-[0.6875rem] font-bold leading-tight text-ink-2">{slot.label}</dt>
      <dd className={clsx('nums m-0 whitespace-nowrap font-display text-lg font-bold leading-tight', TONE_TEXT[slot.tone ?? 'default'])}>
        <span ref={ref} className="inline-flex items-center gap-1">
          {slot.icon != null && <span aria-hidden="true">{slot.icon}</span>}
          {slot.value}
        </span>
      </dd>
    </div>
  );
}

/** Score slots and a pause button along the top edge of the game. */
export function GameHud({ slots = [], onPause, paused = false, actions, children, safeTop = false, className }: GameHudProps) {
  return (
    <div className={clsx('pointer-events-none absolute inset-x-0 top-0 z-10 px-2', safeTop && 'pt-safe', className)}>
      <div className="flex items-center gap-2 pt-2">
        {slots.length > 0 && (
          <dl className="m-0 flex min-h-11 min-w-0 items-center gap-1.5 rounded-pill bg-surface px-3 py-1 shadow-card">
            {slots.map((slot) => (
              <Slot key={slot.label} slot={slot} />
            ))}
          </dl>
        )}
        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-2">
          {actions}
          {onPause && (
            <IconButton
              label={paused ? 'Resume' : 'Pause'}
              icon={paused ? Play : Pause}
              className="bg-surface text-ink shadow-card"
              onClick={(e) => {
                // After a tap, drop focus so Space / Enter go back to the game, not to this button.
                if (e.detail > 0) e.currentTarget.blur();
                haptics.tap();
                onPause();
              }}
            />
          )}
        </div>
      </div>
      {children != null && <div className="pt-2">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Overlay panel shared by PauseOverlay and GameOver
// ---------------------------------------------------------------------------------------------

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function trapTab(e: KeyboardEvent<HTMLElement>, panel: HTMLElement | null): void {
  if (e.key !== 'Tab' || !panel) return;
  const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === panel)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

/** Focus moves into the panel while it is up and goes back afterwards; the panel pops in. */
function usePanel(ref: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const panel = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel?.focus({ preventScroll: true });
    if (panel && typeof panel.animate === 'function') {
      const frames: Keyframe[] = prefersReducedMotion()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: 'translateY(18px) scale(0.92)' },
            { opacity: 1, transform: 'translateY(-3px) scale(1.02)', offset: 0.6 },
            { opacity: 1, transform: 'none' },
          ];
      panel.animate(frames, { duration: prefersReducedMotion() ? 120 : 300, easing: 'ease-out' });
    }
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [ref]);
}

function Panel(props: { title: ReactNode; onEscape?: () => void; className?: string; children: ReactNode; header?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  usePanel(ref);
  return (
    <div
      className={clsx('pointer-events-auto absolute inset-0 z-20 flex overflow-y-auto overscroll-contain bg-scrim p-4', props.className)}
      style={{ touchAction: 'pan-y' }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && props.onEscape) {
            e.preventDefault(); // handled here: the game's own Escape → 'pause' action must not also fire
            props.onEscape();
            return;
          }
          trapTab(e, ref.current);
        }}
        className="m-auto flex w-full max-w-80 flex-col items-center gap-4 rounded-card bg-surface px-5 py-6 text-center text-ink shadow-pop outline-none"
      >
        {props.header}
        <h2 id={titleId} className="m-0 font-display text-2xl font-bold">
          {props.title}
        </h2>
        {props.children}
      </div>
    </div>
  );
}

function PanelButton(props: { variant: 'primary' | 'secondary' | 'ghost'; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      block
      variant={props.variant}
      onClick={() => {
        haptics.light();
        sfx.play('tap');
        props.onClick();
      }}
    >
      {props.children}
    </Button>
  );
}

// ---------------------------------------------------------------------------------------------
// PauseOverlay
// ---------------------------------------------------------------------------------------------

export interface PauseOverlayProps {
  open: boolean;
  onResume: () => void;
  /** Adds a "Start over" button. */
  onRestart?: () => void;
  /** Adds a leave button (label: `quitLabel`). */
  onQuit?: () => void;
  /** Default 'Paused'. */
  title?: ReactNode;
  /** A short line under the title: the goal, a tip, whose turn it is. */
  body?: ReactNode;
  resumeLabel?: string;
  restartLabel?: string;
  quitLabel?: string;
  /** Show the sound / music / haptics switches. Default true. */
  settings?: boolean;
  /** Extra content between the text and the buttons. */
  children?: ReactNode;
  className?: string;
}

function PrefToggle(props: { pref: string; label: string; on: ReactNode; off: ReactNode }) {
  const [value, setValue] = usePref<boolean>(props.pref, true);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => {
        setValue(!value);
        haptics.tap();
      }}
      className={clsx(
        'flex min-h-14 min-w-18 flex-col items-center justify-center gap-1 rounded-control border px-2 text-xs font-bold outline-none',
        'focus-visible:ring-2 focus-visible:ring-primary',
        value ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface-2 text-ink-2',
      )}
    >
      <span aria-hidden="true" className={clsx('relative inline-flex', !value && 'opacity-60')}>
        {value ? props.on : props.off}
      </span>
      {/* The words carry the state too, so colour is never the only signal. */}
      <span>
        {props.label} <span aria-hidden="true">{value ? 'on' : 'off'}</span>
      </span>
    </button>
  );
}

function PauseContent(props: PauseOverlayProps) {
  return (
    <Panel title={props.title ?? 'Paused'} onEscape={props.onResume} className={props.className}>
      {props.body != null && <p className="m-0 text-ink-2">{props.body}</p>}
      {props.children}
      {(props.settings ?? true) && (
        <div className="flex justify-center gap-2" role="group" aria-label="Sound and feel">
          <PrefToggle pref={PREF.sound} label="Sound" on={<Volume2 size={20} />} off={<VolumeX size={20} />} />
          <PrefToggle pref={PREF.music} label="Music" on={<Music size={20} />} off={<Music size={20} />} />
          <PrefToggle pref={PREF.haptics} label="Buzz" on={<Vibrate size={20} />} off={<Vibrate size={20} />} />
        </div>
      )}
      <div className="flex w-full flex-col gap-2">
        <PanelButton variant="primary" onClick={props.onResume}>
          {props.resumeLabel ?? 'Keep playing'}
        </PanelButton>
        {props.onRestart && (
          <PanelButton variant="secondary" onClick={props.onRestart}>
            {props.restartLabel ?? 'Start over'}
          </PanelButton>
        )}
        {props.onQuit && (
          <PanelButton variant="ghost" onClick={props.onQuit}>
            {props.quitLabel ?? 'Leave game'}
          </PanelButton>
        )}
      </div>
    </Panel>
  );
}

/** The pause menu. Renders nothing while `open` is false. Escape resumes. */
export function PauseOverlay(props: PauseOverlayProps) {
  return props.open ? <PauseContent {...props} /> : null;
}

// ---------------------------------------------------------------------------------------------
// GameOver
// ---------------------------------------------------------------------------------------------

export type GameOutcome = 'win' | 'lose' | 'draw' | 'done';

export interface GameOverRewards {
  shells?: number;
  pearls?: number;
  xp?: number;
}

export interface GameOverProps {
  open: boolean;
  /** Sets the default title, badge, sound and celebration. 'done' (default) = a finished solo run. */
  outcome?: GameOutcome;
  title?: ReactNode;
  /** One warm line under the title. */
  body?: ReactNode;
  /** The big number (or any short text). */
  score?: ReactNode;
  /** Default 'Score'. */
  scoreLabel?: string;
  /** Shown as "Best 1,240" under the score. */
  best?: ReactNode;
  /** Replaces the best line with a "New best!" badge and celebrates. */
  newBest?: boolean;
  /** Small facts: `[{ label: 'Longest chain', value: 7 }]`. */
  stats?: ReadonlyArray<{ label: string; value: ReactNode }>;
  /**
   * What was ACTUALLY granted (the value `rewards.grant` returned, after daily caps). Zero amounts
   * are left out; nothing is shown when everything is zero.
   */
  rewards?: GameOverRewards | null;
  /** "Play again" — a fresh solo run. The main button unless `onRematch` is given. */
  onAgain?: () => void;
  againLabel?: string;
  /** "Rematch" — against the partner. */
  onRematch?: () => void;
  rematchLabel?: string;
  /** Leave (back to the lobby). */
  onExit?: () => void;
  exitLabel?: string;
  /** Replace the badge at the top, e.g. with an OtterAvatar. */
  art?: ReactNode;
  /** Extra content above the buttons (a comparison with the partner, a share row …). */
  children?: ReactNode;
  /** Sound, haptics and a celebration when it opens. Default true. */
  effects?: boolean;
  /** Which burst a win or new best throws. Default 'shells'. */
  celebration?: CelebrateKind;
  className?: string;
}

const OUTCOME: Record<GameOutcome, { title: string; badge: string }> = {
  win: { title: 'You did it!', badge: '🏆' },
  lose: { title: 'So close!', badge: '🌊' },
  draw: { title: 'All square', badge: '🤝' },
  done: { title: 'Nicely played', badge: '🐚' },
};

function RewardsLine({ rewards }: { rewards: GameOverRewards }) {
  const { shells = 0, pearls = 0, xp = 0 } = rewards;
  if (shells <= 0 && pearls <= 0 && xp <= 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-2 p-0" aria-label="Rewards">
      {shells > 0 && (
        <li>
          <Currency kind="shells" amount={shells} signed pill showLabel />
        </li>
      )}
      {pearls > 0 && (
        <li>
          <Currency kind="pearls" amount={pearls} signed pill showLabel />
        </li>
      )}
      {xp > 0 && (
        <li>
          <Badge tone="accent" icon="💞">{`+${xp} Bond`}</Badge>
        </li>
      )}
    </ul>
  );
}

function GameOverContent(props: GameOverProps) {
  const outcome = props.outcome ?? 'done';
  const preset = OUTCOME[outcome];
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // Once per opening. The short delay lets the last in-game sound finish, and makes the effect run
  // a single time under React's development double-mount.
  useEffect(() => {
    const timer = setTimeout(() => {
      const p = latest.current;
      if (p.effects === false) return;
      const happy = p.outcome === 'win' || p.newBest === true;
      if (happy) {
        sfx.play('win');
        haptics.success();
        celebrate(p.celebration ?? 'shells');
      } else if (p.outcome === 'lose') {
        sfx.play('lose');
        haptics.medium();
      } else {
        sfx.play('success');
        haptics.light();
      }
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const buttons: Array<{ label: string; onClick: () => void }> = [];
  if (props.onRematch) buttons.push({ label: props.rematchLabel ?? 'Rematch', onClick: props.onRematch });
  if (props.onAgain) buttons.push({ label: props.againLabel ?? 'Play again', onClick: props.onAgain });

  return (
    <Panel
      title={props.title ?? preset.title}
      className={props.className}
      header={
        props.art ?? (
          <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-3xl">
            {preset.badge}
          </span>
        )
      }
    >
      {props.body != null && <p className="m-0 text-ink-2">{props.body}</p>}
      {props.score != null && (
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-ink-2">{props.scoreLabel ?? 'Score'}</span>
          <span className="nums font-display text-5xl font-bold leading-none text-primary" data-testid="game-over-score">
            {props.score}
          </span>
          {props.newBest ? (
            <Badge tone="accent" variant="solid" className="mt-2">
              New best!
            </Badge>
          ) : (
            props.best != null && <span className="nums mt-1.5 text-sm text-ink-2">Best {props.best}</span>
          )}
        </div>
      )}
      {props.stats && props.stats.length > 0 && (
        <dl className="m-0 grid w-full gap-x-3 gap-y-1 rounded-control bg-surface-2 px-4 py-3 text-sm" style={{ gridTemplateColumns: '1fr auto' }}>
          {props.stats.map((s) => (
            <div key={s.label} className="contents">
              <dt className="text-left text-ink-2">{s.label}</dt>
              <dd className="nums m-0 text-right font-extrabold text-ink">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {props.rewards && <RewardsLine rewards={props.rewards} />}
      {props.children}
      {(buttons.length > 0 || props.onExit) && (
        <div className="flex w-full flex-col gap-2">
          {buttons.map((b, i) => (
            <PanelButton key={b.label} variant={i === 0 ? 'primary' : 'secondary'} onClick={b.onClick}>
              {b.label}
            </PanelButton>
          ))}
          {props.onExit && (
            <PanelButton variant={buttons.length === 0 ? 'primary' : 'ghost'} onClick={props.onExit}>
              {props.exitLabel ?? 'Done'}
            </PanelButton>
          )}
        </div>
      )}
    </Panel>
  );
}

/** The result card. Renders nothing while `open` is false. */
export function GameOver(props: GameOverProps) {
  return props.open ? <GameOverContent {...props} /> : null;
}
