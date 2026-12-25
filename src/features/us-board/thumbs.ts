// Small pictures of doodles kept on this phone (spec 4.10), so cards and the Home widget never start blank.
import { useEffect, useState } from 'react';
import { delMany, entries, get, set } from 'idb-keyval';
import { PAPER, PAPER_H, PAPER_W } from './inks';
import { paintAll } from './paint';
import type { StrokeRow } from './types';

const PREFIX = 'us-board.thumb.';
const KEEP = 40;

interface Thumb {
  sig: string;
  png: Blob;
  at: number;
}

const urls = new Map<string, { sig: string; url: string }>();
const listeners = new Map<string, Set<() => void>>();

function remember(id: string, sig: string, png: Blob): void {
  const old = urls.get(id);
  urls.set(id, { sig, url: URL.createObjectURL(png) });
  listeners.get(id)?.forEach((fn) => fn());
  if (old) setTimeout(() => URL.revokeObjectURL(old.url), 2000); // an <img> may still be swapping
}

/** Address of the cached picture, or null. Reads the device store once per doodle. */
export function useThumb(id: string | null): string | null {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!id) return;
    const update = (): void => bump((n) => n + 1);
    let set_ = listeners.get(id);
    if (!set_) listeners.set(id, (set_ = new Set()));
    set_.add(update);
    if (!urls.has(id)) {
      get<Thumb>(PREFIX + id)
        .then((t) => {
          if (t && !urls.has(id)) remember(id, t.sig, t.png);
        })
        .catch(() => undefined); // no device storage: the card paints from its strokes instead
    }
    return () => void set_.delete(update);
  }, [id]);
  return id ? (urls.get(id)?.url ?? null) : null;
}

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

/** Keep a finished card painting for next time, unless the kept one already shows the same strokes. */
export async function saveThumb(id: string, sig: string, canvas: HTMLCanvasElement, at: number): Promise<void> {
  if (urls.get(id)?.sig === sig || canvas.width === 0) return;
  try {
    const png = await toBlob(canvas);
    if (!png) return;
    remember(id, sig, png);
    await set(PREFIX + id, { sig, png, at } satisfies Thumb);
    const mine = (await entries<string, Thumb>()).filter(([k]) => typeof k === 'string' && k.startsWith(PREFIX));
    if (mine.length > KEEP) await delMany(mine.sort((a, b) => b[1].at - a[1].at).slice(KEEP).map(([k]) => k));
  } catch {
    /* no device storage: only this visit keeps the picture */
  }
}

/** A 1,000-pixel picture of the whole sheet, paper included, for a keepsake. */
export async function sheetPng(strokes: readonly StrokeRow[]): Promise<Blob | null> {
  const ink = document.createElement('canvas');
  ink.width = PAPER_W;
  ink.height = PAPER_H;
  paintAll(ink, strokes);
  const sheet = document.createElement('canvas');
  sheet.width = PAPER_W;
  sheet.height = PAPER_H;
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAPER_W, PAPER_H);
  ctx.drawImage(ink, 0, 0);
  return toBlob(sheet);
}
