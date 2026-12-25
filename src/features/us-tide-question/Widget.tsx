// Tide Question — the Home card. It only reads: opening the feature is what deals a day.
import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { go, link } from '@/core/nav';
import { now, useCollection, useMe, usePartner } from '@/core/sdk';
import { useMySetting, useToday } from '@/core/services';
import { fill, normDay, widgetState } from './logic';
import { DAYS, FEATURE, ROLLOVER_CHECK_MS, SET_DELIVER_AT, SET_INVITE, dayPath } from './model';
import type { TideDay } from './model';

const minutesNow = (): number => {
  const d = new Date(now());
  return d.getHours() * 60 + d.getMinutes();
};

export default function Widget(): ReactElement {
  const me = useMe();
  const partner = usePartner();
  const today = useToday();
  const { docs } = useCollection<Partial<TideDay>>(DAYS);
  const [deliverAt] = useMySetting<string | null>(SET_DELIVER_AT, null);
  const [invite] = useMySetting<boolean>(SET_INVITE, true);
  const [minutes, setMinutes] = useState(minutesNow);
  useEffect(() => {
    const timer = setInterval(() => setMinutes(minutesNow()), ROLLOVER_CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  const partnerName = partner?.name ?? 'Your partner';
  const state = useMemo(() => widgetState({
    days: docs.filter((d) => d.data).map((d) => normDay(d.id, d.data)), me: me.id, partner: partner?.id ?? null, partnerName, today,
    minutesNow: minutes, deliverAt, invite, render: (text) => fill(text, { me: me.name, partner: partner?.name ?? 'your partner' }),
  }), [docs, me.id, me.name, partner?.id, partner?.name, partnerName, today, minutes, deliverAt, invite]);
  const { dayId } = state;
  // A pair that is ready opens its own day; for everything else the frame's own tap opens the feature.
  if (dayId) {
    return (
      <button type="button" data-kind={state.kind} className="flex min-h-11 w-full items-center gap-2 rounded-control bg-accent-soft px-3 py-2 text-left font-bold text-ink" onClick={() => go(link(FEATURE, dayPath(dayId)))}>
        <span className="min-w-0 flex-1">{state.text}</span>
        <ChevronRight size={18} aria-hidden="true" className="flex-none text-ink-2" />
      </button>
    );
  }
  return (
    <div data-kind={state.kind} className="flex flex-col gap-1">
      <p className="font-semibold text-ink [overflow-wrap:anywhere]">{state.text}</p>
      {state.sub && <p className="text-sm text-ink-2 [overflow-wrap:anywhere]">{state.sub}</p>}
    </div>
  );
}
