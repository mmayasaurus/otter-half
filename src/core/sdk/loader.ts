// Collects the collections that are asked for at about the same moment into one request. An app start asks for
// more than a hundred of them; one round trip answers all.
//
// Entries wait for a short window, and for as long as a request is already on its way (up to `patience`). The
// server answers the queries in order and may stop early when the answer gets too long: the rest is asked again.

import type { DocsPage, DocsQuery } from './protocol';
import { ApiError } from './types';

export interface LoaderOpts {
  /** how long the first query waits for company (ms) */
  window?: number;
  /** how long a query waits behind a request that is on its way before it gets one of its own (ms) */
  patience?: number;
  /** most queries in one request */
  max: number;
}

interface Entry {
  query: DocsQuery;
  resolve(page: DocsPage): void;
  reject(err: unknown): void;
}

/** `ask` answers the first n ≥ 1 queries it is given, in order. */
export function createDocsLoader(
  ask: (queries: DocsQuery[]) => Promise<DocsPage[]>,
  { window = 15, patience = 1_000, max }: LoaderOpts,
): (query: DocsQuery) => Promise<DocsPage> {
  let queue: Entry[] = [];
  let onTheWay = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function arm(ms: number): void {
    if (timer) clearTimeout(timer);
    timer = queue.length ? setTimeout(send, ms) : null;
  }

  function send(): void {
    timer = null;
    const batch = queue.slice(0, max);
    queue = queue.slice(max);
    if (!batch.length) return;
    onTheWay++;
    void ask(batch.map((entry) => entry.query))
      .then(
        (pages) => {
          if (!Array.isArray(pages) || !pages.length) throw new ApiError('internal', 'The server sent an unusable answer');
          batch.forEach((entry, i) => {
            const page = pages[i];
            if (page) entry.resolve(page);
          });
          queue = [...batch.slice(pages.length), ...queue];
        },
      )
      .catch((err: unknown) => {
        for (const entry of batch) entry.reject(err);
      })
      .finally(() => {
        onTheWay--;
        arm(0); // whatever gathered meanwhile, and follow-up pages of what was just answered
      });
    arm(patience); // more than fits into one request, and nobody waits for ever behind a slow one
  }

  return (query) =>
    new Promise<DocsPage>((resolve, reject) => {
      queue.push({ query, resolve, reject });
      if (!timer) arm(onTheWay ? patience : window);
    });
}
