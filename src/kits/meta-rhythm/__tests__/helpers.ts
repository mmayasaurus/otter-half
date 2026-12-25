import type { Server } from './two-phones';

/** Day documents written straight to the server, as if from earlier days. */
export function dayDocs(server: Server, days: readonly string[], fields: Record<string, unknown>): void {
  for (const day of days) {
    server.docs.set(`meta-rhythm.days/${day}`, { data: { day, ...fields }, rev: 1, createdBy: 'a', private: false });
  }
  server.changed();
}
