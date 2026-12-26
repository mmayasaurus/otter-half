// Small tidying when the lobby opens. Nothing to see (spec 4.8, 4.9 and 5.3).
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { db, now, useMe } from '@/core/sdk';
import { useSession } from '@/kits/party-play-kit';
import { DAY_MS, PLACES, PLACE_DAYS } from '../config';
import type { TaleSession } from '../logic/shelf';
import type { OpenView } from '../hooks/useShelf';
import type { Place } from '../types';

const quiet = (what: string) => (err: unknown): void => console.warn(`[party-tales] ${what}`, err);

/** Put back by one of us: read, so that it leaves my list of new pages. */
function Left({ id }: { id: string }): null {
  const { markWatched } = useSession(id);
  useEffect(() => { markWatched().catch(quiet('a tale put back')); }, [markWatched]);
  return null;
}

/** We both started the same tale; this is mine, and the other one stays. A refusal means it was just used: leave it. */
function Double({ id }: { id: string }): null {
  const { withdraw } = useSession(id);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    withdraw().catch(() => undefined);
  }, [withdraw]);
  return null;
}

async function tidyPlaces(): Promise<void> {
  const docs = await db.fetch<Place>(PLACES);
  await db.load('party-play-kit.sessions');
  const old = docs.filter((d) => now() - d.updatedAt > PLACE_DAYS * DAY_MS && !db.get('party-play-kit.sessions', d.data.sid));
  for (const d of old) await db.del(PLACES, d.id);
}

export function Housekeeping({ view }: { view: OpenView }): JSX.Element {
  const me = useMe();
  useEffect(() => { tidyPlaces().catch(quiet('old bookmarks')); }, []);
  const mine = view.doubles.filter((s: TaleSession) => s.createdBy === me.id);
  return (
    <>
      {view.left.map((s) => <Left key={s.id} id={s.id} />)}
      {view.ready ? mine.map((s) => <Double key={s.id} id={s.id} />) : null}
    </>
  );
}
