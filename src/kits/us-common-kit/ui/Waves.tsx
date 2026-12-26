// Sending a wave and seeing one land (spec 3.9, 4.9).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { Button, OtterAvatar, Sheet, cx, toast } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { usePeople } from '../ctx';
import { COPY } from '../content/copy';
import { WAVE_PRESETS, WAVE_PRESET_IDS, WAVE_SENT_LINES } from '../content/waves';
import { report } from '../platform';
import { WAVE_CAP } from '../waveRules';
import { sendWave, useIncomingWaves, useWavesLeftToday } from '../waves';
import { Overlay } from './Overlay';
import { RefChip } from './refs';
import type { IncomingWave, UsRef, WavePreset } from '../types';

/** How long the sender's otter waves before the sheet closes. */
const SENDOFF_MS = 760;
export const LANDING_MS = 4000;

const Meter = ({ left }: { left: number }) => (
  <span aria-hidden="true" className="inline-flex items-center gap-1">
    {Array.from({ length: WAVE_CAP }, (_, i) => (
      <span key={i} className={cx('size-1.5 rounded-pill border border-current', i < left && 'bg-current')} />
    ))}
  </span>
);

export function WaveButton({ about, presets = WAVE_PRESET_IDS, variant = 'secondary', label = 'Send a wave' }: {
  about?: UsRef;
  presets?: WavePreset[];
  variant?: 'ghost' | 'secondary';
  label?: string;
}): ReactElement {
  const { me, partner } = usePeople();
  const left = useWavesLeftToday();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState<WavePreset | null>(null);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);
  if (!partner) return <></>;
  const capped = left === 0 && !open;
  const choices = presets.length ? presets : WAVE_PRESET_IDS;

  const send = async (preset: WavePreset): Promise<void> => {
    setSending(preset);
    try {
      const result = await sendWave(preset, about);
      if (result === 'sent' || result === 'held-for-quiet-hours') {
        sfx.play('splash', { volume: 0.5 });
        haptics.light();
        toast(result === 'sent' ? COPY.waveSent : `It'll land when ${partner.name} surfaces`, { icon: WAVE_PRESETS[preset].emoji });
      } else if (result === 'too-soon') toast(COPY.waveTooSoon);
      else if (result === 'cap-reached') toast(COPY.capReached);
      closing.current = setTimeout(() => {
        setOpen(false);
        setSending(null);
      }, result === 'too-soon' || prefersReducedMotion() ? 0 : SENDOFF_MS);
    } catch (error) {
      report('sending a wave', error); // the platform's toast has said it was not saved
      setSending(null);
    }
  };

  return (
    <>
      <Button variant={variant} disabled={capped} icon="👋" iconRight={<Meter left={left} />} aria-label={capped ? COPY.capReached : `${label}, ${left} of ${WAVE_CAP} left today`} onClick={() => setOpen(true)}>
        {capped ? COPY.capReached : label}
      </Button>
      <Overlay><Sheet open={open} onClose={() => setOpen(false)} title={`Wave at ${partner.name}`} description={`${left} of ${WAVE_CAP} left today`}>
        <WavePicker me={me} choices={choices} sending={sending} onPick={(p) => void send(p)} />
      </Sheet></Overlay>
    </>
  );
}

function WavePicker({ me, choices, sending, onPick }: { me: Member; choices: WavePreset[]; sending: WavePreset | null; onPick(p: WavePreset): void }): ReactElement {
  // Picked once per opening, so the line does not change under the reader.
  const [line] = useState(() => WAVE_SENT_LINES[Math.floor(Math.random() * WAVE_SENT_LINES.length)]);
  return (
    <div className="flex flex-col items-center gap-3 pb-2">
      <span className={cx('inline-block', sending && 'uck-pawwave')}><OtterAvatar look={me.otter} size={92} mood={sending ? 'excited' : 'happy'} /></span>
      <p className="min-h-6 font-display text-ink-2" aria-live="polite">{sending ? line : 'Just a hello. No reply needed.'}</p>
      <div className="grid w-full grid-cols-2 gap-2.5">
        {choices.map((id) => (
          <button
            key={id}
            type="button"
            disabled={sending != null}
            className={cx('flex min-h-24 flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface-2/60 p-2 font-bold text-ink transition-transform duration-150 active:scale-95 motion-reduce:transition-none', sending === id ? 'border-tone' : 'border-transparent')}
            onClick={() => onPick(id)}
          >
            <span aria-hidden="true" className="text-3xl leading-none">{WAVE_PRESETS[id].emoji}</span>
            {WAVE_PRESETS[id].tile}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Mount once per feature root: a wave that lands while the app is open shows for four seconds. */
export function WaveLanding(): ReactElement | null {
  const { partner } = usePeople();
  const { waves, markSeenUpTo } = useIncomingWaves();
  const next = waves[0];
  // Waves held through quiet hours never interrupt: they are only a line in the inbox.
  useEffect(() => {
    if (next?.quiet) markSeenUpTo(next.at);
  }, [next, markSeenUpTo]);
  if (!partner || !next || next.quiet) return null;
  return createPortal(<LandingCard key={next.id} wave={next} partner={partner} onDone={() => markSeenUpTo(next.at)} />, document.body);
}

function LandingCard({ wave, partner, onDone }: { wave: IncomingWave; partner: Member; onDone(): void }): ReactElement {
  const done = useRef(onDone);
  done.current = onDone;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    sfx.play('notify');
    haptics.light();
    const out = setTimeout(() => setLeaving(true), LANDING_MS - 180);
    const end = setTimeout(() => done.current(), LANDING_MS);
    return () => {
      clearTimeout(out);
      clearTimeout(end);
    };
  }, []);
  const preset = WAVE_PRESETS[wave.preset] ?? WAVE_PRESETS.wave;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[var(--oh-z-toast)] flex justify-center px-4 pt-safe-3">
      <div role="status" data-wave-landing className={cx('pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-card bg-surface p-3 shadow-pop', leaving ? 'uck-leave' : 'uck-land')}>
        <span className="uck-pawwave shrink-0"><OtterAvatar look={partner.otter} size={56} mood="happy" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-tight text-ink">{preset.line(partner.name)} <span aria-hidden="true">{preset.emoji}</span></p>
          {wave.about ? <RefChip target={wave.about} size="sm" /> : null}
        </div>
      </div>
    </div>
  );
}
