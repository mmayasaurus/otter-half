// Home: today's crate, the other six, and (from the third day) a row about the Raft key.
import { type ReactElement } from 'react';
import { KeyRound } from 'lucide-react';
import { dateLabel } from '@/core/copy';
import { Button, Card } from '@/core/ui';
import { CrateArt } from '../art/things';
import { crateDef } from '../content/crates';
import { useCrew, useMine } from '../hooks';
import { nextReadyDay } from '../logic/journey';
import { useEnv } from '../ports';
import { CrateButton, useCrateSheet } from '../screens/Crates';
import { t } from '../strings';
import { useHomeState, type HomeState } from './state';

function KeyRow(): ReactElement {
  const env = useEnv();
  const { patch } = useMine();
  return (
    <div data-key-banner>
      <p className="flex gap-3 text-ink"><KeyRound className="mt-0.5 shrink-0 text-shell" size={22} aria-hidden="true" />{t('key.banner')}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => env.nav.go('/welcome/raft-key')}>{t('key.banner.btn')}</Button>
        <Button size="sm" variant="ghost" onClick={() => void patch({ hidden: { keyBanner: true } })}>Not now</Button>
      </div>
    </div>
  );
}

/** The banner as its own slim card, once the crates are gone. */
export function KeyBannerCard(): ReactElement | null {
  const state = useHomeState();
  if (!state?.banner || state.crates !== 'hidden') return null;
  return <Card><KeyRow /></Card>;
}

function Line({ state }: { state: HomeState }): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const { crates, journeyDay } = state.journey;
  switch (state.crates) {
    case 'day-zero': return <p className="text-ink-2">{t('home.crates.zero')}</p>;
    case 'today-done': return <p className="text-ink-2">{t('home.crates.done')}</p>;
    case 'all-open': return <p className="text-ink">{t('home.crates.all')}</p>;
    case 'caught-up': {
      const day = nextReadyDay(crates, crew?.me.id ?? '');
      return day === undefined ? null : <p className="text-ink-2">{t('home.crates.next', { date: dateLabel(env.days.add(env.days.today(), day - journeyDay), 'soft') })}</p>;
    }
    default: return null;
  }
}

export function CratesCard(): ReactElement | null {
  const env = useEnv();
  const state = useHomeState();
  const { show, element } = useCrateSheet();
  if (!state) return null;
  if (state.crates === 'hidden') return <><KeyBannerCard />{element}</>;
  const { crates } = state.journey;
  const today = state.crates === 'spotlight' ? crates.find((c) => c.spotlight) : undefined;
  const def = today && crateDef(today.id);
  return (
    <Card data-crates={state.crates}>
      <div className="-mt-1 flex items-center justify-between gap-2">
        <h2 className="text-lg text-ink">{t('home.crates')}</h2>
        <Button size="sm" variant="ghost" onClick={() => env.nav.go('/welcome/crates')}>{t('home.crates.see')}</Button>
      </div>
      {today && def ? (
        <div className="mt-1 flex items-center gap-4">
          <CrateArt emblem={def.emblem} size={96} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink-2">{t('home.crates.day', { n: today.day })}</p>
            <p className="font-display text-xl leading-tight text-ink">{def.title}</p>
            <Button className="mt-2" size="sm" onClick={() => show(today.id)}>{t('home.crates.btn')}</Button>
          </div>
        </div>
      ) : <div className="mt-1"><Line state={state} /></div>}
      {state.crates !== 'all-open' && (
        <div className="-mx-1 mt-3 grid grid-cols-7">
          {crates.map((c) => <div key={c.id} className={`flex justify-center ${c.spotlight ? 'hidden' : ''}`}><CrateButton crate={c} size={36} onClick={() => show(c.id)} /></div>)}
        </div>
      )}
      {state.banner && <div className="mt-4 border-t border-line pt-4"><KeyRow /></div>}
      {element}
    </Card>
  );
}
