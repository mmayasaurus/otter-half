import { memo } from 'react';
import { LABEL } from '@/core/copy';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import type { CoachId } from '../types';
import { Hint } from './parts';

/** A first-day coach line, drawn only when it is this one's turn (spec 4.15). */
export const Coach = memo(function Coach({ id }: { id: CoachId }) {
  const model = useHomeModel();
  if (!model || model.coach !== id) return null;
  return (
    <div data-testid={`coach-${id}`}>
      <Hint action={LABEL.gotIt} onAction={() => model.clearCoach(id)}>{t(`coach.${id}`, { partner: model.partner?.name })}</Hint>
    </div>
  );
});
