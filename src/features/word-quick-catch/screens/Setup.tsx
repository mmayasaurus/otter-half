// The setup sheet (spec 3.2): style, clock, packs, Cast.
import { useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Chip, PartnerGate, SegmentedControl, Sheet, toast } from '@/core/ui';
import { CLOCKS } from '../config';
import { t } from '../data/strings';
import { PACK_ICON, clockLabel } from '../parts/bits';
import { createCast, useCustomCats, usePackSettings, usePacks, useSetup } from '../store';

export function Setup({ open, onClose, full }: { open: boolean; onClose: () => void; full: boolean }) {
  const nav = useNav();
  const [setup, saveSetup] = useSetup();
  const [picked, setPicked] = useState<Partial<typeof setup>>({});
  const settings = usePackSettings();
  const { book, failed, retry } = usePacks();
  const { on: own } = useCustomCats();
  const [busy, setBusy] = useState(false);
  const { style, secs } = { ...setup, ...picked };

  const cast = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await createCast({ style, secs, packs: settings.on, custom: settings.custom, home: settings.home });
      saveSetup({ style, secs });
      sfx.play('whoosh');
      haptics.medium();
      nav.go(`/g/${id}`, { replace: true });
    } catch (error) {
      console.warn('word-quick-catch: cast not created', error);
      toast(t('packs.error'), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open} onClose={onClose} title={t('btn.cast')} description={t('setup.lines')}
      footer={
        <PartnerGate compact title="Casting takes two">
          {full && <p role="status" className="mb-2 text-center text-sm font-semibold text-ink-2">{t('lobby.full')}</p>}
          <Button block size="lg" icon="🎣" loading={busy} disabled={full || !book} onClick={() => void cast()}>{t('btn.go')}</Button>
        </PartnerGate>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <SegmentedControl
            label="Style" value={style} onChange={(v) => setPicked((s) => ({ ...s, style: v }))}
            options={[{ value: 'clash', label: t('style.clash'), icon: '💥' }, { value: 'net', label: t('style.net'), icon: '🫧' }]}
          />
          <p className="mt-2 min-h-[3lh] text-sm text-ink-2" aria-live="polite">{t(`style.${style}.explain`)}</p>
        </div>
        <div>
          <p className="mb-2 font-bold text-ink">Clock</p>
          <SegmentedControl label="Clock" value={secs} onChange={(v) => setPicked((s) => ({ ...s, secs: v }))} options={CLOCKS.map((v) => ({ value: v, label: clockLabel(v) }))} />
          {secs === 0 && <p className="mt-2 text-sm text-ink-2">{t('clock.0.caption')}</p>}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="font-bold text-ink">Packs</p>
            <Button size="sm" variant="ghost" onClick={() => nav.go('/cats')}>Edit categories</Button>
          </div>
          {failed && <Button variant="secondary" block onClick={retry}>{t('packs.error')}</Button>}
          <div role="group" aria-label="Packs" className="flex flex-wrap gap-2">
            {book?.packs.map(({ id, title }) => (
              <Chip
                key={id} icon={PACK_ICON[id]} selected={settings.on.includes(id)}
                onClick={() => {
                  if (settings.on.length === 1 && settings.on[0] === id) toast(t('setup.lastPack'));
                  else settings.toggle(id);
                }}
              >
                {title}
              </Chip>
            ))}
            {own > 0 && <Chip icon="✍️" selected={settings.custom} onClick={() => settings.setCustom(!settings.custom)}>{t('setup.own', { n: own })}</Chip>}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
