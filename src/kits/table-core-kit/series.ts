// Best-of series (spec 4.20). `TABLE_CAPS.series` is false in this build: reading works, starting one does not.
import { MESSAGES } from './copy';
import { usePortCollection } from './port';
import { TableError } from './types';
import type { ModuleId, Series } from './types';

const SERIES = 'table-core-kit.series';

/** Rejects with TableError('unavailable') until series are built. */
export function startSeries(_game: ModuleId | 'mixed', _bestOf: 3 | 5 | 7): Promise<Series> {
  return Promise.reject(new TableError('unavailable', MESSAGES.unavailable));
}

export function useSeries(id: string | undefined): Series | null {
  const { docs } = usePortCollection<Series>(SERIES);
  return (id && docs.find((d) => d.id === id)?.data) || null;
}
