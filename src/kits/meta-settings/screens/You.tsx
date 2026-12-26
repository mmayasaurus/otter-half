import { Suspense, lazy, useState } from 'react';
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { useNames } from '@/core/copy';
import { session, useConnection, useMe, usePartner } from '@/core/sdk';
import { MEMBER_COLORS, TextField } from '@/core/ui';
import { sameColour } from '../platform/colour';
import { sameName } from '../platform/text';
import { ActionRow, RowText, SettingsGroup, useSave } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';
import { SaveNote } from './SaveNote';
import { useAutoSave } from './useAutoSave';

const NAME_MAX = 20;

const OtterSheet = lazy(() => import('./OtterSheet'));

/** The eight, plus the colour someone already wears when it is not one of them. */
function swatches(mine: string): { id: string; name: string; color: string }[] {
  const known = MEMBER_COLORS.some((c) => sameColour(c.color, mine));
  return known ? [...MEMBER_COLORS] : [...MEMBER_COLORS, { id: 'mine', name: str('you.colour.mine'), color: mine }];
}

export default function You(): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const names = useNames();
  const { online } = useConnection();
  const [otter, setOtter] = useState(false);
  const field = useAutoSave(me?.name ?? '', NAME_MAX, (name) => session.updateMe({ name }));
  const { save, line } = useSave();
  const [picked, setPicked] = useState<string | null>(null);
  if (!me) return null;
  const colour = picked ?? me.color;
  const same = partner !== null && sameName(field.draft, partner.name);
  const twins = partner !== null && sameColour(me.color, partner.color);
  const pick = (color: string) => {
    setPicked(color);
    save(async () => {
      try {
        await session.updateMe({ color });
      } finally {
        setPicked(null);
      }
    });
  };
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ');
  return (
    <LockerPage title={str('you.title')}>
      <TextField
        label={str('you.name')} value={field.draft} onChange={field.setDraft} onBlur={field.flush} onSubmit={field.flush} autoComplete="off"
        readOnly={!online} hint={online ? str('you.name.hint', { n: field.left }) : str('offline.needs')}
        error={field.why ? str(`you.name.${field.why}`) : undefined}
      />
      <SaveNote field={field} />
      {same && <p className="mt-1 text-sm text-ink-2">{str('you.name.same', { partner: names.partner })}</p>}
      <p
        className="mt-4 w-fit max-w-full break-words rounded-[1.4rem] rounded-bl-md border-2 px-4 py-2.5"
        style={{ borderColor: colour, background: `color-mix(in srgb, ${colour} 18%, var(--oh-surface))` }}
      >
        <span className="block text-sm font-bold">{field.draft || names.me}</span>
        {str('you.preview')}
      </p>
      <div className="mt-6">
        <fieldset className="lk-set">
          <legend className="lk-label mb-2 px-1">{str('you.colour')}</legend>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(max(4.25rem,22%),1fr))] gap-x-2 gap-y-3">
            {swatches(me.color).map((c) => {
              const taken = partner !== null && sameColour(partner.color, c.color);
              const mine = sameColour(colour, c.color);
              return (
                <label key={c.id} className={`relative flex flex-col items-center gap-1 text-center text-xs font-bold ${taken ? 'text-ink-2' : 'cursor-pointer'}`}>
                  <input
                    type="radio" name="locker-colour" className="peer absolute inset-x-0 top-0 h-12 w-full opacity-0"
                    checked={mine} disabled={taken || !online} onChange={() => pick(c.color)}
                  />
                  <span
                    className="grid size-12 place-items-center rounded-[45%_55%_52%_48%] text-white outline-offset-2 peer-focus-visible:outline-3 peer-focus-visible:outline-primary"
                    style={{ background: c.color, opacity: taken ? 0.45 : 1 }}
                  >
                    {mine && <Check size={24} strokeWidth={3.5} aria-hidden="true" style={{ filter: 'drop-shadow(0 1px 1px rgb(0 0 0 / 0.5))' }} />}
                  </span>
                  {taken ? str('you.colour.taken', { partner: names.partner }) : c.name}
                </label>
              );
            })}
          </div>
          {twins && <p role="status" className="mt-3 text-sm text-ink-2">{str('you.colour.same')}</p>}
        </fieldset>
      </div>
      {line}
      <SettingsGroup>
        <ActionRow label={str('you.otter')} onPress={() => setOtter(true)} />
        <RowText>{str('you.clock')} ({zone})</RowText>
      </SettingsGroup>
      {otter && <Suspense fallback={null}><OtterSheet onClose={() => setOtter(false)} /></Suspense>}
    </LockerPage>
  );
}
