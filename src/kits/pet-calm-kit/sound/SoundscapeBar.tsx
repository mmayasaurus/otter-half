// The one control for ambience: what plays, how loud, and when it fades out by itself.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Play, Square } from 'lucide-react';
import { Chip, IconButton, Slider } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import '../calm.css';
import { SOUND_COPY, stopAfterLabel } from '../copy';
import type { SoundscapeBarProps, SoundscapeId } from '../types';
import { SOUNDSCAPES, STOP_AFTER_OPTIONS } from './defs';
import { readSoundPrefs, writeSoundPrefs } from './engine';
import { STOP_TAIL_SEC } from './gain';
import { useSoundscape } from './useSoundscape';

const BAR_HEIGHTS = [10, 16, 20, 14, 9];

/**
 * `compact` keeps one row and opens the rest in place. Mounting the bar keeps the sound alive; when the last
 * one is gone the engine fades out.
 */
export function SoundscapeBar({ compact, only, defaultId }: SoundscapeBarProps) {
  const sound = useSoundscape();
  const reduced = useReducedMotion();
  const choices = SOUNDSCAPES.filter((s) => !only || only.includes(s.id));
  const [picked, setPicked] = useState<SoundscapeId | undefined>(() => defaultId ?? readSoundPrefs().lastId);
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);

  // Another control may have started something: always show what is really playing.
  const { playing } = sound;
  useEffect(() => {
    if (playing) setPicked(playing);
  }, [playing]);

  const active = sound.status === 'starting' || sound.status === 'playing' || sound.status === 'blocked';
  const audible = sound.status === 'starting' || sound.status === 'playing';

  // Said once per device: ambience plays while the app is open.
  const hintChecked = useRef(false);
  useEffect(() => {
    if (!audible || hintChecked.current) return;
    hintChecked.current = true;
    if (!readSoundPrefs().hintSeen) {
      setHint(true);
      writeSoundPrefs({ hintSeen: true });
    }
  }, [audible]);

  // `only` limits what this bar offers. What is playing is named whatever it is, so Stop never lies.
  const offered = choices.find((s) => s.id === picked) ?? choices[0];
  const def = SOUNDSCAPES.find((s) => s.id === playing) ?? offered;
  if (!def) return null;

  const toggle = () => {
    if (sound.status === 'blocked') sound.play(def.id);
    else if (active) sound.stop();
    else sound.play(def.id);
  };
  const pick = (id: SoundscapeId) => {
    setPicked(id);
    if (active) sound.play(id);
    else writeSoundPrefs({ lastId: id });
  };

  const { stopAfterSec } = sound;
  // A screen may have asked for a length of its own: it gets a chip too, so one is always marked.
  const lengths = stopAfterSec === null || STOP_AFTER_OPTIONS.includes(stopAfterSec) ? STOP_AFTER_OPTIONS : [...STOP_AFTER_OPTIONS, stopAfterSec].sort((x, y) => x - y);
  const left = sound.remainingSec;
  const draining = active && left !== undefined && left <= STOP_TAIL_SEC;
  const line =
    sound.status === 'muted'
      ? SOUND_COPY.muted
      : sound.status === 'blocked'
        ? SOUND_COPY.tapToStart
        : sound.status === 'fading' || draining
          ? SOUND_COPY.fadingNow
          : audible && left !== undefined
            ? SOUND_COPY.fadesIn(Math.max(1, Math.ceil(left / 60)))
            : def.blurb;
  const expanded = !compact || open;

  return (
    <section
      aria-label="Soundscape"
      data-soundscape={sound.status}
      data-still={reduced ? 'true' : undefined}
      className="pck w-full rounded-card bg-surface p-3 text-ink shadow-card"
    >
      <div className="flex items-center gap-3">
        <IconButton
          label={active && sound.status !== 'blocked' ? `${SOUND_COPY.stop} ${def.name}` : `${SOUND_COPY.play} ${def.name}`}
          icon={active && sound.status !== 'blocked' ? <Square size={18} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
          variant="solid"
          size="lg"
          disabled={sound.status === 'muted'}
          onClick={toggle}
        />
        <div className="min-w-0 flex-1">
          <p className={`flex items-center gap-x-2 font-display text-lg leading-tight ${compact ? '' : 'flex-wrap'}`}>
            <span aria-hidden="true">{def.icon}</span>
            <span className={compact ? 'truncate' : undefined}>{def.name}</span>
            <span className="pck-bars flex h-5 shrink-0 items-end gap-[3px] text-cove" data-on={audible ? (reduced ? 'still' : 'true') : undefined} aria-hidden="true">
              {BAR_HEIGHTS.map((h, i) => (
                <span key={h} className="w-[3px] rounded-pill bg-current" style={{ height: h, animationDelay: `${i * -0.47}s`, animationDuration: `${1.5 + i * 0.22}s` }} />
              ))}
            </span>
          </p>
          <p aria-live="polite" className={`text-sm leading-snug text-ink-2 ${compact && !open ? 'truncate' : ''}`}>
            {line}
          </p>
        </div>
        {compact && (
          <IconButton
            label={open ? 'Fewer sound options' : 'More sound options'}
            aria-expanded={open}
            icon={<ChevronDown size={22} className={open ? 'rotate-180' : undefined} aria-hidden="true" />}
            onClick={() => setOpen((v) => !v)}
          />
        )}
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-3">
          {(choices.length > 1 || (offered && offered !== def)) && (
            <div role="group" aria-label="Sounds" className="flex flex-wrap gap-2">
              {choices.map((s) => (
                <Chip key={s.id} className="min-h-11" icon={s.icon} selected={s.id === def.id} onClick={() => pick(s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          )}
          <Slider
            label={SOUND_COPY.volume}
            value={Math.round(sound.volume * 100)}
            onChange={(v) => sound.setVolume(v / 100)}
            step={5}
            formatValue={(v) => `${v}%`}
          />
          <div role="group" aria-label={SOUND_COPY.stopAfter}>
            <p className="mb-1.5 text-sm font-bold text-ink-2">{SOUND_COPY.stopAfter}</p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2">
              {[null, ...lengths].map((sec) => {
                const on = stopAfterSec === sec;
                return (
                  <span key={String(sec)} className="relative grid">
                    <Chip className="min-h-11 justify-center" selected={on} onClick={() => sound.setStopAfter(sec)}>
                      {stopAfterLabel(sec)}
                    </Chip>
                    {on && draining && (
                      <span className="pointer-events-none absolute inset-x-4 bottom-1.5 h-1 overflow-hidden rounded-pill" aria-hidden="true">
                        <span
                          className="block h-full origin-left bg-current transition-transform duration-1000 ease-linear"
                          style={{ transform: `scaleX(${(left ?? 0) / STOP_TAIL_SEC})` }}
                        />
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
          {sound.status !== 'muted' && <p className="text-[0.8125rem] leading-snug text-ink-3">{SOUND_COPY.help}</p>}
        </div>
      )}
      {hint && <p className="mt-2 text-[0.8125rem] leading-snug text-ink-2">{SOUND_COPY.hint}</p>}
    </section>
  );
}
