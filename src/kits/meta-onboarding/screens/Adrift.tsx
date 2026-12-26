// S13 /welcome/adrift: aboard on trial a moment ago, and now not any more. This phone cannot tell being set ashore from
// signing out (docs/requests/meta-onboarding--signout-reason.md), so the words are true of both. Calm, short, three ways on.
import { type ReactElement } from 'react';
import { Button } from '@/core/ui';
import { BeachScene } from '../art/scene';
import { PRESETS } from '../content/otters';
import { PREFS } from '../docs';
import { useDraft } from '../hooks';
import { useEnv } from '../ports';
import { t } from '../strings';
import { Frame, TextButton } from './parts';

export function Adrift(): ReactElement {
  const env = useEnv();
  const { save } = useDraft();
  const on = (path: string) => {
    env.prefs.set(PREFS.pendingCode, null);
    save({ joining: undefined, launching: undefined, problem: undefined, step: 'hello' });
    env.identity.clearRemoved();
    env.nav.go(path, { replace: true });
  };
  return (
    <Frame
      back={false}
      footer={(
        <div className="flex flex-col gap-2">
          <Button size="lg" block onClick={() => on('/join')}>{t('adrift.btn.code')}</Button>
          <Button size="lg" block variant="secondary" onClick={() => on('/welcome')}>{t('hello.btn.start')}</Button>
          <TextButton small onClick={() => env.nav.go('/aboard')}>{t('hello.back')}</TextButton>
        </div>
      )}
    >
      <div className="mx-auto flex max-w-[26rem] flex-col gap-6 pt-safe-4 text-center">
        <BeachScene looks={[PRESETS[2].look, PRESETS[2].look]} waving />
        <h1 className="text-[1.85rem] text-ink">{t('adrift.title')}</h1>
        <p className="text-lg text-ink-2">{t('adrift.body')}</p>
      </div>
    </Frame>
  );
}
