// My sky: set, change or clear it in two taps (spec 3.5). There is no list of earlier skies, anywhere.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, prefersReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Chip, Sheet, Switch, TextField, cx, toast } from '@/core/ui';
import { SkyGlyph, type HelpTag, type Sky, type SkyKind } from '@/kits/us-common-kit';
import { dropSky, localMinutes, saveSky } from './actions';
import { AWAY_PRESETS, COPY, HELP, WEATHER } from './catalog';
import { AWAY_LABEL_MAX, HOUR, SKY_NOTE_MAX } from './constants';
import { clockLabel, deviceTz, parseClock } from './delivery';
import { useRaft, useRouteSheet } from './hooks';
import { awayActive, backOptions, pickedBackAt, tellDefault, tidy, validBackAt, type BackOption } from './sky';

export function SkySheet({ current }: { current: Sky | null }): ReactElement {
  const raft = useRaft();
  const { partner } = raft;
  const { open, close } = useRouteSheet();
  const [kind, setKind] = useState<SkyKind | null>(null);
  const [help, setHelp] = useState<HelpTag | undefined>();
  const [note, setNote] = useState('');
  const [away, setAway] = useState(false);
  const [label, setLabel] = useState('');
  const [back, setBack] = useState<{ id: BackOption['id']; at?: number }>({ id: 'none' });
  const [picked, setPicked] = useState('');
  const [tell, setTell] = useState<boolean | null>(null);
  const filled = useRef(false);
  const touched = useRef(false);
  const awayPart = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Prefill from the sky I have up, also when it is read from the device a moment after a cold open.
    if (filled.current || touched.current || !current) return;
    filled.current = true;
    setKind(current.kind);
    setHelp(current.help);
    setNote(current.note ?? '');
    if (awayActive(current, now()) && current.away) {
      setAway(true);
      setLabel(current.away.label);
      if (current.away.backAt != null) {
        setBack({ id: 'pick', at: current.away.backAt });
        setPicked(clockLabel(localMinutes(current.away.backAt)));
      }
    }
  }, [current]);
  const touch = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A): void => {
    touched.current = true;
    fn(...args);
  };

  const at = now();
  const tz = deviceTz();
  const options = backOptions(at, tz);
  const pickBad = back.id === 'pick' && picked !== '' && back.at == null;
  const backAt = away && validBackAt(back.at, at, tz) ? back.at : undefined;
  const telling = tell ?? tellDefault(help);

  const save = (): void => {
    if (!kind) return;
    const away2 = away ? { label: tidy(label, AWAY_LABEL_MAX) ?? 'Own time', ...(backAt != null ? { backAt } : {}) } : undefined;
    const words = tidy(note, SKY_NOTE_MAX);
    saveSky(raft, { kind, ...(help ? { help } : {}), ...(words ? { note: words } : {}), ...(away2 ? { away: away2 } : {}) }, telling);
    haptics.success();
    close();
  };

  /** The choices open below the fold, so bring them up. */
  const showAway = (): void => {
    requestAnimationFrame(() => awayPart.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }));
  };

  return (
    <Sheet
      open={open} onClose={close} title="Your sky" description={COPY.skySubtitle} size="full"
      footer={(
        <div className="flex gap-2">
          {current ? <Button variant="ghost" onClick={() => { dropSky(raft.me); toast('Clear water. Your sky is down.'); close(); }}>Clear sky</Button> : null}
          <Button className="flex-1" disabled={!kind} onClick={save}>Set sky</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-6">
        <div className="@container">
          <div role="group" aria-label="Weather" className="grid grid-cols-1 gap-2 @min-[17.5rem]:grid-cols-4">
            {WEATHER.map((w) => (
              <button
                key={w.id} type="button" aria-pressed={kind === w.id}
                onClick={touch(() => { setKind(w.id); haptics.tap(); })}
                className={cx(
                  'flex min-h-14 items-center gap-3 rounded-control border-2 px-3 py-2 text-left transition-transform duration-150 ease-squish active:scale-95 motion-reduce:transition-none @min-[17.5rem]:min-h-28 @min-[17.5rem]:flex-col @min-[17.5rem]:gap-1 @min-[17.5rem]:px-1 @min-[17.5rem]:text-center',
                  kind === w.id ? 'border-tone bg-tone-soft' : 'border-transparent bg-surface-2',
                )}
              >
                <SkyGlyph kind={w.id} size={36} />
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{w.name}</span>
                  <span className="block text-xs leading-tight text-ink-2">{w.gloss}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-bold text-ink">What would help? <span className="font-normal text-ink-2">Only if you like</span></h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="What would help?">
            {HELP.map((h) => <Chip key={h.id} selected={help === h.id} onClick={touch(() => setHelp(help === h.id ? undefined : h.id))}>{h.chip}</Chip>)}
          </div>
        </div>

        <TextField label="A few words" optional value={note} onChange={touch(setNote)} maxLength={SKY_NOTE_MAX} />

        <div ref={awayPart} className="flex scroll-mt-2 flex-col gap-3">
          <Switch
            label="I'm off doing my own thing" leading="⛵" value={away} description="Open Water: good for you, and nobody has to wonder."
            onChange={touch((on: boolean) => { setAway(on); if (on && !kind) setKind('sunny'); if (on) showAway(); })}
          />
          {away ? (
            <>
              <div className="flex flex-wrap gap-2" role="group" aria-label="What you're up to">
                {AWAY_PRESETS.map((p) => <Chip key={p} size="sm" selected={label === p} onClick={touch(() => setLabel(label === p ? '' : p))}>{p}</Chip>)}
              </div>
              <TextField label="Or in your words" optional value={label} onChange={touch(setLabel)} maxLength={AWAY_LABEL_MAX} />
              <div className="flex flex-col gap-2">
                <h4 className="font-bold text-ink">Back around</h4>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Back around">
                  {options.map((o) => (
                    <Chip
                      key={o.id} size="sm" selected={back.id === o.id}
                      onClick={touch(() => setBack(o.id === 'pick' ? { id: 'pick', at: picked ? pickedBackAt(at, tz, parseClock(picked) ?? -1) ?? undefined : undefined } : { id: o.id, at: o.at }))}
                    >
                      {o.label}
                    </Chip>
                  ))}
                </div>
                {back.id === 'pick' ? (
                  <TextField
                    label="Time" type="time" value={picked} error={pickBad ? 'Pick a time before 4 in the morning.' : undefined}
                    onChange={touch((v: string) => {
                      setPicked(v);
                      const minutes = parseClock(v);
                      setBack({ id: 'pick', at: minutes == null ? undefined : pickedBackAt(at, tz, minutes) ?? undefined });
                    })}
                  />
                ) : null}
                {backAt != null ? <p className="text-sm text-ink-2">{backAt - at < HOUR ? 'Your sky clears within the hour.' : "Your sky clears when you're back."}</p> : null}
              </div>
            </>
          ) : null}
        </div>

        {partner ? <Switch label={`Tell ${partner.name}`} description="A quiet note. Otherwise it's simply there when they look." value={telling} onChange={setTell} /> : null}
      </div>
    </Sheet>
  );
}
