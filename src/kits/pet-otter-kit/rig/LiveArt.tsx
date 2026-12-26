// OtterArt that notices when its otter changes: a new coat or stage cross-fades, a newly worn item drops in and earns a
// proud face for a second. Single otters and pair scenes both draw through it, so a partner who is watching sees the
// change happen. Give it a key per otter: a different otter in the same place is not a change of coat.
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { OtterLook, OtterStage, WearSlot } from '../types';
import { WEAR_SLOTS } from '../wearables';
import { OtterArt } from './OtterArt';
import type { OtterArtProps } from './OtterArt';
import { resolvePose } from './poses';

const FADE_MS = 400;
const PROUD_MS = 1000;

interface Drawn { look: OtterLook; stage: OtterStage; baby: boolean; coatKey: string; wornKey: string; settled: boolean }

export function LiveArt({ settled = true, ...props }: Omit<OtterArtProps, 'drop'> & { settled?: boolean }): ReactNode {
  const { stage, motion } = props;
  const baby = props.keepBabyCoat === true;
  const lookKey = JSON.stringify(props.look);
  const look = useMemo(() => JSON.parse(lookKey) as OtterLook, [lookKey]); // the same object while nothing changed
  const { worn, ...coat } = look;
  const coatKey = JSON.stringify([coat, stage, baby]);
  const wornKey = JSON.stringify(worn);
  const [now, setNow] = useState<Drawn>({ look, stage, baby, coatKey, wornKey, settled });
  const [old, setOld] = useState<Drawn | null>(null);
  const [drop, setDrop] = useState<WearSlot | null>(null);
  if (now.coatKey !== coatKey || now.wornKey !== wornKey || now.settled !== settled) {
    // The first real profile replaces a guess: that is not something to celebrate.
    if (now.settled && settled && motion) {
      if (now.coatKey !== coatKey) setOld(now);
      const added = WEAR_SLOTS.find((slot) => worn[slot] && worn[slot] !== now.look.worn[slot]);
      if (added && now.wornKey !== wornKey) setDrop(added);
    }
    setNow({ look, stage, baby, coatKey, wornKey, settled });
  }
  useEffect(() => {
    if (!old) return;
    const t = setTimeout(() => setOld(null), FADE_MS);
    return () => clearTimeout(t);
  }, [old]);
  useEffect(() => {
    if (!drop) return;
    const t = setTimeout(() => setDrop(null), PROUD_MS);
    return () => clearTimeout(t);
  }, [drop, wornKey]);
  const face = drop && !resolvePose(props.pose, props.face, stage, props.facing).def.eyesClosed ? 'proud' : props.face;
  return (
    <>
      <OtterArt {...props} look={look} face={face} drop={motion ? drop : null} />
      {old && <g className="ok-fade-out"><OtterArt {...props} look={old.look} stage={old.stage} keepBabyCoat={old.baby} motion={false} /></g>}
    </>
  );
}
