// One calm end for every tool: a line, the shared reward moment, and a few offers. No amounts, no comparing.
import { useState } from 'react';
import { ChevronRight, Sparkles, Undo2 } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { now, useMe, usePartner } from '@/core/sdk';
import { Button, Card, ListRow, Menu, Screen, toast } from '@/core/ui';
import { SOUNDSCAPES, closingLine, useBreathPrefs } from '@/kits/pet-calm-kit';
import { undoCare, useShareDefault } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { useQuery } from '../bridge';
import { COPY, DONE_LINES, fill, nextAfter } from '../content/lines';
import { entryRoute } from '../logic/links';
import { entryOfRun, getEntry, isBreathId, lengthLabelFor } from '../logic/menu';
import { carry, doneTarget } from '../logic/params';
import { forgetResult, lullabyRepeated, noteLullabyRepeat, useCareResult, useTakenBack } from '../store';
import type { PauseId, ToolId, Variant } from '../types';
import { HandOffRow, useHandOffs } from '../ui/HandOffRows';
import { Pool } from '../ui/Pool';
import { useTapGuard } from '../ui/tap';
import { SettingsSheet } from './SettingsSheet';

function doneLine(tool: string, ref: string, early: boolean, seed: number): string {
  if (early) return closingLine('early', seed);
  const pool = tool === 'pause' ? DONE_LINES[ref as PauseId] : DONE_LINES[tool as Exclude<ToolId, 'pause'>];
  return pool ? pool[seed % pool.length] : closingLine('full', seed);
}

export function Done() {
  const nav = useNav();
  const query = useQuery();
  const me = useMe();
  const partner = usePartner();
  const reduced = useReducedMotion();
  const [shareDefault] = useShareDefault('calm');
  const [prefs] = useBreathPrefs();
  const [settings, setSettings] = useState(false);
  const guard = useTapGuard('done'); // the tool before had a button in the very same place
  const [seed] = useState(() => Math.floor(Math.random() * 1000));

  const { tool = '', ref = '' } = query;
  const early = query.early === '1';
  const lee = query.lee === '1';
  const kept = carry(query);
  const result = useCareResult(query.e);
  const takenBack = useTakenBack(query.e);

  const id = entryOfRun({ tool: tool as ToolId, ref });
  const entry = getEntry(id ?? undefined);
  const seconds = Number(query.seconds) || undefined;
  const variant: Variant = {
    ...(seconds ? { seconds } : {}),
    ...(query.stops === '4' || query.stops === '7' ? { stops: query.stops === '7' ? 7 : 4 } : {}),
  };
  const length = isBreathId(ref) && seconds ? lengthLabelFor(ref, seconds, prefs) : undefined;
  const handOffs = useHandOffs(entry, variant, { length, scape: SOUNDSCAPES.find((s) => s.id === ref)?.name });

  const finish = () => {
    const target = doneTarget(query, (module) => getFeature(module) !== undefined);
    if (guard.closed()) return;
    guard.arm(); // stepping back is not instant, and a second tap would step over the menu
    if (target.to === 'back') nav.back();
    // In place of this screen, so that Back over there does not lead to a session that is over.
    else if (target.to === 'module') nav.open(target.module, target.path, { replace: true });
    else nav.go(target.path, { replace: true });
  };
  const again = () => {
    if (!entry || guard.closed()) return;
    if (entry.id === 'lullaby-count') {
      if (lullabyRepeated()) {
        const evenTide = getEntry('even-tide');
        if (evenTide) nav.go(entryRoute(evenTide, { seconds: 60 }, kept), { replace: true });
        return;
      }
      noteLullabyRepeat();
    }
    nav.go(entryRoute(entry, variant, kept), { replace: true });
  };
  const againLabel = entry?.id === 'lullaby-count' ? (lullabyRepeated() ? 'Try Even Tide instead' : 'Once more') : 'Again';

  const canTakeBack = result !== undefined && result.undoUntil > now();
  const takeBack = () => {
    if (!result) return;
    undoCare(result.entry.id).then(
      (ok) => {
        if (ok) forgetResult(result.entry.id);
        toast(ok ? COPY.takenBack : COPY.takeBackLate);
      },
      (error: unknown) => {
        console.error('[pet-calm] an entry could not be taken back', error);
        toast('That did not go through. Try once more.', { tone: 'warn' });
      },
    );
  };

  const offers = !early && !lee && !takenBack;
  const suggestion = entry ? nextAfter(entry.id) : null;
  const next = suggestion && suggestion.entry !== entry?.id ? getEntry(suggestion.entry) : undefined;

  const level = result?.entry.share ?? shareDefault;
  const sees =
    level === 'me'
      ? COPY.seesMe
      : fill(level === 'sky' ? COPY.seesSky : COPY.seesFull, { partner: partner?.name ?? '', label: result?.entry.label ?? entry?.name ?? '' });

  return (
    <Screen
      title={entry?.name ?? 'Still Water'}
      back={finish}
      actions={canTakeBack ? <Menu label="More" items={[{ label: COPY.takeBack, icon: Undo2, onSelect: takeBack }]} /> : undefined}
      footer={
        <div className="flex items-center gap-2">
          {entry && <Button variant="secondary" size="lg" className="flex-1" onClick={again}>{againLabel}</Button>}
          <Button size="lg" className="flex-1" onClick={finish}>{lee ? 'Back to the Lee' : 'Done'}</Button>
        </div>
      }
    >
      <div className="flex min-h-full flex-col gap-5 pb-4" data-still={reduced ? 'true' : undefined} data-done={early ? 'early' : 'counted'}>
        <div className="flex flex-col gap-4 text-center">
          <Pool flat={lee}>
            <div className="relative">
              {[0, 1, 2].map((i) => (
                <span key={i} aria-hidden="true" className="pcl-ripple" style={{ animationDelay: `${i * 260}ms`, animationDuration: '1.6s' }} />
              ))}
              <Otter memberId={me.id} pose="float" face="content" size={168} animate />
            </div>
          </Pool>
          <h2 className="font-display text-2xl leading-tight text-balance text-ink">{doneLine(tool, ref, early, seed)}</h2>
        </div>
        {offers && (handOffs.length > 0 || next) && (
          <Card padded={false}>
            {handOffs.map((h) => <HandOffRow key={h.id} handOff={h} />)}
            {next && (
              <ListRow
                leading={<Sparkles size={22} className="text-tone" aria-hidden="true" />}
                title="One more small thing?"
                subtitle={next.name}
                clamp={false}
                onClick={() => nav.go(entryRoute(next, { seconds: suggestion?.seconds }, kept), { replace: true })}
              />
            )}
          </Card>
        )}
        {offers && partner && (
          <button type="button" onClick={() => setSettings(true)} className="mx-auto flex min-h-11 items-center gap-1 px-3 text-sm text-ink-3">
            {sees}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
