import { useState, type JSX } from 'react';
import { Button, Sheet } from '@/core/ui';
import type { ContentIndex, Id, SkillDef } from '@/kits/rpg-engine';
import { SkillCard } from '@/kits/rpg-ui';
import { say, T } from '../strings';

/** Leave one of my moves behind for the partner. Asked at most once a visit; saying no is one tap. */
export function AssistSheet({ open, partnerName, skillIds, c, onLeave, onNo }: {
  open: boolean; partnerName: string; skillIds: readonly Id[]; c: ContentIndex; onLeave(id: Id): void; onNo(): void;
}): JSX.Element {
  const [picked, setPicked] = useState<Id | null>(null);
  const pick = (id: Id): void => {
    if (picked) return;
    setPicked(id);
    onLeave(id);
  };
  return (
    <Sheet open={open} onClose={onNo} tone="adventure" title={say(T.assistTitle, { partner: partnerName })} description={say(T.assistBody, { partner: partnerName })} footer={<Button block variant="secondary" onClick={onNo}>{say(T.assistNo)}</Button>}>
      <div className="rpgb-tray pb-3">
        {skillIds.map((id) => { const def = c.get<SkillDef>('skill', id); return def && <SkillCard key={id} skill={def} dense selected={picked === id} onPress={() => pick(id)} />; })}
      </div>
    </Sheet>
  );
}
