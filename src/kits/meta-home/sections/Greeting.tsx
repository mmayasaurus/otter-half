import { memo } from 'react';
import { tv } from '../logic';
import { useHomeModel } from '../model/useHomeModel';

/** One line under the scene, stable for the whole bucket (spec 4.16). */
export const Greeting = memo(function Greeting() {
  const model = useHomeModel();
  if (!model) return null;
  const bucket = model.welcome.active ? 'welcome' : model.tucked ? null : model.bothHere ? 'both' : model.tint.timeOfDay;
  if (bucket === null) return null;
  return (
    <p data-testid="greeting" className="px-1 font-display text-[1.35rem] font-semibold leading-snug text-ink">
      {tv(`greet.${bucket}.`, `${model.day}|${model.me.id}|${bucket}`, { me: model.me.name })}
    </p>
  );
});
