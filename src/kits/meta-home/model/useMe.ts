// My private document (spec 5.3): normalised reads, private merges.
import { useEffect, useMemo, useState } from 'react';
import { COLL } from '../config';
import { EMPTY_ME, normalizeMe } from '../logic';
import { port } from '../port';
import type { MeDoc } from '../types';
import { report } from '../touch/sendTouch';

/** Merge patch for `meta-home.me/{me}`: null removes a field, `dismissed` and `coach` merge per key. */
export type MePatch = {
  [K in keyof MeDoc]?: K extends 'dismissed' | 'coach' ? { [key: string]: string | null } | null : MeDoc[K];
};

export function patchMe(patch: MePatch): void {
  const p = port();
  const me = p.me();
  if (!me) return;
  p.db.merge(COLL.me, me.id, patch, { private: true }).catch(report('private note'));
}

export function readMe(): MeDoc {
  const p = port();
  const me = p.me();
  return me ? normalizeMe(p.db.get<MeDoc>(COLL.me, me.id)) : EMPTY_ME;
}

/**
 * `ready`: the document has been read from the server (or, offline, from the cache), so an empty one really is
 * empty and may be written to.
 */
export function useMeDoc(): { me: MeDoc; ready: boolean } {
  const p = port();
  const id = p.useMe()?.id;
  const { docs } = p.db.useDocs<MeDoc>(COLL.me);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    p.db.load(COLL.me).then(
      () => alive && setReady(true),
      () => alive && setReady(true),
    );
    return () => {
      alive = false;
    };
  }, [p]);
  const raw = docs.find((d) => d.id === id)?.data;
  return { me: useMemo(() => normalizeMe(raw), [raw]), ready };
}
