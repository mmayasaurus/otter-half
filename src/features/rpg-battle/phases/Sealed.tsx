import type { JSX, ReactNode } from 'react';
import { Button } from '@/core/ui';
import type { ContentIndex } from '@/kits/rpg-engine';
import { SealedPairPanel } from '@/kits/rpg-ui';
import { PlanRows, type Row } from '../parts/PlanRows';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface SealedProps {
  rows: readonly Row[]; c: ContentIndex; names: Record<string, string>; partnerName: string; line: string; opening: boolean; live: boolean; offline: boolean;
  canUnseal: boolean; onUnseal(): void;
  /** The partner stepped out of a live fight after I sealed one round. */
  mayAddTwo: boolean; canFray: boolean; onFray(): void; canAssist: boolean; onAssist(): void;
  together: ReactNode; onLeave(): void;
}
/** My part is done. Say so, and say what happens next. */
export function Sealed(p: SealedProps): JSX.Element {
  return (
    <PhaseBody label={say(T.yourPlan)}>
      <SealedPairPanel
        state="mine-sealed" what="plan" partnerName={p.partnerName} partnerActive={p.live} offline={p.offline}
        mine={<PlanRows rows={p.rows} c={p.c} names={p.names} />} {...(p.canUnseal && !p.opening && { onUnseal: p.onUnseal })}
      />
      {p.opening ? <p className="text-center font-display text-lg" role="status">{say(T.opening)}</p> : (
        <>
          {p.offline && <p className="text-center text-sm font-semibold" role="status">{say(T.offline)}</p>}
          {p.together ? p.together : !p.live && <p className="px-2 text-center font-display text-base leading-snug text-balance text-ink-2">{p.mayAddTwo ? say(T.addTwoTogether, { partner: p.partnerName }) : p.line}</p>}
        </>
      )}
      <PhaseFooter>
        {!p.opening && !p.live && !p.together && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
            {p.canFray && <Button block onClick={p.onFray}>{say(T.withFray)}</Button>}
            {p.mayAddTwo && <Button block variant="secondary" onClick={p.onUnseal}>{say(T.addTwo)}</Button>}
            {p.canAssist && !p.mayAddTwo && <Button block variant="secondary" onClick={p.onAssist}>{say(T.leaveAssist)}</Button>}
            {!p.canFray && !p.mayAddTwo && !p.canAssist && <Button block variant="secondary" onClick={p.onLeave}>{say(T.menuLeave)}</Button>}
          </div>
        )}
        {(p.live || p.together) && !p.opening && <p className="py-2 text-center text-sm font-semibold text-ink-2">{say(p.live ? T.choosing : T.waitTogether, { partner: p.partnerName })}</p>}
      </PhaseFooter>
    </PhaseBody>
  );
}
