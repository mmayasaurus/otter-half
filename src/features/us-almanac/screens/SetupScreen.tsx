// Three small questions the first time, each of them skippable (spec 3.14, 4.13).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { deviceZone } from '@/core/services';
import { Button, cx, OtterAvatar, Screen, Stack, Switch, TextField, toast } from '@/core/ui';
import { ProfileSheet, useTogetherProfile, useUs, type TogetherProfile } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useJustShown, useSaveSince, useSinceNote } from '../hooks';
import { JarDayChips } from '../parts/TogetherSettings';
import { SinceField } from '../parts/SinceSheet';
import { useApart } from '../parts/PlacesCard';
import { cityOf } from '../places';
import { sinceProblem } from '../since';
import { longDay } from '../words';

const T = COPY.setup;
const STEPS = 3;

export function SetupScreen({ onOver }: { onOver(): void }): ReactElement {
  const nav = useNav();
  const [step, setStep] = useState(0);

  // Leaving by any door counts as done: setup never comes back by itself.
  const here = useRef(false);
  const told = useRef(false);
  const end = useRef<() => void>(() => undefined);
  end.current = () => {
    if (told.current) return;
    told.current = true;
    onOver();
  };
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      // Development mounts twice in a row; that is not leaving.
      setTimeout(() => {
        if (!here.current) end.current();
      }, 0);
    };
  }, []);

  const leave = (): void => {
    end.current();
    nav.go('/', { replace: true });
  };
  const next = (): void => {
    if (step < STEPS - 1) return setStep(step + 1);
    toast(T.toast, { icon: '🦦' });
    leave();
  };

  const props = { onNext: next, notNow: leave, step };
  if (step === 0) return <SinceStep {...props} />;
  return step === 1 ? <PlacesStep {...props} /> : <JarStep {...props} />;
}

interface StepProps {
  step: number;
  onNext(): void;
  notNow(): void;
}

function Frame({ step, notNow, onNext, title, primary, onPrimary, disabled, children }: StepProps & {
  title: string; primary: string; onPrimary(): void; disabled?: boolean; children: ReactElement | ReactElement[];
}): ReactElement {
  const { me } = useUs();
  const heading = useRef<HTMLHeadingElement>(null);
  const justShown = useJustShown();
  const unhurried = (run: () => void) => (): void => {
    if (!justShown()) run();
  };
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <Screen
      title={T.title}
      back={notNow}
      actions={<Button size="sm" variant="ghost" onClick={notNow}>{T.notNow}</Button>}
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Button variant="ghost" onClick={unhurried(onNext)}>{T.skip}</Button>
          <Button onClick={unhurried(onPrimary)} disabled={disabled}>{primary}</Button>
        </div>
      }
    >
      <Stack gap={6} className="mx-auto w-full max-w-[30rem] pt-2">
        <div className="flex justify-center gap-2" role="img" aria-label={`Step ${step + 1} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => <span key={i} className={cx('h-2 rounded-pill motion-safe:transition-all', i === step ? 'w-6 bg-tone' : 'w-2 bg-line-strong')} />)}
        </div>
        <div className="flex flex-col items-center gap-3 text-center">
          <OtterAvatar look={me.otter} size={112} mood={step === 0 ? 'love' : step === 1 ? 'happy' : 'excited'} />
          <h2 ref={heading} tabIndex={-1} className="text-balance font-display text-2xl font-semibold leading-tight text-ink outline-none">{title}</h2>
        </div>
        {children}
      </Stack>
    </Screen>
  );
}

function SinceStep(props: StepProps): ReactElement {
  const { me, partner, profile, today } = useUs();
  const save = useSaveSince();
  const [note] = useSinceNote();
  const stored = profile.togetherSince;
  const [value, setValue] = useState('');
  const [changing, setChanging] = useState(false);
  if (stored && !changing) {
    const who = note?.to !== stored ? null : note.by === me.id ? 'You' : note.by === partner?.id ? partner?.name : null;
    return (
      <Frame {...props} title={who ? `${who} ${who === 'You' ? 'said' : 'says'} you two began on ${longDay(stored)}.` : `You two began on ${longDay(stored)}.`} primary={T.looksRight} onPrimary={props.onNext}>
        <div className="flex justify-center">
          <Button
            variant="secondary"
            onClick={() => {
              setValue(stored);
              setChanging(true);
            }}
          >
            {T.changeIt}
          </Button>
        </div>
      </Frame>
    );
  }
  return (
    <Frame
      {...props}
      title={COPY.counter.emptyTitle}
      primary={T.thatsTheDay}
      disabled={sinceProblem(value, today) !== null}
      onPrimary={() => {
        save(value);
        props.onNext();
      }}
    >
      <SinceField value={value} onChange={setValue} today={today} hint={COPY.counter.emptyBody} />
    </Frame>
  );
}

function PlacesStep(props: StepProps): ReactElement {
  const { me, profile } = useUs();
  const [, patch] = useTogetherProfile();
  const [apart, setApart] = useApart();
  const [zone, setZone] = useState(false);
  const mine = profile.places[me.id];
  const [label, setLabel] = useState(mine?.label ?? '');
  return (
    <Frame
      {...props}
      title={T.placeTitle}
      primary={T.next}
      onPrimary={() => {
        const typed = label.trim();
        if (typed && typed !== mine?.label) patch({ places: { [me.id]: { label: typed } } });
        props.onNext();
      }}
    >
      <TextField label={T.placeName} value={label} onChange={setLabel} maxLength={40} placeholder={T.placeHint} hint={T.placeHelper} autoComplete="off" optional />
      <p className="flex items-center justify-between gap-2 rounded-control bg-surface-2 py-1 pl-4 pr-2 text-ink-2">
        <span>On <strong className="text-ink">{cityOf(mine?.tz ?? deviceZone())}</strong> time</span>
        <Button size="sm" variant="ghost" onClick={() => setZone(true)}>Change</Button>
      </p>
      <Switch label={COPY.places.apart} description={COPY.places.apartHelper} value={apart} onChange={setApart} />
      <ProfileSheet open={zone} onClose={() => setZone(false)} focus="places" />
    </Frame>
  );
}

function JarStep(props: StepProps): ReactElement {
  const { profile } = useUs();
  const [, patch] = useTogetherProfile();
  const [day, setDay] = useState<TogetherProfile['jarDay']>(profile.jarDay);
  return (
    <Frame
      {...props}
      title={T.jarTitle}
      primary={T.done}
      onPrimary={() => {
        if (day !== profile.jarDay) patch({ jarDay: day });
        props.onNext();
      }}
    >
      <JarDayChips value={day} onChange={setDay} hint={T.jarHelper} />
    </Frame>
  );
}
