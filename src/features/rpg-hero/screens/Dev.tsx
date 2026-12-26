import { useState, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, Section, Stepper } from '@/core/ui';
import { RpgArtGallery } from '@/kits/rpg-art';
import { xpToNext } from '@/kits/rpg-engine';
import { rpg } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { attempt, useWorld } from '../saveReads';

/** Development only: App.tsx never routes here in a build that ships. */
export function Dev(): JSX.Element {
  const nav = useNav();
  const { party, camp } = useWorld();
  const [level, setLevel] = useState(8);
  let xp = 0;
  for (let n = 1; n < level; n += 1) xp += xpToNext(n);
  const missing = xp - (camp?.partyXp ?? 0);
  return (
    <RpgScreen title="Workbench" subtitle={`Level ${party.level}`} onBack={() => nav.go('/')}>
      <Section title="Party level">
        <Stepper label="Level" min={2} max={30} value={level} onChange={setLevel} />
        <Button className="mt-3" block disabled={missing <= 0 || !camp} onClick={() => void attempt(() => rpg.grant({ xp: missing }, `dev.xp.${xp}`))}>Grant XP to level {level}</Button>
      </Section>
      <Section title="Art"><RpgArtGallery /></Section>
    </RpgScreen>
  );
}
