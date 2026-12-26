// The home card (spec 3.9). Built from this module's own collections only: it never plays incoming calls, never
// moves the heard cursor, and does not load the goods kit.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useMe, usePartner } from '@/core/sdk';
import { cx } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { OtterAvatar, playOtterCall, usePartnerOtter } from '@/kits/pet-otter-kit';
import { useSendChirp } from './act/chirp';
import { S } from './content/strings';
import { FEATURE, useChirps, useMeDoc, useMeanings, useOpened, useParcels, usePrefsOf } from './data';
import { isQuiet, labelFor, pendingChirps, quickCalls } from './logic/chirps';
import { buildTray } from './logic/parcels';
import type { OtterCall } from './types';
import { CallGlyph } from './ui/CallGlyph';

const REST_MS = 1_800;

export default function Widget(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const theirs = usePartnerOtter();
  const [cove] = useCoveSettings();
  const parcels = useParcels();
  const opened = useOpened();
  const chirps = useChirps();
  const mine = useMeDoc();
  const meanings = useMeanings();
  const prefs = usePrefsOf(me.id);
  const send = useSendChirp();
  const [sent, setSent] = useState<OtterCall | null>(null);

  const line = useMemo(() => {
    const t = now();
    if (buildTray([], parcels, opened, me.id, t).length > 0) return S.widget.waiting;
    if (partner && !mine.loading && !isQuiet(prefs?.quietUntil, t) && pendingChirps(chirps, me.id, mine.data?.heard, t).length > 0) return S.widget.called(theirs?.name ?? S.anOtter);
    return S.widget.idle;
  }, [parcels, opened, me.id, partner, mine, prefs, chirps, theirs]);

  const call = (id: OtterCall): void => {
    if (sent !== null) return;
    setSent(id);
    setTimeout(() => setSent(null), REST_MS);
    if (!send(id)) return;
    haptics.light();
    if (!cove.quietCalls) playOtterCall(id, { memberId: me.id });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <button type="button" onClick={() => nav.open(FEATURE)}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-control text-left focus-visible:outline-3 focus-visible:outline-cove">
        <OtterAvatar memberId={partner?.id ?? me.id} size={40} />
        <span className="min-w-0 flex-1 font-bold text-ink">{line}</span>
      </button>
      {partner && (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={S.widget.quick}>
          {quickCalls(mine.data?.fav).map((id) => {
            const label = labelFor(id, meanings);
            return (
              <button key={id} type="button" onClick={() => call(id)} aria-disabled={sent !== null} aria-label={S.palette.button(id, label, partner.name)}
                className={cx('flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-control bg-cove-soft px-2 text-ink transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-cove', sent !== null && 'opacity-60')}>
                <span className="text-cove"><CallGlyph call={id} size={22} /></span>
                <span className="truncate text-sm font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
