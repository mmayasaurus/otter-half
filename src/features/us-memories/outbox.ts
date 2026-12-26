// Photos that are on this phone but not on the server yet (spec 4.5). Kept in IndexedDB so they survive a reload,
// sent one at a time, and written down after every upload so nothing goes up twice.
import type { BlobId, LocalDay, UsRef } from '@/kits/us-common-kit';
import { OUTBOX_MAX_PHOTOS, PHOTOS_MAX, PHOTO_EDGE, PHOTO_QUALITY, THUMB_EDGE, THUMB_QUALITY, UPLOAD_TRIES, type PhotoInfo } from './model';

/** A photo already shrunk to its two sizes. */
export interface StagedPhoto { slot: string; full: Blob; thumb: Blob; w: number; h: number }
export interface OutboxFile extends StagedPhoto { fullId?: BlobId; thumbId?: BlobId }
export type OutboxTarget = { type: 'memory' | 'laugh'; kid: string; source: UsRef };
export interface OutboxItem {
  key: string;
  target: OutboxTarget;
  /** the final order: blob ids, and 'local:<slot>' for what is still here */
  order: string[];
  files: OutboxFile[];
  tries: number;
  failed?: boolean;
}

const LOCAL = 'local:';
export const localEntry = (slot: string): string => LOCAL + slot;
export const slotOfEntry = (entry: string): string | null => (entry.startsWith(LOCAL) ? entry.slice(LOCAL.length) : null);

/** The order with every uploaded file's real id in place of its slot. Files that have none yet drop out. */
export function resolveOrder(order: readonly string[], files: readonly Pick<OutboxFile, 'slot' | 'fullId'>[]): BlobId[] {
  const out: BlobId[] = [];
  for (const entry of order) {
    const slot = slotOfEntry(entry);
    const id = slot === null ? entry : files.find((f) => f.slot === slot)?.fullId;
    if (id && !out.includes(id)) out.push(id);
  }
  return out.slice(0, PHOTOS_MAX);
}

export function infoOf(files: readonly OutboxFile[]): Record<BlobId, PhotoInfo> {
  const out: Record<BlobId, PhotoInfo> = {};
  for (const f of files) if (f.fullId && f.thumbId) out[f.fullId] = { t: f.thumbId, w: f.w, h: f.h };
  return out;
}

/** 'gone': the memory was deleted meanwhile. 'wait': this phone cannot see it yet. */
export type Landing = 'landed' | 'gone' | 'wait';

export interface OutboxIO {
  read(): Promise<OutboxItem[]>;
  write(items: OutboxItem[]): Promise<void>;
  upload(photo: Blob, opts: { maxEdge: number; quality: number }): Promise<{ id: BlobId }>;
  remove(id: BlobId): Promise<void>;
  land(target: OutboxTarget, photos: BlobId[], info: Record<BlobId, PhotoInfo>): Promise<Landing>;
  online(): boolean;
  /** true for "no connection": costs no try */
  isOffline(e: unknown): boolean;
  /** 'day': no more uploads today. 'size': this picture will never fit. */
  limitOf(e: unknown): 'day' | 'size' | null;
  today(): LocalDay;
  newKey(): string;
  /** the picture is on the server (or thrown away): its object URLs can go */
  release?(slot: string): void;
}

export class Outbox {
  readonly ready: Promise<void>;
  private items: readonly OutboxItem[] = [];
  private listeners = new Set<() => void>();
  private running = false;
  private again = false;
  /** the day the server said "enough for today" */
  private restingOn: LocalDay | null = null;
  private saving: Promise<void> = Promise.resolve();
  private landed = new Map<string, BlobId>();

  constructor(private readonly io: OutboxIO) {
    this.ready = io.read().then((stored) => {
      if (stored.length > 0) this.publish([...stored, ...this.items]);
    });
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  snapshot = (): readonly OutboxItem[] => this.items;

  waiting(): number {
    return this.items.reduce((sum, i) => sum + i.files.length, 0);
  }
  /** true while the rest of the photos wait for tomorrow */
  resting = (): boolean => this.restingOn !== null;
  room(): number {
    return Math.max(0, OUTBOX_MAX_PHOTOS - this.waiting());
  }

  /**
   * Set the photos of one keepsake. Files that left the order are dropped, uploaded or not. Resolves with the ids that
   * are already on the server, in order: what the keepsake itself may hold right now.
   */
  async put(target: OutboxTarget, order: readonly string[], staged: readonly StagedPhoto[] = []): Promise<BlobId[]> {
    await this.ready;
    const settled = order.map((entry) => {
      const slot = slotOfEntry(entry);
      return (slot !== null && this.landed.get(slot)) || entry;
    });
    const old = this.items.find((i) => i.target.kid === target.kid);
    const known = new Map<string, OutboxFile>([...staged, ...(old?.files ?? [])].map((f) => [f.slot, f]));
    const files = settled.flatMap((entry) => known.get(slotOfEntry(entry) ?? '') ?? []);
    const dropped = (old?.files ?? []).filter((f) => !files.some((g) => g.slot === f.slot));
    const rest = this.items.filter((i) => i !== old);
    if (files.length > 0) {
      const item: OutboxItem = { key: old?.key ?? this.io.newKey(), target, order: settled, files, tries: 0 };
      await this.commit([...rest, item]);
    } else if (old) await this.commit(rest);
    await this.discard(dropped);
    return settled.filter((entry) => slotOfEntry(entry) === null);
  }

  /** The keepsake is being deleted. */
  async drop(kid: string): Promise<void> {
    await this.ready;
    const gone = this.items.filter((i) => i.target.kid === kid);
    if (gone.length === 0) return;
    await this.commit(this.items.filter((i) => i.target.kid !== kid));
    await this.discard(gone.flatMap((i) => i.files));
  }

  async retryFailed(): Promise<void> {
    await this.ready;
    await this.commit(this.items.map((i) => (i.failed ? { ...i, tries: 0, failed: false } : i)));
    await this.run();
  }
  async dropFailed(): Promise<void> {
    await this.ready;
    const failed = this.items.filter((i) => i.failed);
    await this.commit(this.items.filter((i) => !i.failed));
    await this.discard(failed.flatMap((i) => i.files));
  }

  /** Send what can be sent. Safe to call as often as you like. */
  async run(): Promise<void> {
    if (this.running) {
      this.again = true;
      return;
    }
    if (this.restingOn !== null) {
      if (this.restingOn === this.io.today()) return;
      this.rest(null);
    }
    this.running = true;
    try {
      await this.ready;
      do {
        this.again = false;
        const later = new Set<string>();
        for (;;) {
          const next = this.items.find((i) => !i.failed && !later.has(i.key));
          if (!next || !this.io.online()) break;
          const result = await this.send(next.key);
          if (result === 'pause') return;
          if (result === 'wait') later.add(next.key);
        }
      } while (this.again);
    } finally {
      this.running = false;
    }
  }

  private find(key: string): OutboxItem | undefined {
    return this.items.find((i) => i.key === key);
  }

  private async send(key: string): Promise<'done' | 'pause' | 'wait'> {
    try {
      for (;;) {
        const item = this.find(key);
        if (!item) return 'done';
        const file = item.files.find((f) => !f.fullId || !f.thumbId);
        if (file) {
          await this.uploadNext(key, file);
          continue;
        }
        const result = await this.io.land(item.target, resolveOrder(item.order, item.files), infoOf(item.files));
        if (result === 'wait') return 'wait';
        if (result === 'gone') {
          await this.commit(this.items.filter((i) => i.key !== key));
          await this.discard(item.files);
          return 'done';
        }
        // The form may have changed the item while it landed: then it goes round once more.
        if (this.find(key) !== item) continue;
        for (const f of item.files) if (f.fullId) this.landed.set(f.slot, f.fullId);
        await this.commit(this.items.filter((i) => i.key !== key));
        for (const f of item.files) this.io.release?.(f.slot);
        return 'done';
      }
    } catch (e) {
      if (this.io.isOffline(e)) return 'pause';
      const limit = this.io.limitOf(e);
      if (limit === 'day') {
        this.rest(this.io.today());
        return 'pause';
      }
      console.warn('[us-memories] a photo did not go up:', e);
      const item = this.find(key);
      if (item) {
        const tries = item.tries + 1;
        const failed = limit === 'size' || tries >= UPLOAD_TRIES;
        await this.commit(this.items.map((i) => (i.key === key ? { ...i, tries, failed } : i)));
      }
      return 'done';
    }
  }

  private async uploadNext(key: string, file: OutboxFile): Promise<void> {
    const which = file.fullId ? 'thumbId' : 'fullId';
    const { id } = which === 'fullId'
      ? await this.io.upload(file.full, { maxEdge: PHOTO_EDGE, quality: PHOTO_QUALITY })
      : await this.io.upload(file.thumb, { maxEdge: THUMB_EDGE, quality: THUMB_QUALITY });
    const stillWanted = this.find(key)?.files.some((f) => f.slot === file.slot);
    if (!stillWanted) {
      await this.removeQuietly(id);
      return;
    }
    await this.commit(this.items.map((i) => (i.key !== key ? i : {
      ...i, files: i.files.map((f) => (f.slot === file.slot ? { ...f, [which]: id } : f)),
    })));
  }

  private async discard(files: readonly OutboxFile[]): Promise<void> {
    for (const f of files) this.io.release?.(f.slot);
    await Promise.all(files.flatMap((f) => [f.fullId, f.thumbId]).map((id) => (id ? this.removeQuietly(id) : undefined)));
  }
  /** An orphaned blob is acceptable; a failed clean-up must not stop anything (4.8). */
  private async removeQuietly(id: BlobId): Promise<void> {
    await this.io.remove(id).catch((e: unknown) => {
      if (!this.io.isOffline(e)) console.warn('[us-memories] could not remove a photo:', e);
    });
  }

  private rest(day: LocalDay | null): void {
    this.restingOn = day;
    this.listeners.forEach((fn) => fn());
  }
  private publish(items: readonly OutboxItem[]): void {
    this.items = items;
    this.listeners.forEach((fn) => fn());
  }
  private commit(items: readonly OutboxItem[]): Promise<void> {
    this.publish(items);
    const saved = this.saving.then(() => this.io.write([...this.items]));
    this.saving = saved.catch(() => undefined);
    return saved;
  }
}
