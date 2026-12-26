// Export, the reading half (spec 4.7, steps 1, 4 and 5): gather everything this member may see, then pack one file.
import { blobs, db, now, session } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import type { ExportDoc, ExportFile, ExportProgress, ExportRule } from '../types';
import { localDayOf } from '../platform/time';
import { APP_VERSION } from '../platform/version';
import { buildExport, exportFileName, exportReadme } from './export';
import { ZipWriter } from './zip';

export const MAX_PHOTOS = 60_000;
export const MAX_BYTES = 3.5e9;

/** The photos would not fit one file. Exporting without them always works. */
export class ExportTooBigError extends Error {
  constructor() {
    super('The photos do not fit into one file');
    this.name = 'ExportTooBigError';
  }
}

const rules = new Map<string, ExportRule>();

/** One rule per collection; registering again replaces the earlier one. */
export function registerExportRule(rule: ExportRule): void {
  rules.set(rule.collection, rule);
}

type AnyDoc = Omit<Doc, 'pending'>;

/** Groups documents by collection, in the export's own envelope. A locked one is listed without content. */
export function toExportDocs(docs: Iterable<AnyDoc>): Record<string, ExportDoc[]> {
  const out: Record<string, ExportDoc[]> = {};
  for (const d of docs) {
    (out[d.coll] ??= []).push({
      id: d.id, by: d.createdBy, at: d.createdAt, updatedAt: d.updatedAt,
      ...(d.private && !d.locked ? { private: true } : {}),
      data: d.locked ? { sealed: true } : d.data,
    });
  }
  return out;
}

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/avif': 'avif',
};

/** A photo from this phone's cache or the server; null when neither has it. */
async function fetchPhoto(id: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; ext: string } | null> {
  try {
    const url = blobs.url(id);
    const cached = 'caches' in window ? await caches.match(url) : undefined;
    const res = cached ?? (await fetch(url, { cache: 'force-cache' }));
    const type = (res.headers.get('content-type') ?? '').split(';')[0];
    if (!res.ok || !type.startsWith('image/')) return null;
    return { bytes: new Uint8Array(await res.arrayBuffer()), ext: EXTENSIONS[type] ?? 'bin' };
  } catch {
    return null; // no connection, or the photo is gone: it is listed as missing
  }
}

export interface BuiltExport {
  file: Blob;
  name: string;
  /** What went in, for the lines under the button. */
  json: ExportFile;
}

export async function buildExportFile(o: { photos: boolean; onProgress?(p: ExportProgress): void }): Promise<BuiltExport> {
  const { space, me, partner } = session.get();
  if (!space || !me) throw new Error('meta-settings: an export needs a signed-in member');
  o.onProgress?.({ phase: 'reading', done: 0, total: 1 });
  // What this phone still has to send goes along; a queue that will not empty must not hold the file up.
  await Promise.race([db.flush(), new Promise((resolve) => setTimeout(resolve, 3_000))]);
  const { docs } = await session.exportAll();
  const at = now();
  const { json, photoIds } = buildExport({
    me: me.id,
    members: space.members.map(({ id, name, color }) => ({ id, name, color })),
    raft: { id: space.id, name: space.name, pairedAt: partner ? Math.max(me.joinedAt, partner.joinedAt) : null },
    appVersion: APP_VERSION, nowMs: at, complete: true, lastSyncAt: at,
    collections: toExportDocs(docs),
    rules: [...rules.values()],
  });
  const text = () => `${JSON.stringify(json, null, 2)}\n`;
  const named = (ext: 'json' | 'zip') => exportFileName(space.name, localDayOf(at), ext);
  if (!o.photos) {
    o.onProgress?.({ phase: 'packing', done: 0, total: 1 });
    return { file: new Blob([text()], { type: 'application/json' }), name: named('json'), json };
  }

  if (photoIds.length > MAX_PHOTOS) throw new ExportTooBigError();
  const zip = new ZipWriter(new Date(at));
  json.photos.included = true;
  for (const [i, blobId] of photoIds.entries()) {
    o.onProgress?.({ phase: 'photos', done: i, total: photoIds.length });
    const photo = await fetchPhoto(blobId); // one at a time: an old phone holds one photo in memory, not all
    if (!photo) {
      json.photos.missing.push(blobId);
      continue;
    }
    if (zip.size + photo.bytes.length > MAX_BYTES) throw new ExportTooBigError();
    const path = `photos/${blobId}.${photo.ext}`;
    zip.add(path, photo.bytes);
    json.photos.files.push({ blobId, path, bytes: photo.bytes.length });
  }
  o.onProgress?.({ phase: 'packing', done: 0, total: 1 });
  zip.add('raft.json', new TextEncoder().encode(text()));
  zip.add('README.txt', new TextEncoder().encode(exportReadme(json, localDayOf(at))));
  return { file: zip.finish(), name: named('zip'), json };
}

export async function exportRaft(o: { photos: boolean; onProgress?(p: ExportProgress): void }): Promise<{ file: Blob; name: string }> {
  const { file, name } = await buildExportFile(o);
  return { file, name };
}

/**
 * How many photos an export would hold and roughly how big they are. The server lists sizes for my own uploads only,
 * so the total is scaled up from those.
 */
export async function countPhotos(): Promise<{ count: number; bytes: number }> {
  const bundle = await session.exportAll();
  const { space, me } = session.get();
  if (!space || !me) return { count: 0, bytes: 0 };
  const { photoIds } = buildExport({
    me: me.id, members: [], raft: { id: space.id, name: space.name, pairedAt: null }, appVersion: APP_VERSION, nowMs: now(),
    complete: true, lastSyncAt: null, collections: toExportDocs(bundle.docs), rules: [...rules.values()],
  });
  const sizes = new Map(bundle.blobs.map((b) => [b.id, b.size]));
  const mine = photoIds.flatMap((id) => sizes.get(id) ?? []);
  const average = mine.length ? mine.reduce((a, b) => a + b, 0) / mine.length : 250_000;
  return { count: photoIds.length, bytes: Math.round(average * photoIds.length) };
}
