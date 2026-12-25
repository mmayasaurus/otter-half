// "I saw that" and the care currents (spec 3.7, 4.7).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { usePeople } from '../ctx';
import { CARE_CURRENTS, CARE_CURRENT_IDS } from '../content/careCurrents';
import { COPY } from '../content/copy';
import { canHandoff, handoff } from '../handoff';
import { memberTag, refKey } from '../ids';
import { background, local } from '../platform';
import { giveThanks, setStampCurrent, takeBackStamp, useThanks } from '../thanks';
import type { CareCurrent, MemberId, ThanksView, UsRef } from '../types';

const ACTIONS_MS = 4000;

/** Pick how the care arrived, or nothing: choosing the current one again clears it. */
export function CurrentChips({ value, onChange }: { value?: CareCurrent; onChange(v?: CareCurrent): void }): ReactElement {
  return (
    <div role="group" aria-label="How did it land?" className="flex flex-wrap gap-x-1.5">
      {CARE_CURRENT_IDS.map((id) => {
        const c = CARE_CURRENTS[id];
        const on = id === value;
        return (
          <button key={id} type="button" className="group inline-flex min-h-11 items-center" aria-pressed={on} aria-label={`${c.label}: you ${c.feeling}`} onClick={() => onChange(on ? undefined : id)}>
            <span className={cx(
              'inline-flex min-h-9 items-center gap-1.5 rounded-pill border-2 px-3 text-sm font-bold transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none',
              on ? 'border-tone bg-tone-soft text-ink' : 'border-line bg-surface text-ink-2',
            )}>
              <span aria-hidden="true">{c.emoji}</span>
              {c.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const pill = 'inline-flex min-h-9 items-center gap-1.5 rounded-pill px-3 text-sm font-bold';

export function ThanksStamp({ about, to, compact = false }: { about: UsRef; to: MemberId; compact?: boolean }): ReactElement {
  const { me, partner } = usePeople();
  const stamps = useThanks({ about, kind: 'stamp', to });
  if (!partner || (to !== me.id && to !== partner.id)) return <></>;
  if (to === me.id) {
    const stamp = stamps.find((s) => s.from === partner.id);
    return stamp ? <SeenBadge stamp={stamp} name={partner.name} compact={compact} /> : <></>;
  }
  return <GiveStamp about={about} to={to} compact={compact} stamp={stamps.find((s) => s.from === me.id)} />;
}

/** On the phone of whoever did the thing. It glints the first time it is seen on this phone. */
function SeenBadge({ stamp, name, compact }: { stamp: ThanksView; name: string; compact: boolean }): ReactElement {
  const { me } = usePeople();
  const tag = memberTag(me.id);
  const [glint] = useState(() => local.get<number>('stampGlint', tag, 0) < stamp.at);
  useEffect(() => {
    if (local.get<number>('stampGlint', tag, 0) < stamp.at) local.set('stampGlint', tag, stamp.at);
  }, [stamp.at, tag]);
  const current = stamp.current ? CARE_CURRENTS[stamp.current] : undefined;
  return (
    <span className={cx(pill, 'max-w-full bg-cove-soft text-ink', glint && 'uck-glint', compact && 'min-h-7 px-2.5 text-[0.8125rem]')}>
      <span aria-hidden="true">👀</span>
      <span className="min-w-0 truncate">{name} saw that</span>
      {current ? <span role="img" aria-label={current.label}>{current.emoji}</span> : null}
    </span>
  );
}

function GiveStamp({ about, to, compact, stamp }: { about: UsRef; to: MemberId; compact: boolean; stamp: ThanksView | undefined }): ReactElement {
  // 'fresh' is the four seconds after stamping; 'open' is a later tap, which stays until dismissed.
  const [actions, setActions] = useState<'none' | 'fresh' | 'open'>('none');
  const [choosing, setChoosing] = useState(false);
  const [swept, setSwept] = useState(false);
  const key = refKey(about);
  useEffect(() => {
    if (actions !== 'fresh' || choosing) return;
    const timer = setTimeout(() => setActions('none'), ACTIONS_MS);
    return () => clearTimeout(timer);
  }, [actions, choosing]);
  const previous = useRef(key);
  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    setActions('none');
    setChoosing(false);
    setSwept(false);
  }, [key]);

  if (!stamp) {
    return (
      <button
        type="button"
        className="group inline-flex min-h-11 min-w-11 items-center justify-center"
        aria-label={compact ? COPY.stampIdle : undefined}
        onClick={() => {
          setSwept(true);
          setActions('fresh');
          sfx.play('place');
          haptics.tap();
          background('stamping', giveThanks({ kind: 'stamp', to, about }));
        }}
      >
        <span className={cx(pill, 'border border-line-strong/60 bg-surface text-ink-2 transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none')}>
          <span aria-hidden="true">👀</span>
          {compact ? null : COPY.stampIdle}
        </span>
      </button>
    );
  }

  const act = 'inline-flex min-h-11 items-center px-2 text-sm font-bold text-primary underline-offset-4 hover:underline';
  const current = stamp.current ? CARE_CURRENTS[stamp.current] : undefined;
  const close = (): void => {
    setActions('none');
    setChoosing(false);
  };
  return (
    <span className="inline-flex max-w-full flex-col">
      <span className="flex flex-wrap items-center gap-x-1">
        <button type="button" className="group inline-flex min-h-11 items-center" aria-expanded={actions !== 'none'} aria-label={compact ? COPY.stampDone : undefined} onClick={() => (actions === 'none' ? setActions('open') : close())}>
          <span className={cx(pill, 'bg-cove-soft text-ink', swept && 'uck-sweep')}>
            <span aria-hidden="true">👀</span>
            <span>{compact ? 'Seen' : COPY.stampDone}</span>
            {current ? <span role="img" aria-label={current.label}>{current.emoji}</span> : null}
          </span>
        </button>
        {actions !== 'none' ? (
          <span className="flex flex-wrap items-center uck-rise">
            <button type="button" className={act} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{current ? 'Change the current' : 'Add a current'}</button>
            {canHandoff('us-jar', 'new-thanks') ? (
              <button type="button" className={act} onClick={() => handoff({ to: 'us-jar', action: 'new-thanks', draft: { to, about, ...(stamp.current ? { current: stamp.current } : {}) } })}>Say more</button>
            ) : null}
            {actions === 'open' ? (
              <button
                type="button"
                className={act}
                onClick={() => {
                  close();
                  setSwept(false);
                  background('taking a stamp back', takeBackStamp(about));
                }}
              >
                Take it back
              </button>
            ) : null}
          </span>
        ) : null}
      </span>
      {choosing && actions !== 'none' ? (
        <CurrentChips
          value={stamp.current}
          onChange={(c) => {
            background('adding a current', setStampCurrent(about, c));
            close();
          }}
        />
      ) : null}
    </span>
  );
}
