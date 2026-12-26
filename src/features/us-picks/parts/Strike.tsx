// Strike-out (spec 3.3, 4.7): one lists, the other cuts a few loose, the first has the last word.
import { useState, type ReactElement } from 'react';
import { Check } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Stack, cx, toast } from '@/core/ui';
import { WaveButton } from '@/kits/us-common-kit';
import { STRIKE, capital, fill, inWords } from '../copy';
import { pickRef, saveSlip } from '../data';
import { useSlip, useWorld } from '../hooks';
import { chosen, countOn, toOption, trimPool, type Chip } from '../logic/form';
import { strikesAllowed, survivors } from '../logic/pick';
import type { OptId, Pick } from '../types';
import { useAct } from '../useAct';
import { OptionField } from './OptionField';
import { SeeSaw } from './SeeSaw';

/** A place to wait that is never a dead end: one way forward, and a wave. */
export function Elsewhere({ pick, line, way, busy, onWay, children }: {
  pick: Pick; line: string; way: string; busy: boolean; onWay(): void; children?: React.ReactNode;
}): ReactElement {
  return (
    <Stack gap={5}>
      <div className="grid justify-items-center gap-3 pt-4 text-center">
        <SeeSaw tipped="me" mood="calm" />
        <p className="font-display text-2xl font-semibold text-balance">{line}</p>
        <p className="text-ink-2">Nothing more to do here. If it can't keep, there's a way on.</p>
      </div>
      {children}
      <div className="grid gap-2">
        <Button block variant="secondary" loading={busy} onClick={onWay}>{way}</Button>
        <div className="flex justify-center"><WaveButton about={pickRef(pick)} presets={['paw-tap']} variant="ghost" /></div>
      </div>
    </Stack>
  );
}

export function ListStage({ pick }: { pick: Pick }): ReactElement {
  const { me, partner, cards } = useWorld();
  const { busy, run } = useAct(pick.id);
  const [pool, setPool] = useState<Chip[]>([]);
  if (pick.strike?.lister !== me.id) {
    return <Elsewhere pick={pick} line={`${partner?.name ?? 'Your partner'} is making the list.`} way="I'll list instead" busy={busy} onWay={() => void run({ type: 'swap-roles' })} />;
  }
  const n = countOn(pool);
  return (
    <Stack gap={4}>
      <div className="text-center">
        <h2 className="font-display text-2xl font-semibold text-balance">{pick.by === me.id ? 'Your shortlist' : `${partner?.name} wants your shortlist`}</h2>
        <p className="mt-1 text-ink-2">Pick up to five. {partner?.name} strikes, then you choose.</p>
      </div>
      <OptionField pool={pool} setPool={setPool} handSize={5} />
      {n > 5 && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2"><span>Needs 3 to 5. You have {n}.</span><Button size="sm" variant="secondary" onClick={() => setPool(trimPool(pool, 5))}>Trim to 5</Button></div>}
      {n < 3 && <p className="text-center text-sm text-ink-2">Three at least, so there is something to strike.</p>}
      <Button block size="lg" disabled={n < 3 || n > 5} loading={busy} onClick={() => void run({ type: 'list', options: chosen(pool).map((c) => toOption(c, cards)) })}>Send for striking</Button>
    </Stack>
  );
}

export function StrikeStage({ pick }: { pick: Pick }): ReactElement {
  const { me, partner } = useWorld();
  const { slip } = useSlip(pick.id);
  const { busy, run } = useAct(pick.id);
  const [picked, setPicked] = useState<OptId[] | null>(null);
  const most = strikesAllowed(pick.order.length);
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  if (pick.strike?.striker !== me.id) {
    return (
      <Elsewhere pick={pick} line={fill(STRIKE.theirs, { name: partner?.name ?? 'your partner' })} way="Let the tide strike" busy={busy}
        onWay={() => void run({ type: 'tide-strike' }).then((o) => {
          if (o !== 'won') return;
          sfx.play('splash');
          haptics.medium();
        })}>
        <ul className="grid gap-2" aria-label="Options">{pick.order.map((id) => <li key={id} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 font-bold"><span aria-hidden="true">{pick.options[id]?.emoji ?? '•'}</span>{title(id)}</li>)}</ul>
      </Elsewhere>
    );
  }
  const cut = picked ?? (slip?.held ?? []).filter((id) => pick.order.includes(id)).slice(0, most);
  const toggle = (id: OptId): void => {
    if (cut.includes(id)) {
      sfx.play('slide', { volume: 0.5 });
      haptics.tap();
      return setPicked(cut.filter((x) => x !== id));
    }
    if (cut.length >= most) return void toast(`Up to ${inWords(most)}. Haul one back first.`, { icon: '🪢', key: 'us-picks.strikes' });
    sfx.play('whoosh', { volume: 0.6 });
    haptics.light();
    setPicked([...cut, id]);
  };
  return (
    <Stack gap={4}>
      <div className="text-center">
        <h2 className="font-display text-2xl font-semibold text-balance">{most === 1 ? STRIKE.inviteOne : fill(STRIKE.invite, { k: inWords(most) })}</h2>
        <p className="mt-1 text-ink-2">Then {partner?.name} chooses from what's left.</p>
      </div>
      <div className="up-rope">
        {pick.order.map((id) => {
          const off = cut.includes(id);
          return (
            <button key={id} type="button" className="up-buoy" aria-pressed={off} data-cut={off || undefined} onClick={() => toggle(id)} aria-label={`Strike ${title(id)}`}>
              <span className="text-3xl leading-none" aria-hidden="true">{pick.options[id]?.emoji ?? '🛟'}</span>
              <span className="min-w-0 flex-1">
                <span className={cx('block font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]', off && 'line-through decoration-2')}>{title(id)}</span>
                <span className="block text-sm text-ink-2">{off ? STRIKE.gone : pick.options[id]?.hint}</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-ink-2" aria-hidden="true">{off ? 'Haul back' : 'Cut loose'}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" role="status">{cut.length ? `Struck out: ${cut.map(title).join(', ')}.` : 'Nothing struck out.'}</p>
      <p className="text-center text-sm font-semibold text-ink-2">Up to {inWords(most)}</p>
      <Button block size="lg" loading={busy} onClick={() => void run({ type: 'strike', ids: cut }, { keep: () => saveSlip(pick.id, me.id, { held: cut }) }).then((o) => {
        if (o !== 'won') return;
        sfx.play('splash');
        if (slip?.held) saveSlip(pick.id, me.id, { held: null });
      })}>{cut.length === 0 ? STRIKE.keepAll : `Send ${inWords(cut.length)} out to sea`}</Button>
    </Stack>
  );
}

export function ChooseStage({ pick }: { pick: Pick }): ReactElement {
  const { me, partner } = useWorld();
  const { slip } = useSlip(pick.id);
  const { busy, run } = useAct(pick.id);
  const left = survivors(pick);
  const [picked, setPicked] = useState<OptId>();
  const [justNow] = useState(() => now() - pick.movedAt < 6_000);
  const held = slip?.held?.[0];
  const lifted = picked ?? (held && left.includes(held) ? held : undefined);
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  const name = partner?.name ?? 'your partner';
  const struck = pick.strike?.struck ?? [];
  const gone = struck.length > 0 && (
    <div className="rounded-card border-2 border-dashed border-line p-3">
      <p className="text-sm font-bold text-ink-2">{STRIKE.gone}{pick.strike?.struckBy === 'tide' ? ', by the tide' : ''}</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">{struck.map((id) => <li key={id}><span aria-hidden="true">{pick.options[id]?.emoji} </span><s>{title(id)}</s></li>)}</ul>
    </div>
  );
  const wash = pick.strike?.struckBy === 'tide' && justNow && <span className="up-wash" aria-hidden="true" />;
  if (pick.strike?.lister !== me.id) {
    return (
      <Elsewhere pick={pick} line={`Down to ${inWords(left.length)}. ${name} has the last word.`} way="Let the tide choose" busy={busy} onWay={() => void run({ type: 'tide-choose' })}>
        <div className="relative grid gap-3 overflow-hidden">
          <ul className="grid gap-2" aria-label="Still in">{left.map((id) => <li key={id} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 font-bold"><span aria-hidden="true">{pick.options[id]?.emoji ?? '•'}</span>{title(id)}</li>)}</ul>
          {gone}{wash}
        </div>
      </Elsewhere>
    );
  }
  return (
    <Stack gap={4}>
      <div className="text-center"><h2 className="font-display text-3xl font-semibold">Yours to choose</h2><p className="mt-1 text-ink-2">{struck.length === 0 ? `All fine by ${name}.` : `${capital(inWords(left.length))} still afloat.`}</p></div>
      <div className="relative grid gap-3 overflow-hidden p-1" role="radiogroup" aria-label="Still in">
        {left.map((id) => {
          const on = lifted === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={on} onClick={() => { sfx.play('pop', { volume: 0.6 }); haptics.tap(); setPicked(id); }}
              className={cx('flex min-h-24 items-center gap-4 rounded-card border-2 px-4 py-4 text-left transition-transform duration-300 ease-squish', on ? '-translate-y-1 border-primary bg-primary-soft shadow-pop' : 'border-line bg-surface shadow-card')}>
              <span className="text-5xl leading-none" aria-hidden="true">{pick.options[id]?.emoji ?? pick.emoji}</span>
              <span className="min-w-0 flex-1"><span className="block font-display text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{title(id)}</span>{pick.options[id]?.hint && <span className="block text-ink-2">{pick.options[id].hint}</span>}</span>
              {on && <Check size={26} strokeWidth={3} aria-hidden="true" className="shrink-0 text-primary" />}
            </button>
          );
        })}
        {wash}
      </div>
      {gone}
      <Button block size="lg" disabled={!lifted} loading={busy} onClick={() => void run({ type: 'choose', id: lifted! }, { keep: () => saveSlip(pick.id, me.id, { held: [lifted!] }) })}>That's the one</Button>
    </Stack>
  );
}
