// Watches for the moment a book can be bound and binds it, exactly once between two phones (spec 4.8).
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, now, useConnection, useMe } from '@/core/sdk';
import { BIND_BACKUP_MS, COLL } from '../config';
import { linesNow, putBook } from '../data';
import { fallbackTitle } from '../logic/dice';
import { buildBook, missingTurns } from '../logic/book';
import type { MetaDoc, TitleInfo, Yarn } from '../logic/types';
import { useDice } from './useDice';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });
const NONE: string[] = [];

export interface Binding {
  busy: boolean;
  failed: boolean;
  bind(): Promise<void>;
  /** I just made the deciding choice, so this phone need not wait for the other one. */
  mineToBind(): void;
}

export function useBind(i: { yarn: Yarn | null; meta: MetaDoc | undefined; title: TitleInfo; ready: 'together' | 'solo' | null; settled: boolean }): Binding {
  const { yarn, ready, settled } = i;
  const me = useMe();
  const { online } = useConnection();
  const dice = useDice(yarn?.config.dice ?? NONE);
  const latest = useRef({ ...i, dice });
  latest.current = { ...i, dice };
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);

  const bind = useCallback(async () => {
    const id = latest.current.yarn?.id;
    if (!id || running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      // The book replaces the loose lines, so it is never made from half of them.
      await db.load(COLL.lines);
      if (latest.current.yarn && missingTurns(latest.current.yarn, linesNow(id)).length > 0) await sleep(BIND_BACKUP_MS);
      const { yarn: y, meta, title, ready: can, dice: d } = latest.current;
      if (!y || !can) return;
      const fallback = fallbackTitle(y.config.dice.slice(0, 2).map(d.labelOf));
      if (await putBook(id, buildBook({ yarn: y, lines: linesNow(id), meta, title, fallback, now: now(), by: me.id })) === 'offline') setFailed(true);
    } catch (err) {
      console.warn('[party-yarn] the book could not be bound', err);
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [me.id]);

  const decided = useRef(false);
  const mineToBind = useCallback(() => { decided.current = true; }, []);
  const together = ready === 'together' && dice.ready;
  // True as soon as I came in, or true because of me: go. Otherwise the other phone is on it.
  const watched = useRef(false);
  useEffect(() => {
    if (settled && ready !== 'together') watched.current = true;
    if (!together || !online) return undefined;
    const timer = setTimeout(() => { void bind(); }, watched.current && !decided.current ? BIND_BACKUP_MS : 0);
    return () => clearTimeout(timer);
  }, [settled, ready, together, online, bind]);
  return { busy, failed, bind, mineToBind };
}
