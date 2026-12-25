// "How it works": one breath, told in stages so no screen teaches more than one new idea.
import { useState, type ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card, cx } from '@/core/ui';
import { getPref, setPref } from '@/core/prefs';
import { t } from '../../strings';

const SEEN_PREF = 'meta-economy.explainerSeen';

export function Explainer({ solo, introduced }: { solo: boolean; introduced: boolean }): ReactElement {
  const [open, setOpen] = useState(() => {
    const first = !getPref<boolean>(SEEN_PREF, false);
    if (first) setPref(SEEN_PREF, true);
    return first;
  });
  const line = solo ? (introduced ? t('explain.stage.solo') : t('explain.stage.1')) : introduced ? t('explain.stage.3') : t('explain.stage.2');
  const rows = solo ? [t('explain.row.3')] : [t('explain.row.1'), t('explain.row.2'), t('explain.row.3')];
  return (
    <Card padded={false}>
      <button
        type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left font-bold text-ink"
      >
        {t('explain.title')}
        <ChevronDown aria-hidden="true" size={20} className={cx('shrink-0 text-ink-2 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          <p className="text-pretty leading-snug text-ink">{line}</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-2">
            {rows.map((row) => (
              <li key={row} className="flex gap-2"><span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-pill bg-shell" />{row}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
