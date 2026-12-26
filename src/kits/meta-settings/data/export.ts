// Export, the pure half (spec 4.7, steps 2, 3 and 6): what goes into the file and what never does. No I/O.
import type { BuildExportInput, DayKey, ExportDoc, ExportFile, ExportRule, MemberId } from '../types';
import { str } from '../strings';

/** Where the platform keeps each member's side of a two-key switch; see README, "One store of record". */
export const OPTINS = 'core.optins';
export const CONSENT = 'meta-settings.consent';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const addressedTo = (doc: ExportDoc, me: MemberId): boolean => isRecord(doc.data) && doc.data.to === me;
const onlyMine = (doc: ExportDoc, me: MemberId): ExportDoc | null => (doc.by === me ? doc : null);
const onlyMyNotices = (doc: ExportDoc, me: MemberId): ExportDoc | null => (addressedTo(doc, me) ? doc : null);

/** Rules every export starts with. Modules add theirs with registerExportRule. */
export const BUILT_IN_RULES: readonly ExportRule[] = Object.freeze([
  { collection: 'core.inbox', redact: onlyMyNotices },
  { collection: 'meta-notify.inbox', redact: onlyMyNotices },
  { collection: 'meta-notify.notices', redact: onlyMyNotices },
  { collection: 'meta-notify.acks', include: false },
  { collection: 'meta-settings.flags', redact: onlyMine },
]);

/** Ids of stored photos: 32 letters and digits, on their own or inside a blob address. */
const BLOB_ID = /^[A-Za-z0-9]{32}$/;
const BLOB_URL = /\/api\/blobs\/([A-Za-z0-9]{32})(?![A-Za-z0-9])/g;

export function scanPhotoRefs(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') {
    if (BLOB_ID.test(value)) out.add(value);
    else if (value.includes('/api/blobs/')) for (const m of value.matchAll(BLOB_URL)) out.add(m[1]);
  } else if (Array.isArray(value)) {
    for (const v of value) scanPhotoRefs(v, out);
  } else if (isRecord(value)) {
    for (const v of Object.values(value)) scanPhotoRefs(v, out);
  }
  return out;
}

/**
 * Two-key switches, without ever writing down the other key. Not a rule: it needs both keys to work out `active`,
 * and it must hold whatever rules are passed in.
 */
function redactKeys(collections: Record<string, ExportDoc[]>, me: MemberId): Record<string, ExportDoc[]> {
  const mine = new Map<string, boolean>();
  const theirs = new Map<string, boolean>();
  const turnedAt = new Map<string, number>();
  for (const doc of collections[OPTINS] ?? []) {
    if (!isRecord(doc.data) || typeof doc.data.key !== 'string') continue;
    (doc.data.member === me ? mine : theirs).set(doc.data.key, doc.data.on === true);
    if (doc.data.member === me) turnedAt.set(doc.data.key, doc.updatedAt);
  }
  const out = { ...collections };
  if (out[OPTINS]) {
    out[OPTINS] = out[OPTINS].flatMap((doc) => {
      if (!isRecord(doc.data) || doc.data.member !== me || typeof doc.data.key !== 'string') return [];
      const key = doc.data.key;
      const on = mine.get(key) === true;
      return [{ ...doc, data: { key, mine: on, active: on && theirs.get(key) === true } }];
    });
  }
  if (out[CONSENT]) {
    // Who made this shared document, and when, would give the other key away: only my own turning of mine is told, and
    // a switch I never touched is left out.
    out[CONSENT] = out[CONSENT].flatMap(({ id }) => {
      const at = turnedAt.get(id);
      if (at === undefined) return [];
      const on = mine.get(id) === true;
      return [{ id, by: me, at, updatedAt: at, data: { mine: on, active: on && theirs.get(id) === true } }];
    });
  }
  return out;
}

const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());

/** Everything exportRaft decides, with no I/O. */
export function buildExport(input: BuildExportInput): { json: ExportFile; photoIds: string[] } {
  const { me } = input;
  const rulesOf = new Map<string, ExportRule[]>();
  for (const rule of [...BUILT_IN_RULES, ...input.rules]) {
    rulesOf.set(rule.collection, [...(rulesOf.get(rule.collection) ?? []), rule]);
  }

  const photoIds = new Set<string>();
  const collections: Record<string, ExportDoc[]> = {};
  const source = redactKeys(input.collections, me);
  for (const name of Object.keys(source).sort()) {
    const rules = rulesOf.get(name) ?? [];
    if (rules.some((r) => r.include === false)) continue;
    const redactors = rules.flatMap((r) => (r.redact ? [r.redact.bind(r)] : []));
    const photoRefs = rules.findLast((r) => r.photoRefs)?.photoRefs;
    const kept: ExportDoc[] = [];
    for (const doc of source[name]) {
      // The private lock comes first and nothing after it can bring a document back.
      if (doc.private && doc.by !== me) continue;
      let next: ExportDoc | null = doc;
      if (redactors.length > 0) {
        for (const redact of redactors) next = next && redact(next, me);
      } else if (doc.by !== me && isRecord(doc.data) && doc.data.sealed === true) {
        next = { ...doc, data: { sealed: true } };
      }
      if (!next) continue;
      kept.push(next);
      for (const id of photoRefs ? photoRefs(next) : scanPhotoRefs(next.data)) photoIds.add(id);
    }
    if (kept.length > 0) collections[name] = kept.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  const name = input.members.find((m) => m.id === me)?.name ?? '';
  const json: ExportFile = {
    format: 'otter-half.export',
    version: 1,
    exportedAt: new Date(input.nowMs).toISOString(),
    exportedBy: { id: me, name },
    app: { version: input.appVersion },
    raft: { id: input.raft.id, name: input.raft.name, pairedAt: iso(input.raft.pairedAt) },
    members: input.members.map(({ id, name: n, color }) => ({ id, name: n, color })),
    complete: input.complete,
    lastSyncAt: iso(input.lastSyncAt),
    notes: [
      str('export.note.private', { name: name || me }),
      str('export.note.sealed'),
      ...(input.complete ? [] : [str('export.note.incomplete')]),
    ],
    collections,
    photos: { included: false, files: [], missing: [] },
  };
  return { json, photoIds: [...photoIds].sort() };
}

/** Raft name → file-name part: lower case, non-alphanumerics to dashes, at most 24 characters, 'raft' if empty. */
export function raftSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 25)
    .replace(/^-+/, '')
    .slice(0, 24)
    .replace(/-+$/, '');
  return slug || 'raft';
}

export function exportFileName(raftName: string, day: string, ext: 'json' | 'zip'): string {
  return `otter-half_${raftSlug(raftName)}_${day}.${ext}`;
}

/** README.txt inside the archive (spec 6.7): plain text, no marketing. */
/** `day` is the day on this phone, the same one the file is named after. */
export function exportReadme(json: ExportFile, day: DayKey): string {
  const lines = [
    `This is a copy of the Raft "${json.raft.name}", saved from Otter Half on ${day}.`,
    '',
    'raft.json holds every shared collection, plus the private pages of the person who made this file',
    `(${json.exportedBy.name || json.exportedBy.id}). It holds nobody else's private pages. Sealed things that had not been opened`,
    'yet are listed without their content.',
    '',
    `photos/ holds the photos that were included (${json.photos.files.length}). Each is named by its id, and raft.json uses the same`,
    'ids wherever a photo belongs. Photos that could not be fetched are listed under "missing" in raft.json.',
    '',
    'Times in raft.json are milliseconds since 1 January 1970, UTC, unless they are written out as dates.',
    'The file is plain JSON. Any text editor opens it, and any programming language reads it.',
    ...(json.complete ? [] : ['', 'This copy was made without a connection, so it holds only what was stored on that phone.']),
    '',
  ];
  return lines.join('\r\n');
}
