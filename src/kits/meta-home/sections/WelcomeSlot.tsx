// Directly under the greeting: the welcome-back moment, and what other kits put at the top of the Float.
import { memo } from 'react';
import { LABEL } from '@/core/copy';
import { t } from '../logic';
import { Isolate, Render } from '../model/probes';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { Hint } from './parts';

/** Brings its own welcome-back cards through `home.top`; the plain card would say the same thing twice. */
const WELCOME_KIT = 'meta-recap';

export const WelcomeSlot = memo(function WelcomeSlot() {
  const { Blocks, useBlockKits } = port().ui;
  const model = useHomeModel();
  const guests = useBlockKits('home.top');
  if (!model) return null;
  const { active, slot, dismissFallback } = model.welcome;
  return (
    <>
      {active && slot && <Isolate label="welcome back"><Render of={slot} /></Isolate>}
      {active && !slot && !guests.includes(WELCOME_KIT) && (
        <div data-testid="welcome-fallback"><Hint action={LABEL.gotIt} onAction={dismissFallback}>{t('welcome.fallback')}</Hint></div>
      )}
      <div className="flex flex-col gap-3 empty:hidden"><Blocks slot="home.top" /></div>
    </>
  );
});
