// The setup sheet of Lantern Hour: three small things, when the evening starts, and whether the scene dims.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { Button, Chip, IconButton, Select, Sheet, Switch, promptDialog, toast } from '@/core/ui';
import { LANTERN } from '../constants';
import { LANTERN_ITEMS, SETUP_COPY } from '../content/lantern';
import { lanternItem, refKey, useLanternPrefs } from '../data/prefs';
import type { ItemTrio, LanternItemRef } from '../data/prefs';
import { useRitual } from '../ritual';
import { clockLabel } from './shared';

const TIMES = Array.from({ length: 96 }, (_, i) => ({ value: String(i * 15), label: clockLabel(Math.floor(i / 4), (i % 4) * 15) }));
const DEFAULT_AT = { h: 21, m: 30 };

export function LanternSetup({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  return open ? <SetupSheet onClose={onClose} /> : null;
}

function SetupSheet({ onClose }: { onClose(): void }): ReactNode {
  const { partner } = useRitual();
  const [prefs, setPrefs] = useLanternPrefs();
  const [chosen, setChosen] = useState<LanternItemRef[]>(prefs.items);
  const [lightAt, setLightAt] = useState(prefs.lightAt);
  const [dimScene, setDim] = useState(prefs.dimScene);
  const [shown, setShown] = useState(true);
  const keys = chosen.map(refKey);

  const toggle = (ref: LanternItemRef): void => {
    if (keys.includes(refKey(ref))) setChosen(chosen.filter((r) => refKey(r) !== refKey(ref)));
    else if (chosen.length >= 3) toast(SETUP_COPY.tooMany, { key: 'pet-rituals:three' });
    else setChosen([...chosen, ref]);
  };
  const addOwn = async (): Promise<void> => {
    if (chosen.length >= 3) { toast(SETUP_COPY.tooMany, { key: 'pet-rituals:three' }); return; }
    const words = await promptDialog({ title: SETUP_COPY.ownTitle, label: SETUP_COPY.ownLabel, placeholder: SETUP_COPY.ownHint, maxLength: LANTERN.customMax });
    const custom = words?.replace(/\s+/g, ' ').trim();
    if (custom) setChosen((now) => (now.length < 3 && !now.some((r) => refKey(r) === refKey({ custom })) ? [...now, { custom }] : now));
  };
  const move = (i: number, by: -1 | 1): void => {
    const next = [...chosen];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setChosen(next);
  };
  const close = (): void => { setShown(false); onClose(); };
  const save = (): void => { setPrefs({ setupDone: true, items: chosen as ItemTrio, lightAt, dimScene }); close(); };

  const missing = 3 - chosen.length;
  return (
    <Sheet open={shown} onClose={close} title={SETUP_COPY.title}
      footer={<Button block size="lg" disabled={missing > 0} onClick={save}>{missing > 0 ? SETUP_COPY.need(missing) : SETUP_COPY.done}</Button>}>
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3" aria-label={SETUP_COPY.pick}>
          <h3 className="font-display text-lg text-ink">{SETUP_COPY.pick}</h3>
          <div className="flex flex-wrap gap-2">
            {LANTERN_ITEMS.map((item) => <Chip key={item.id} icon={item.icon} selected={keys.includes(item.id)} onClick={() => toggle({ id: item.id })}>{item.label}</Chip>)}
            {chosen.filter((r) => 'custom' in r).map((r) => <Chip key={refKey(r)} icon={lanternItem(r).icon} selected onClick={() => toggle(r)}>{lanternItem(r).label}</Chip>)}
            <Chip icon={Plus} onClick={() => void addOwn()}>{SETUP_COPY.own.replace(/^\+ /, '')}</Chip>
          </div>
        </section>
        {chosen.length > 0 && (
          <section className="flex flex-col gap-2" aria-label={SETUP_COPY.chosen}>
            <h3 className="font-display text-lg text-ink">{SETUP_COPY.chosen}</h3>
            <ol className="flex flex-col gap-2">
              {chosen.map((ref, i) => {
                const { label, icon } = lanternItem(ref);
                return (
                  <li key={refKey(ref)} className="flex min-h-12 flex-wrap items-center gap-x-2 rounded-card border border-line bg-surface py-0.5 pl-3">
                    <span aria-hidden="true">{icon}</span>
                    <span className="min-w-0 flex-1 basis-32 break-words text-ink">{label}</span>
                    <span className="ml-auto flex">
                      <IconButton label={SETUP_COPY.up(label)} icon={ArrowUp} disabled={i === 0} onClick={() => move(i, -1)} />
                      <IconButton label={SETUP_COPY.down(label)} icon={ArrowDown} disabled={i === chosen.length - 1} onClick={() => move(i, 1)} />
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <section className="flex flex-col gap-3">
          <h3 className="font-display text-lg text-ink">{SETUP_COPY.when}</h3>
          <Switch label={SETUP_COPY.offer} value={lightAt !== null} onChange={(on) => setLightAt(on ? prefs.lightAt ?? DEFAULT_AT : null)} />
          {lightAt && (
            <Select label={SETUP_COPY.time} options={TIMES} value={String(Math.round((lightAt.h * 60 + lightAt.m) / 15) * 15 % 1440)}
              onChange={(v) => setLightAt({ h: Math.floor(Number(v) / 60), m: Number(v) % 60 })} />
          )}
          <p className="text-sm text-ink-2">{SETUP_COPY.onlyHere(partner?.name ?? null)}</p>
        </section>
        <Switch label={SETUP_COPY.dim} value={dimScene} onChange={setDim} />
      </div>
    </Sheet>
  );
}
