// The Compass's block in the Locker.
import type { ReactElement } from 'react';
import { Button, Section, Switch, confirmDialog, toast } from '@/core/ui';
import { now } from '@/core/sdk';
import { patchMe } from '../data';
import { useHubMe } from '../stores';
import { t } from '../strings';

const oops = (): void => {
  toast(t('toast.trouble.body'), { tone: 'warn' });
};

export default function HubSettings(): ReactElement {
  const { straightIn = false, suggestions = true } = useHubMe();
  const forget = async (): Promise<void> => {
    if (!(await confirmDialog({ title: t('set.forget.ask'), body: t('set.forget.what'), confirmLabel: t('btn.forget') }))) return;
    await patchMe({ hiddenBefore: now() });
    toast(t('toast.forgot.body'));
  };
  return (
    <Section title={t('set.title')}>
      <div className="flex flex-col gap-4">
        <Switch label={t('set.straight')} description={t('set.straight.body')} value={straightIn} onChange={(on) => void patchMe({ straightIn: on }).catch(oops)} />
        <Switch label={t('set.now')} description={t('set.now.body')} value={suggestions} onChange={(on) => void patchMe({ suggestions: on }).catch(oops)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 basis-48 text-[0.9rem] leading-snug text-ink-2">{t('set.forget.body')}</p>
          <Button variant="secondary" size="sm" onClick={() => void forget().catch(oops)}>
            {t('set.forget')}
          </Button>
        </div>
      </div>
    </Section>
  );
}
