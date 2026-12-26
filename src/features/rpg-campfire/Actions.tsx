// One useful thing each. Five rows, one seal, and nobody has to wait for anybody.
import { useEffect, useState, type ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { SealedPairPanel } from '@/kits/rpg-ui';
import { ACTIONS } from './camp';
import { ACTION_COPY, t } from './strings';
import type { ActionId, Gain } from './types';
import type { NightView } from './useNight';

const ALONE_AFTER = 20_000;

type Words = Pick<NightView, 'buff' | 'supply'>;
export function gainText(g: Gain, v: Words): string {
  switch (g.k) {
    case 'tether': return t('gain.tether', { n: g.n });
    case 'grit': return t('gain.grit', { n: g.n });
    case 'supply': return t('gain.supply', { n: g.n, item: v.supply(g.id)?.name ?? g.id });
    case 'buff': return t('gain.buff', { item: v.buff(g.id)?.name ?? g.id });
    case 'paws': return t('gain.paws', { n: g.n });
    case 'full': return t('gain.full');
    case 'company': return t('gain.company');
  }
}
const USUAL: Record<ActionId, Gain['k']> = { cook: 'buff', mend: 'buff', scout: 'buff', tinker: 'supply', tale: 'tether' };
/** What this job would do right now, in the words of whatever it gives. */
export function effectLine(action: ActionId, g: Gain, v: Words): string {
  if (g.k === 'company') return t('row.company');
  if (g.k === 'full') return t('row.full');
  if (g.k !== USUAL[action]) return t('row.moved', { gain: gainText(g, v) });
  return g.k === 'buff' ? v.buff(g.id)?.desc ?? t('row.gain', { gain: gainText(g, v) }) : t('row.gain', { gain: gainText(g, v) });
}

export function Badge({ action, big }: { action: ActionId; big?: boolean }) {
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-pill border-2 border-line bg-surface', big ? 'size-18 text-4xl' : 'size-11 text-2xl')} aria-hidden="true">
      {ACTION_COPY[action].icon}
    </span>
  );
}
function Chosen({ action }: { action: ActionId }) {
  return <p className="flex items-center gap-3 font-display text-lg font-semibold"><Badge action={action} />{ACTION_COPY[action].name}</p>;
}

function Row({ action, v, checked, disabled, onPick }: { action: ActionId; v: NightView; checked: boolean; disabled: boolean; onPick(): void }) {
  const { name, line } = ACTION_COPY[action];
  return (
    <label
      data-testid={`job-${action}`}
      className={cx(
        'flex min-h-14 cursor-pointer items-center gap-3 rounded-control border-2 px-3 py-2 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
        checked ? 'border-adventure bg-adventure-soft' : 'border-line bg-surface', disabled && 'cursor-default opacity-60',
      )}
    >
      <input type="radio" name="camp-job" value={action} className="oh-sr" checked={checked} disabled={disabled} onChange={onPick} />
      <Badge action={action} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="font-display text-base font-semibold">{name}</span> <span className="text-sm text-ink-2">{line}</span>
        <span className="block text-sm font-semibold wrap-anywhere">{effectLine(action, v.preview(action), v)}</span>
      </span>
      <span className={cx('grid size-6 shrink-0 place-items-center rounded-pill border-2 text-sm font-bold', checked ? 'border-adventure bg-adventure text-adventure-ink' : 'border-line-strong')} aria-hidden="true">{checked && '✓'}</span>
    </label>
  );
}

export function Actions({ v, again, onDone, onRevealed }: { v: NightView; again: boolean; onDone(): void; onRevealed(): void }) {
  const [choice, setChoice] = useState<ActionId>();
  const mine = v.pick.mine?.locked ? v.pick.mine.payload.action : undefined;
  const { status, bothLocked } = v.pick;
  const partnerHero = v.heroes[v.other].name;
  const blocked = v.waitsForSignal || !v.online;

  // nobody is counted down: the way out simply turns up after a while
  const [alone, setAlone] = useState(false);
  const waiting = Boolean(mine) && !bothLocked && v.partnerHere && !again;
  useEffect(() => {
    setAlone(false);
    if (!waiting) return undefined;
    const timer = setTimeout(() => setAlone(true), ALONE_AFTER);
    return () => clearTimeout(timer);
  }, [waiting]);

  const choose = (): void => {
    if (!choice) return;
    v.act.choose(choice);
    if (again) onDone();
  };
  const rows = (
    <fieldset className="flex flex-col gap-2">
      <legend className="oh-sr">{t('actions.title')}</legend>
      {ACTIONS.map((a) => (
        <Row key={a} action={a} v={v} checked={choice === a} disabled={blocked} onPick={() => { setChoice(a); haptics.tap(); sfx.play('tap'); }} />
      ))}
    </fieldset>
  );
  const seal: ReactNode = (
    <>
      <Button block size="lg" disabled={!choice || blocked} onClick={choose}>{t('actions.seal')}</Button>
      {blocked ? <p role="status" className="text-center text-sm font-semibold text-ink-2">{t('actions.offline')}</p>
        : !choice && <p className="text-center text-sm text-ink-2">{t('actions.hint')}</p>}
    </>
  );
  const head = (
    <header>
      <h2 className="font-display text-xl leading-tight font-semibold">{t(again ? 'actions.again' : 'actions.title')}</h2>
      <p className="text-sm text-ink-2">{t(again ? 'actions.again.sub' : 'actions.sub')}</p>
    </header>
  );

  // somebody is at the other side of the fire, or their pick is already under its lid
  if (!again && (v.partnerHere || v.pick.theirsLocked) && !v.fray) {
    return (
      <section className="flex flex-col gap-3" data-testid="stage-actions">
        {head}
        <SealedPairPanel
          state={status} partnerName={partnerHero} what="pick" revealStyle="kettle" revealKey={`pick.${v.runId}`} partnerActive={v.partnerHere} offline={!v.online}
          mine={mine ? <Chosen action={mine} /> : rows} theirs={v.pick.theirs && <Chosen action={v.pick.theirs.action} />} onRevealed={onRevealed}
          onUnseal={mine && !v.camp ? v.act.unchoose : undefined}
          footer={bothLocked ? undefined : mine ? alone && <Button block variant="ghost" onClick={() => v.act.settle()}>{t('actions.alone', { hero: partnerHero })}</Button> : seal}
        />
      </section>
    );
  }
  return (
    <section className="flex flex-col gap-3" data-testid="stage-actions">
      {head}
      {mine && !again
        ? <div className="flex flex-col items-center gap-2 py-6" role="status"><Chosen action={mine} /><p className="text-ink-2">{t(blocked ? 'actions.offline' : 'actions.settling')}</p></div>
        : <>{rows}{seal}</>}
    </section>
  );
}
