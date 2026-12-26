// Tandem home: three rituals, and whatever is waiting for me.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Check, Settings } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, IconButton, Screen, toast } from '@/core/ui';
import { completeCareItem, nightKey, useRaftUp, useToday } from '@/kits/pet-cove-kit';
import { FloatBackdrop, Otter, OtterPair } from '@/kits/pet-otter-kit';
import { MODULE } from '../constants';
import { BREATH_COPY } from '../content/breath';
import { LANTERN_COPY } from '../content/lantern';
import { HOME_COPY, RAFT_COPY } from '../content/raft';
import { useEchoes } from '../data/echoes';
import { dropLine } from '../data/line';
import { useHeard, useLanternPrefs, useNightRecord } from '../data/prefs';
import { warn } from '../data/warn';
import { isLanternTime, isLit, tonight } from '../logic/lantern';
import { lastNight, minutesOfDay, timeOfDay } from '../logic/night';
import { useRitual } from '../ritual';
import { SettingsSheet } from './Settings';
import { PendingNote, useKelp } from './shared';

function MorningLine(): ReactNode {
  const { toastCare } = useRitual();
  const [busy, setBusy] = useState(false);
  const row = useToday().find((r) => r.item.module === MODULE && r.due);
  if (!row) return null;
  const { id, title } = row.item;
  const tick = async (): Promise<void> => {
    setBusy(true);
    try {
      toastCare(await completeCareItem(id));
    } catch (error) {
      warn('ticking the morning line', error);
      toast(HOME_COPY.alreadyDone);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card tone="cove" data-morning>
      <div className="flex items-start gap-3">
        <button type="button" aria-label={HOME_COPY.tick(title)} disabled={busy} onClick={() => void tick()}
          className="group grid size-11 shrink-0 place-items-center rounded-pill border-2 border-cove bg-surface text-cove active:bg-cove active:text-cove-ink">
          <Check size={20} strokeWidth={3} aria-hidden="true" className="opacity-30 group-active:opacity-100" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-2">{HOME_COPY.setDown}</p>
          <p className="font-display text-xl leading-snug break-words text-ink">{title}</p>
          <Button variant="ghost" size="sm" className="-ml-3 mt-1" onClick={() => void dropLine(id)}>{HOME_COPY.letGo}</Button>
        </div>
      </div>
    </Card>
  );
}

function RitualCard({ icon, title, pitch, status, onOpen }: { icon: string; title: string; pitch: string; status?: string; onOpen(): void }): ReactNode {
  return (
    <Card onClick={onOpen} className="min-h-24 w-full" data-ritual={title}>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-left">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-card bg-cove-soft text-3xl">{icon}</span>
        <span className="min-w-0 flex-1 basis-40">
          <span className="block font-display text-xl leading-tight text-ink">{title}</span>
          <span className="block text-ink-2">{pitch}</span>
          {status && <span className="mt-0.5 block font-bold text-cove">{status}</span>}
        </span>
      </span>
    </Card>
  );
}

export function Home(): ReactNode {
  const nav = useNav();
  const { me, partner, their, carried } = useRitual();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const at = now();
  const raft = useRaftUp();
  const last = useRaftUp(lastNight(at));
  const [lantern] = useLanternPrefs();
  const rec = tonight(useNightRecord(), nightKey(at));
  const heard = useHeard();
  const echoes = useEchoes();
  const kelp = useKelp();
  const lanternTime = isLanternTime(lantern.lightAt, minutesOfDay(at));

  const breathStatus = echoes.theirs.some((e) => !heard.includes(e.id)) ? HOME_COPY.echoHere(their) : undefined;
  const lanternStatus = rec ? (isLit(rec) ? HOME_COPY.lit : HOME_COPY.out) : lanternTime ? HOME_COPY.ready : undefined;
  const raftStatus = raft.state === 'rafted' ? HOME_COPY.raftedUp : raft.mine ? HOME_COPY.wrapped
    : raft.state === 'kelp-solo' ? HOME_COPY.pawOut(their) : !raft.inWindow && last.state === 'rafted' ? HOME_COPY.lastNight : undefined;

  const breath = <RitualCard key="breath" icon="🌊" title={BREATH_COPY.title} pitch={BREATH_COPY.pitch} status={breathStatus} onOpen={() => nav.go(`/breath${carried}`)} />;
  const hour = <RitualCard key="lantern" icon="🏮" title={LANTERN_COPY.title} pitch={LANTERN_COPY.pitch} status={lanternStatus} onOpen={() => nav.go(`/lantern${carried}`)} />;
  const paws = <RitualCard key="raft" icon="🐾" title={RAFT_COPY.title} pitch={RAFT_COPY.pitch} status={raftStatus} onOpen={() => nav.go(`/raft${carried}`)} />;

  return (
    <Screen title={HOME_COPY.title} subtitle={HOME_COPY.subtitle} actions={<IconButton label={HOME_COPY.settings} icon={Settings} onClick={() => setSettingsOpen(true)} />}>
      <div className="flex flex-col gap-4">
        <div className="-mx-4 -mt-3">
          <FloatBackdrop timeOfDay={timeOfDay(at)} kelp={kelp} aspect={2.5}>
            {partner ? <OtterPair scene="side-by-side" size={280} /> : <Otter memberId={me.id} pose="sit" size={150} />}
          </FloatBackdrop>
        </div>
        <MorningLine />
        {rec && isLit(rec) && (
          <Card tone="cove" data-lit-banner>
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 basis-40 font-display text-lg text-ink">{HOME_COPY.litBanner}</p>
              <Button size="sm" onClick={() => nav.go(`/lantern${carried}`)}>{HOME_COPY.backToIt}</Button>
            </div>
          </Card>
        )}
        {raft.inWindow || lanternTime ? [hour, paws, breath] : [breath, hour, paws]}
        <PendingNote />
      </div>
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </Screen>
  );
}
