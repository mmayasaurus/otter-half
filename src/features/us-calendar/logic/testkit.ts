// Builders for unit tests.
import type { CalEvent, CalException, LocalDay, Occ, OccPatch, Row, Rule } from '../model';
import { buildOcc } from './expand';

export const ME = 'm-ana';
export const YOU = 'm-ben';
export const event = (id: string, data: Partial<CalEvent> & { day: LocalDay }): Row<CalEvent> =>
  ({ id, data: { v: 1, title: id, kind: 'plain', who: 'both', allDay: !data.start, ...data } });
export const exception = (eventId: string, occDay: LocalDay, patch: OccPatch | null, more: Partial<CalException> = {}): Row<CalException> =>
  ({ id: `${eventId}.${occDay}`, data: { v: 1, eventId, occDay, patch, ...more } });
export const occ = (id: string, data: Partial<CalEvent> & { day: LocalDay }): Occ => buildOcc(event(id, data), null);
export const weekly = (anchor: LocalDay, weekdays: number[], every = 1, until?: LocalDay): Rule =>
  ({ mode: 'schedule', every, unit: 'week', weekdays, anchor, ...(until ? { until } : {}) });
