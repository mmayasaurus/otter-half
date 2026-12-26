// In-memory stand-ins for the SDK and the services, used by the kit's tests: one FakeServer per Raft and one
// FakePhone (local cache + engine dependencies) per device. Compare-and-set, create-if-absent and sealed
// documents behave as PLATFORM section 7 describes. Not exported from the kit's index.
import type { DbDocLike, EngineDeps, MatchDb, TurnNotice } from './engine';
import type { RewardGrant, StatsEntry } from './logic';

export class FakeConflict extends Error {
  name = 'ConflictError';
}
export class FakeOffline extends Error {
  name = 'OfflineError';
}

interface ServerDoc {
  data: unknown;
  rev: number;
  by: string;
  sealed?: string;
  revealed: boolean;
}

export class FakeServer {
  docs = new Map<string, ServerDoc>();
  clock = 1_000_000;
  private ids = 0;
  notices: { to: string; from: string; notice: TurnNotice }[] = [];
  cleared: { member: string; key: string }[] = [];
  stats: { member: string; feature: string; entry: StatsEntry & { key?: string } }[] = [];
  grants: { member: string; grant: RewardGrant }[] = [];
  private paidKeys = new Set<string>();
  posts: { member: string; text: string; key?: string; together?: boolean; link?: string }[] = [];
  private postKeys = new Set<string>();

  key(coll: string, id: string): string {
    return `${coll}/${id}`;
  }
  nextId(): string {
    this.ids += 1;
    return `m${String(this.ids).padStart(6, '0')}`;
  }
  write(coll: string, id: string, data: unknown, by: string, opts: { ifRev?: number; sealed?: string } = {}): ServerDoc {
    const k = this.key(coll, id);
    const cur = this.docs.get(k);
    if (opts.ifRev !== undefined && (cur?.rev ?? 0) !== opts.ifRev) throw new FakeConflict('revision mismatch');
    const doc: ServerDoc = {
      data: JSON.parse(JSON.stringify(data)),
      rev: (cur?.rev ?? 0) + 1,
      by,
      sealed: opts.sealed ?? cur?.sealed,
      revealed: opts.sealed ? false : (cur?.revealed ?? true),
    };
    this.docs.set(k, doc);
    if (doc.sealed) {
      const group = [...this.docs.entries()].filter(([name, d]) => name.startsWith(`${coll}/`) && d.sealed === doc.sealed);
      if (new Set(group.map(([, d]) => d.by)).size >= 2) for (const [, d] of group) d.revealed = true;
    }
    return doc;
  }
  remove(coll: string, id: string): void {
    this.docs.delete(this.key(coll, id));
  }
  pay(member: string, grant: RewardGrant): { shells: number; pearls: number; xp: number } {
    if (this.paidKeys.has(grant.key)) return { shells: 0, pearls: 0, xp: 0 };
    this.paidKeys.add(grant.key);
    this.grants.push({ member, grant });
    return { shells: grant.shells ?? 0, pearls: grant.pearls ?? 0, xp: grant.xp ?? 0 };
  }
  post(member: string, p: { text: string; key?: string; together?: boolean; link?: string }): void {
    if (p.key) {
      if (this.postKeys.has(p.key)) return;
      this.postKeys.add(p.key);
    }
    this.posts.push({ member, ...p });
  }
}

export class FakePhone implements MatchDb {
  cache = new Map<string, DbDocLike>();
  online = true;
  /** true = this phone sees every server change at once (like a live socket); false = only after load(). */
  live = true;

  constructor(
    readonly server: FakeServer,
    readonly memberId: string,
    readonly partnerId: string | null,
  ) {}

  private view(coll: string, id: string): DbDocLike | undefined {
    const doc = this.server.docs.get(this.server.key(coll, id));
    if (!doc) return undefined;
    const locked = Boolean(doc.sealed) && !doc.revealed && doc.by !== this.memberId;
    return { id, data: locked ? null : JSON.parse(JSON.stringify(doc.data)), rev: doc.rev, pending: false, locked };
  }
  get(coll: string, id: string): DbDocLike | undefined {
    if (this.live && this.online) return this.view(coll, id);
    return this.cache.get(this.server.key(coll, id));
  }
  list(coll: string): DbDocLike[] {
    const prefix = `${coll}/`;
    const source = this.live && this.online ? [...this.server.docs.keys()] : [...this.cache.keys()];
    return source
      .filter((k) => k.startsWith(prefix))
      .sort()
      .map((k) => this.get(coll, k.slice(prefix.length)))
      .filter((d): d is DbDocLike => Boolean(d));
  }
  async load(coll: string): Promise<void> {
    if (!this.online) return;
    const prefix = `${coll}/`;
    for (const k of [...this.cache.keys()]) if (k.startsWith(prefix)) this.cache.delete(k);
    for (const k of this.server.docs.keys()) {
      if (!k.startsWith(prefix)) continue;
      const doc = this.view(coll, k.slice(prefix.length));
      if (doc) this.cache.set(k, doc);
    }
  }
  async refresh(coll: string): Promise<boolean> {
    await this.load(coll);
    return this.online;
  }
  async set(coll: string, id: string, data: unknown, opts: { ifRev?: number; sealed?: string } = {}): Promise<DbDocLike> {
    if (!this.online) {
      if (opts.ifRev !== undefined) throw new FakeOffline('offline');
      const doc: DbDocLike = { id, data, rev: 0, pending: true };
      this.cache.set(this.server.key(coll, id), doc);
      return doc;
    }
    this.server.write(coll, id, data, this.memberId, opts);
    const doc = this.view(coll, id) as DbDocLike;
    this.cache.set(this.server.key(coll, id), doc);
    return doc;
  }
  async del(coll: string, id: string): Promise<void> {
    this.cache.delete(this.server.key(coll, id));
    if (this.online) this.server.remove(coll, id);
  }

  deps(): EngineDeps {
    const server = this.server;
    const member = this.memberId;
    return {
      db: this,
      now: () => (server.clock += 1_000),
      newId: () => server.nextId(),
      isConflict: (err) => err instanceof FakeConflict,
      isOffline: (err) => err instanceof FakeOffline,
      notify: {
        partner: (notice) => {
          if (this.partnerId) server.notices.push({ to: this.partnerId, from: member, notice });
        },
        clear: (key) => {
          server.cleared.push({ member, key });
        },
        me: (notice) => {
          server.notices.push({ to: member, from: member, notice });
        },
      },
      stats: { record: (feature, entry) => void server.stats.push({ member, feature, entry }) },
      rewards: { grant: (grant) => Promise.resolve(server.pay(member, grant)) },
      activity: { post: (p) => server.post(member, p) },
      link: (feature, sub) => `/f/${feature}${sub}`,
    };
  }
}
