// The Calendar's documents as plain rows, and who is looking. Everything above this file works with rows.
import { useMemo } from 'react';
import { useCollection, useMembers, type Doc, type Json, type Member } from '@/core/sdk';
import { deviceZone } from '@/core/services';
import { useKeyDates, useUs, type KeyDate, type TogetherProfile } from '@/kits/us-common-kit';
import {
  EVENTS, EXCEPTIONS, SURPRISES, type CalEvent, type CalException, type LocalDay, type MemberId, type Row, type SurprisePlan,
} from '../model';
import type { ApartCtx } from '../logic/time';

export const toRows = <T,>(docs: readonly Doc<T>[]): Row<T>[] =>
  docs.filter((d) => d.data !== null && typeof d.data === 'object').map((d) => ({ id: d.id, data: d.data, pending: d.pending, createdAt: d.createdAt }));

/** For writes nobody awaits: a refused write is rolled back and shown by the platform; say why in the console. */
export function background(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn(`us-calendar: ${what} did not go through`, error));
}
/** Plain data is JSON by construction; our interfaces only lack the index signature. */
export const json = (v: object): Json => JSON.parse(JSON.stringify(v)) as Json;

export interface Actor {
  me: Member;
  partner: Member | null;
  today: LocalDay;
  /** the zone this phone is in */
  tz: string;
}

export interface CalendarCore extends Actor {
  profile: TogetherProfile;
  /** every member id, mine first */
  members: MemberId[];
  zoneOf(m: MemberId): string;
  apart: ApartCtx;
  events: Row<CalEvent>[];
  exceptions: Row<CalException>[];
  /** real plans of my own wrapped surprises, by event id */
  plans: Map<string, SurprisePlan>;
  dates: KeyDate[];
  /** the removed ones too */
  allDates: KeyDate[];
  loading: boolean;
}

export function useCalendarCore(): CalendarCore {
  const { me, partner, profile, today } = useUs();
  const members = useMembers();
  const events = useCollection<CalEvent>(EVENTS);
  const exceptions = useCollection<CalException>(EXCEPTIONS);
  const surprises = useCollection<SurprisePlan>(SURPRISES);
  const kitDates = useKeyDates({ includeRemoved: true });
  const tz = deviceZone();

  const eventRows = useMemo(() => toRows(events.docs), [events.docs]);
  const exceptionRows = useMemo(() => toRows(exceptions.docs), [exceptions.docs]);
  const plans = useMemo(() => new Map(toRows(surprises.docs).map((r) => [r.id, r.data])), [surprises.docs]);
  // The kit adds the couple's own day by itself; here it is a countdown like the others, so it gets their words.
  const allDates = useMemo(
    () => kitDates.map((d) => (d.fixed === 'together-since' ? { ...d, title: 'Our anniversary', emoji: '🦦' } : d)),
    [kitDates],
  );
  const dates = useMemo(() => allDates.filter((d) => d.deletedAt == null), [allDates]);
  const loading = events.loading || exceptions.loading;
  return useMemo<CalendarCore>(() => {
    const zoneOf = (m: MemberId): string => (m === me.id ? tz : (profile.places[m]?.tz ?? tz));
    return {
      me, partner, today, tz, profile, loading, dates, allDates, plans, zoneOf,
      members: [me.id, ...members.filter((m) => m.id !== me.id).map((m) => m.id)],
      events: eventRows,
      exceptions: exceptionRows,
      apart: {
        apartMode: profile.apartMode,
        myTz: profile.places[me.id]?.tz ?? tz,
        deviceTz: tz,
        partner: partner ? { name: partner.name, tz: profile.places[partner.id]?.tz ?? tz } : null,
      },
    };
  }, [me, partner, members, today, tz, profile, loading, dates, allDates, plans, eventRows, exceptionRows]);
}
