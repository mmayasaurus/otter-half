// The Date Jar: set up, order, wait, result. The body follows drawPhase() (spec 3.6, 4.8).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { usePresence } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { toast } from '@/core/ui';
import { useDates } from '../context';
import { SETTING, shake } from '../store';
import { DEFAULT_FILTERS, type DrawDoc, type JarFilters, type Row } from '../types';
import '../dates.css';
import { JarOrder } from './JarOrder';
import { JarResult } from './JarResult';
import { JarSetup } from './JarSetup';

export type Shake = (filters: JarFilters, from?: { draw: Row<DrawDoc>; ordering: boolean }) => boolean;

export function usePartnerHere(): boolean {
  return usePresence().at?.startsWith('/f/us-dates') === true;
}

export function Jar(): ReactElement {
  const { current, draws, pile, deck, bm, profile } = useDates();
  const [saved, setSaved] = useMySetting<Partial<JarFilters>>(SETTING.jarFilters, {});
  const [apart, setApart] = useState<boolean | null>(null);
  const filters: JarFilters = { ...DEFAULT_FILTERS, ...saved, apart: apart ?? profile.apartMode };
  const setFilters = (next: JarFilters): void => {
    setApart(next.apart);
    void setSaved(next);
  };
  // From a result one can go back to the controls without losing it.
  const [settingUp, setSettingUp] = useState<string | null>(null);
  const [shelved, setShelved] = useState(false);

  const myNoes = useMemo(() => new Set(Object.keys(bm.myVotes).filter((id) => bm.myVotes[id] === 'no')), [bm.myVotes]);
  const mine = useRef(new Set<string>()); // draws I closed or made: nothing to be told about those
  const doShake: Shake = (f, from) => {
    if (from) mine.current.add(from.draw.id);
    const id = shake({ filters: f, pile: pile.map((r) => r.card), deck, myNoes }, from);
    if (!id) return false;
    mine.current.add(id);
    setSettingUp(null);
    setShelved(false);
    return true;
  };

  // What my partner did to the jar while I was looking at it.
  const seen = useRef<{ id: string; ordering: boolean } | null>(null);
  useEffect(() => {
    const was = seen.current;
    seen.current = current ? { id: current.draw.id, ordering: current.phase.phase === 'ordering' } : null;
    if (!was?.ordering || was.id === current?.draw.id || mine.current.has(was.id)) return;
    const before = draws.find((x) => x.id === was.id);
    if (before?.closedReason === 'shelved') setShelved(true);
    if (before?.closedReason === 'reshaken') {
      setShelved(false);
      toast('The jar got another shake. Fresh three!', { icon: '🫙', key: 'us-dates-reshake' });
    }
  }, [current, draws]);

  const phase = current?.phase.phase;
  if (current && phase === 'ordering') return <JarOrder key={current.draw.id} current={current} shake={doShake} onShelve={() => mine.current.add(current.draw.id)} />;
  if (current && (phase === 'picked' || phase === 'no-overlap') && settingUp !== current.draw.id) {
    return <JarResult key={current.draw.id} current={current} shake={doShake} onSetUp={() => setSettingUp(current.draw.id)} />;
  }
  return <JarSetup filters={filters} onFilters={setFilters} shake={doShake} shelved={shelved} last={current} onBack={current ? () => setSettingUp(null) : undefined} />;
}
