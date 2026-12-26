// What the in-process tests put in place of Cloudflare and of a phone: D1 and the storage of a Durable Object on Node's
// SQLite, and push keys that are made for each run.
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { AppEnv } from '../src/env';

export type SqlRow = Record<string, unknown>;
const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
const SQL = readdirSync(MIGRATIONS).sort().map((name) => readFileSync(MIGRATIONS + name, 'utf8'));

/** The directory after the real migrations; `push: false` leaves out the one for push. */
export function directory(o: { push?: boolean } = {}): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  for (const text of SQL) if (o.push !== false || !/push_subscriptions/.test(text)) db.exec(text);
  return db;
}

/** As much of D1 as the Worker uses, errors included. */
export function d1(db: DatabaseSync) {
  const statement = (query: string, values: SQLInputValue[] = []) => {
    const exec = (): { results: SqlRow[]; meta: { changes: number } } => {
      try {
        const s = db.prepare(query);
        // Node does not count ?1, ?2 as positions
        const args = /\?\d/.test(query) ? [Object.fromEntries(values.map((v, i) => [`?${i + 1}`, v]))] : values;
        if (s.columns().length > 0) return { results: s.all(...(args as SQLInputValue[])) as SqlRow[], meta: { changes: 0 } };
        return { results: [], meta: { changes: Number(s.run(...(args as SQLInputValue[])).changes) } };
      } catch (err) {
        throw new Error(`D1_ERROR: ${(err as Error).message}: SQLITE_ERROR`);
      }
    };
    return {
      exec,
      bind: (...next: SQLInputValue[]) => statement(query, next),
      run: async () => exec(),
      all: async () => exec(),
      first: async () => exec().results[0] ?? null,
    };
  };
  return {
    prepare: (query: string) => statement(query),
    async batch(list: { exec(): unknown }[]) {
      db.exec('BEGIN');
      try {
        const out = list.map((s) => s.exec());
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

/** The storage of one Durable Object. After deleteAll() it is empty, tables included, as the real one. */
export function objectStorage() {
  let db = new DatabaseSync(':memory:');
  let alarm: number | null = null;
  const values = new Map<string, unknown>();
  return {
    alarm: () => alarm,
    tables: () => (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name),
    storage: {
      sql: {
        databaseSize: 0,
        exec(query: string, ...bindings: SQLInputValue[]) {
          let rows: SqlRow[] = [];
          if (/;\s*\S/.test(query)) db.exec(query); // several statements at once, which prepare() does not take
          else rows = db.prepare(query).all(...bindings) as SqlRow[];
          return Object.assign([...rows], { toArray: () => rows });
        },
      },
      transactionSync<T>(run: () => T): T {
        db.exec('BEGIN');
        try {
          const out = run();
          db.exec('COMMIT');
          return out;
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
      },
      get: async (key: string) => structuredClone(values.get(key)),
      put: async (key: string, value: unknown) => void values.set(key, structuredClone(value)),
      getAlarm: async () => alarm,
      setAlarm: async (at: number) => void (alarm = at),
      deleteAlarm: async () => void (alarm = null),
      deleteAll: async () => {
        db = new DatabaseSync(':memory:');
        values.clear();
      },
    },
    /** The alarm goes off: from here on none is set. */
    takeAlarm: () => void (alarm = null),
  };
}

export const b64u = (bytes: unknown): string => Buffer.from(bytes as Uint8Array).toString('base64url');

export type VapidEnv = Pick<AppEnv, 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_JWK' | 'VAPID_SUBJECT'>;
export async function newVapid(): Promise<VapidEnv> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  return {
    VAPID_PUBLIC_KEY: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
    VAPID_SUBJECT: 'https://raft.example',
  };
}

/** A browser's push subscription, and what that phone reads when a push arrives (RFC 8291, the receiving side). */
export async function newPhone() {
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = (await crypto.subtle.generateKey(ecdh, true, ['deriveBits'])) as CryptoKeyPair;
  const mine = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const hkdf = async (salt: Uint8Array, ikm: ArrayBuffer | Uint8Array, info: Uint8Array, bits: number) =>
    crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits);
  return {
    keys: { p256dh: b64u(mine), auth: b64u(auth) },
    async read(body: Uint8Array): Promise<unknown> {
      const [salt, theirs, sealed] = [body.slice(0, 16), body.slice(21, 86), body.slice(86)];
      const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, ecdh, false, []) } as object as SubtleCryptoDeriveKeyAlgorithm, pair.privateKey, 256);
      const ikm = await hkdf(auth, secret, Buffer.concat([Buffer.from('WebPush: info\0'), mine, theirs]), 256);
      const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 128), 'AES-GCM', false, ['decrypt']);
      const iv = await hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 96);
      const clear = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed));
      return JSON.parse(clear.subarray(0, clear.lastIndexOf(2)).toString('utf8'));
    },
  };
}
