// The HUD of a pool played alone: clock, urchins, paw pads, comfort. Ticks by itself, so the board does not redraw.
import { Badge } from '@/core/ui';
import { Hud } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { SoloRun } from '../data/useSoloRun';
import { ouchCount, unmarked } from '../logic/pool';
import { SPECS, type SpecId } from '../logic/spec';
import { PawPads, UrchinCount, useTicking } from './Bits';

const MARK: Record<ComfortLevel, string> = { calm: 'Calm', rolling: 'Rolling', choppy: 'Choppy' };

export function RunHud({ run, spec, limit, comfort, paused }: { run: SoloRun; spec: SpecId; limit: number; comfort: ComfortLevel; paused: boolean }) {
  const ms = useTicking(run.clock.read, !paused && run.state !== null && run.status === 'open');
  return (
    <Hud
      timerMs={ms}
      objective={(
        <span className="flex items-center gap-2 min-[380px]:gap-3">
          <UrchinCount left={run.state ? unmarked(run.state) : SPECS[spec].urchins} />
          <PawPads ouches={run.state ? ouchCount(run.state) : 0} limit={limit} />
          {/* The narrowest phones have no room for the word that says nothing special. */}
          <Badge tone="neutral" className={comfort === 'rolling' ? 'max-[379px]:hidden' : undefined}>{MARK[comfort]}</Badge>
        </span>
      )}
    />
  );
}
