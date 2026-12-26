// The lobby: the kit draws the frame; Tidestack adds the strip, its four ways to play, controls and the voyage card.

import { useCallback, useMemo, useState } from 'react';
import { Gamepad2, Shell, Users, Waves } from 'lucide-react';
import { Button, Card, ListRow, ProgressBar, Sheet, toast } from '@/core/ui';
import { useMe, usePartner } from '@/core/sdk';
import { PackedBoardPreview, packCells, type PreviewSwatch } from '@/kits/arcade-board-kit';
import { ArcadeLobby, ChallengeButton, formatScore, getVariant, useBests, useGhost, type ModeCard } from '@/kits/arcade-kit';
import { COPY, stageName } from '../content';
import type { CoopState } from '../coop';
import { useControls, useLeftHanded } from '../input/prefs';
import { COLS, GAME_ID, NEED, ROWS, RULES_VERSION, describeComfort } from '../rules';
import { HOW_TO_STEPS, Hero } from '../sketch';
import { useOpen } from '../useExit';
import { outcomeLine, useDeparture, useVoyage, wellBadge, type PassOutcome } from '../voyage';
import { TONES } from '../pieces';

const PALETTE: readonly PreviewSwatch[] = TONES.map((plank) => (plank === '' ? null : { plank }));

export function Lobby() {
  const open = useOpen();
  const me = useMe();
  const partner = usePartner();
  const [controls] = useControls();
  const [left] = useLeftHanded();
  const { mine: bestEndless } = useBests(GAME_ID, 'endless');
  const { mine: bestSprint } = useBests(GAME_ID, 'sprint');
  const [sprint, setSprint] = useState(false);
  const voyage = useVoyage(me, partner?.id ?? '');
  // A turn passed while offline sails from here too, not only from the well.
  const name = partner?.name ?? '';
  useDeparture(voyage, useCallback((outcome: PassOutcome) => {
    const line = outcome.kind === 'offline' ? undefined : outcomeLine(outcome, name);
    if (line) toast(line);
  }, [name]));
  const badge = wellBadge(voyage.doc?.data, voyage.state, voyage.draft, me.id);

  const modes: ModeCard[] = [
    { id: 'endless', ...COPY.modes.endless, model: 'solo', variantId: 'endless', onSelect: () => open('/play/endless') },
    { id: 'sprint', ...COPY.modes.sprint, model: 'async-duel', variantId: 'sprint', needsPartner: false, onSelect: () => setSprint(true) },
    { id: 'duel', ...COPY.modes.duel, model: 'live-versus', needsPartnerOnline: true, badge: COPY.badge.live, onSelect: () => open('/duel') },
    { id: 'well', ...COPY.modes.well, model: 'async-turns', badge, onSelect: () => open('/well') },
  ];
  const sailing = voyage.state?.status === 'sailing' ? voyage.state : null;

  return (
    <>
      <ArcadeLobby
        gameId={GAME_ID} modes={modes} howTo={HOW_TO_STEPS} describeComfort={describeComfort}
        hero={(
          <div className="flex flex-col gap-2">
            <Hero />
            {!bestEndless && !bestSprint && <p className="text-center text-sm font-bold text-ink-2" data-testid="ts-new">{COPY.newHere}</p>}
          </div>
        )}
        extras={(
          <div className="flex flex-col gap-3">
            {sailing && partner && <VoyageCard state={sailing} onOpen={() => open('/well')} />}
            <Card padded={false}>
              <ListRow leading={<Gamepad2 aria-hidden="true" className="text-tone" />} title={COPY.controls.title} subtitle={COPY.controls.row(controls.scheme, left)} onClick={() => open('/controls')} chevron />
            </Card>
          </div>
        )}
      />
      <SprintSheet open={sprint} onClose={() => setSprint(false)} onGo={open} />
    </>
  );
}

function VoyageCard({ state, onOpen }: { state: CoopState; onOpen: () => void }) {
  // The preview draws its first row at the top; the well keeps its first row at the bottom.
  const packed = useMemo(() => {
    const flipped = new Uint8Array(state.cells.length);
    for (let y = 0; y < ROWS; y++) flipped.set(state.cells.subarray(y * COLS, (y + 1) * COLS), (ROWS - 1 - y) * COLS);
    return packCells(flipped, 4);
  }, [state.cells]);
  const need = NEED[state.stage];
  const rows = COPY.well.rows(state.stageRows, need);
  return (
    <Card onClick={onOpen} data-testid="ts-voyage">
      <div className="flex items-center gap-4">
        <PackedBoardPreview packed={packed} bits={4} size={{ cols: COLS, rows: ROWS }} palette={PALETTE} width={56} label={`${COPY.well.title}: ${stageName(state.stage)}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="font-display text-lg">{stageName(state.stage)}</p>
          <p className="text-sm text-ink-2">{COPY.well.stage(state.stage)}</p>
          <ProgressBar value={Math.min(need, state.stageRows)} max={need} label={rows} showValue={rows} size="sm" />
        </div>
      </div>
    </Card>
  );
}

function SprintSheet({ open, onClose, onGo }: { open: boolean; onClose: () => void; onGo: (path: string) => void }) {
  const partner = usePartner();
  const theirs = useGhost(GAME_ID, 'sprint', 'partner-best', RULES_VERSION);
  const mine = useGhost(GAME_ID, 'sprint', 'my-best', RULES_VERSION);
  const { score } = getVariant(GAME_ID, 'sprint');
  const go = (path: string) => (): void => {
    onClose();
    onGo(path);
  };
  return (
    <Sheet open={open} onClose={onClose} title={COPY.sprintSheet.title} description={COPY.sprintSheet.lead}>
      <div className="flex flex-col gap-3 pb-2" data-testid="ts-sprint-sheet">
        <Button block size="lg" icon={Waves} onClick={go('/play/sprint')}>{COPY.sprintSheet.dip}</Button>
        {partner && theirs && (
          <Button block variant="secondary" icon={Users} onClick={go('/play/sprint/echo/partner')}>
            {COPY.sprintSheet.race(partner.name)} — {formatScore(score, theirs.score)}
          </Button>
        )}
        {mine && (
          <Button block variant="secondary" icon={Shell} onClick={go('/play/sprint/echo/mine')}>
            {COPY.sprintSheet.raceMine} — {formatScore(score, mine.score)}
          </Button>
        )}
        <ChallengeButton gameId={GAME_ID} variantId="sprint" rulesVersion={RULES_VERSION} onCreated={onClose} label={COPY.duel.challenge} />
      </div>
    </Sheet>
  );
}
