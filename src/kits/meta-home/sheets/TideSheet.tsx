import { LABEL } from '@/core/copy';
import { Button, Sheet } from '@/core/ui';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';

export function TideSheet() {
  const model = useHomeModel();
  if (!model) return null;
  const { TideChart, TogetherDays } = port().ui;
  return (
    <Sheet open={model.sheet === 'tide'} onClose={model.close} title={t('title.tide')} footer={<Button block onClick={model.close}>{LABEL.gotIt}</Button>}>
      <div className="flex flex-col items-center gap-4 pb-2">
        {model.partner && <TogetherDays size="lg" />}
        <div className="w-full"><TideChart /></div>
        <p className="text-center text-[1.05rem] leading-relaxed text-ink">
          {t('tide.sheet.1')} {model.partner && `${t('tide.sheet.2')} `}{t('tide.sheet.3')}
        </p>
      </div>
    </Sheet>
  );
}
