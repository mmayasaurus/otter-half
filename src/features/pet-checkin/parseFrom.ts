// The launch parameters other modules may put on `/new` (spec section 3): where "Done" returns, and which goal
// this check-in was started from. Same rules as every other Cove module. Pure.

export interface Origin { module: string; path: string }

const MODULE_ID = /^[a-z]+(-[a-z0-9]+)+$/;
const FEATURE_PATH = /^\/f\/([a-z]+(?:-[a-z0-9]+)+)(\/.*|\?.*)?$/;
const ITEM_ID = /^[\w.:-]{1,80}$/;

function asFeaturePath(value: string): Origin | null {
  const m = FEATURE_PATH.exec(value);
  if (!m) return null;
  const rest = m[2] ?? '/';
  return { module: m[1], path: rest.startsWith('?') ? `/${rest}` : rest };
}

/** A module id, or an in-app path beginning with /f/. Anything else is ignored: this never leads out of the app. */
export function parseFrom(raw: string | null | undefined): Origin | null {
  if (!raw) return null;
  if (MODULE_ID.test(raw)) return { module: raw, path: '/' };
  const plain = asFeaturePath(raw);
  if (plain) return plain;
  try {
    return asFeaturePath(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

export const parseItem = (raw: string | null | undefined): string | undefined => (raw && ITEM_ID.test(raw) ? raw : undefined);

/** `?from=…&item=…` for the next route of the flow, or '' when there is nothing to carry. */
export function carry(from: string | null | undefined, item: string | undefined): string {
  const q = new URLSearchParams();
  if (parseFrom(from) && from) q.set('from', from);
  if (item) q.set('item', item);
  const s = q.toString();
  return s ? `?${s}` : '';
}
