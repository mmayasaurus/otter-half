// The photo outbox: device-local, survives reloads, uploads one item at a time in order (spec 4.8).
import { useEffect, useSyncExternalStore } from 'react';
import { get, set } from 'idb-keyval';
import { OfflineError, blobs, newId } from '@/core/sdk';
import { OUTBOX_MAX_PHOTOS, OUTBOX_MAX_TRIES, PHOTO_EDGE, THUMB_EDGE } from '../model';
import type { PhotoRef, ReplyRef } from '../model';
import { background, isOnline, people } from './env';
import { sendPhotos } from './send';
import type { Shrunk } from './shrink';

interface OutboxFile extends Shrunk { up?: { id: string; thumb: string } }
interface OutboxItem {
  key: string;
  text?: string;
  replyTo?: ReplyRef;
  inEar?: boolean;
  files: OutboxFile[];
  tries: number;
  failed?: boolean;
}
export interface OutboxView {
  key: string; text?: string; replyTo?: ReplyRef; failed: boolean;
  photos: Array<{ url: string; w: number; h: number }>;
}

const RETRY_MS = 2500;
const NONE: OutboxView[] = [];

class Outbox {
  private items: OutboxItem[] = [];
  private views: OutboxView[] = NONE;
  private readonly urls = new Map<string, string[]>();
  private readonly listeners = new Set<() => void>();
  private pumping = false;
  private closed = false;
  readonly ready: Promise<void>;

  constructor(private readonly key: string) {
    this.ready = this.restore();
  }

  private async restore(): Promise<void> {
    try {
      this.items = (await get<OutboxItem[]>(this.key)) ?? [];
    } catch (error) {
      console.warn('us-chat: this phone cannot keep photos for later; they are only held while the app is open', error);
    }
    this.changed();
  }

  private save(): Promise<void> {
    return set(this.key, this.items).catch((error: unknown) => {
      console.warn('us-chat: could not store the photo outbox on this phone', error);
    });
  }

  private changed(): void {
    for (const [key, list] of this.urls) {
      if (this.items.some((i) => i.key === key)) continue;
      list.forEach((u) => URL.revokeObjectURL(u));
      this.urls.delete(key);
    }
    this.views = this.items.map((i) => {
      let list = this.urls.get(i.key);
      if (!list) {
        list = i.files.map((f) => URL.createObjectURL(f.thumb));
        this.urls.set(i.key, list);
      }
      const { key, text, replyTo } = i;
      return { key, text, replyTo, failed: i.failed === true, photos: i.files.map((f, n) => ({ url: list[n]!, w: f.w, h: f.h })) };
    });
    this.listeners.forEach((fn) => fn());
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getView = (): OutboxView[] => this.views;

  close(): void {
    this.closed = true;
    this.items = [];
    this.changed();
  }

  /** False when the phone is already holding as many photos as it should. */
  async add(item: { files: Shrunk[]; text?: string; replyTo?: ReplyRef; inEar?: boolean }): Promise<boolean> {
    await this.ready;
    const held = this.items.reduce((n, i) => n + i.files.length, 0);
    if (held + item.files.length > OUTBOX_MAX_PHOTOS) return false;
    this.items = [...this.items, { ...item, key: newId(), tries: 0 }];
    this.changed();
    await this.save();
    this.pump();
    return true;
  }

  retry(key: string): void {
    this.patch(key, { failed: false, tries: 0 });
    background('storing the outbox', this.save());
    this.pump();
  }

  remove(key: string): void {
    this.items = this.items.filter((i) => i.key !== key);
    this.changed();
    background('storing the outbox', this.save());
  }

  private patch(key: string, change: Partial<OutboxItem>): void {
    this.items = this.items.map((i) => (i.key === key ? { ...i, ...change } : i));
    this.changed();
  }

  pump(): void {
    if (this.pumping || this.closed || !isOnline()) return;
    this.pumping = true;
    background('sending photos', this.run().finally(() => {
      this.pumping = false;
    }));
  }

  private async run(): Promise<void> {
    await this.ready;
    for (;;) {
      const item = this.items.find((i) => !i.failed);
      if (!item || this.closed || !isOnline()) return;
      try {
        await this.deliver(item);
      } catch (error) {
        // No connection is not a failed try: the next "online" starts again where this stopped.
        if (error instanceof OfflineError || error instanceof TypeError || !isOnline()) {
          setTimeout(() => this.pump(), RETRY_MS);
          return;
        }
        const tries = (this.items.find((i) => i.key === item.key)?.tries ?? 0) + 1;
        this.patch(item.key, { tries, failed: tries >= OUTBOX_MAX_TRIES });
        await this.save();
        if (tries < OUTBOX_MAX_TRIES) await new Promise((r) => setTimeout(r, RETRY_MS * tries));
      }
    }
  }

  private async deliver(item: OutboxItem): Promise<void> {
    const photos: PhotoRef[] = [];
    const files = [...item.files];
    for (const [n, f] of files.entries()) {
      let up = f.up;
      if (!up) {
        const full = await blobs.upload(f.full, { maxEdge: PHOTO_EDGE });
        const thumb = await blobs.upload(f.thumb, { maxEdge: THUMB_EDGE });
        up = { id: full.id, thumb: thumb.id };
        files[n] = { ...f, up };
        this.patch(item.key, { files: [...files] });
        await this.save();
      }
      photos.push({ id: up.id, thumb: up.thumb, w: f.w, h: f.h });
    }
    // Taken out by hand while it was uploading.
    if (this.closed || !this.items.some((i) => i.key === item.key)) return;
    await sendPhotos(photos, item.text, item.replyTo, item.inEar === true);
    this.remove(item.key);
  }
}

let current: { key: string; box: Outbox } | null = null;
export function outbox(): Outbox {
  const { me, space } = people();
  const key = `us-chat.outbox.${space.id}.${me.id}`;
  if (current?.key !== key) {
    current?.box.close();
    current = { key, box: new Outbox(key) };
  }
  return current.box;
}

export function useOutbox(): OutboxView[] {
  const box = outbox();
  return useSyncExternalStore(box.subscribe, box.getView);
}

/** Resume whatever is waiting: on opening Chat and every time the connection comes back. */
export function useOutboxPump(online: boolean): void {
  const box = outbox();
  useEffect(() => {
    if (online) box.pump();
  }, [box, online]);
}
