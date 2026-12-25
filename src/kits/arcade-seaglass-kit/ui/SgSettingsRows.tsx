import { lazy, Suspense, type ReactElement } from 'react';

const Switches = lazy(() => import('./SettingsSwitches'));

/** 'Show hints' and 'Bigger glyphs', for the pause sheet. Personal: each partner has their own. */
export function SgSettingsRows(): ReactElement {
  return <Suspense fallback={<div className="min-h-28" aria-hidden="true" />}><Switches /></Suspense>;
}
