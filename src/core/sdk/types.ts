// Public types of the data layer (`@/core/sdk`). See docs/api/sdk.md for the full reference.

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A partner's otter appearance. Unknown cosmetic ids must be ignored by whoever draws it. */
export interface OtterLook {
  fur: string; // hex colour
  belly: string; // hex colour
  eyes?: 'round' | 'sleepy' | 'sparkle' | 'wink';
  hat?: string;
  accessory?: string;
  held?: string;
  pattern?: string;
  [key: string]: unknown;
}

export interface Member {
  id: string;
  name: string;
  color: string;
  otter: OtterLook;
  joinedAt: number;
}

/** The Raft: one or two members. */
export interface Space {
  id: string;
  name: string;
  createdAt: number;
  members: Member[];
}

export interface Session {
  status: 'loading' | 'signed-out' | 'ready';
  space: Space | null;
  me: Member | null;
  /** null until the second partner has joined */
  partner: Member | null;
  /** I have a Raft key (session.setRecoveryKey). Undefined when the server has not said. */
  recoveryKey?: boolean;
  /** While signed out: I ended it on this device ('me': signOut, deleteSpace), or the server no longer knew the device. */
  endedBy?: 'me' | 'server';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Doc<T = any> {
  coll: string;
  id: string;
  /** null when `locked` */
  data: T;
  /** server revision; 0 = created locally, not confirmed yet */
  rev: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  /** hidden from the other partner (private), or sealed and not revealed yet */
  private: boolean;
  /** the partner's sealed doc: you know it exists, the content is hidden */
  locked: boolean;
  /** has local writes the server has not confirmed yet */
  pending: boolean;
}

export interface WriteOpts {
  /** compare-and-set: apply only if the doc's rev equals this (0 = must not exist) */
  ifRev?: number;
  /** on create: only the author can see it (the partner sees nothing at all) */
  private?: boolean;
  /** on create: hidden until BOTH partners have written a doc with this seal key in this collection */
  sealed?: string;
}

export type BatchOp =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: WriteOpts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: WriteOpts };

/** `ifRev` did not match — someone else changed the doc. The local change has been rolled back. */
export class ConflictError extends Error {
  constructor(message = 'The document was changed by someone else') {
    super(message);
    this.name = 'ConflictError';
  }
}

/** The operation needs the server and it could not be reached in time. */
export class OfflineError extends Error {
  constructor(message = 'This needs a connection') {
    super(message);
    this.name = 'OfflineError';
  }
}

/** The request was refused by the server (bad input, not allowed, too large, rate-limited …). */
export class ApiError extends Error {
  /** machine-readable reason, e.g. 'invalid', 'forbidden', 'too_large', 'not_found', 'rate_limited', 'raft_full', 'bad_code' */
  readonly code: string;
  /** HTTP status when the error came from a REST call, otherwise 0 */
  readonly status: number;
  /** finer than `code`, where the server knows more: 'expired', 'used' or 'unknown' for 'bad_code' */
  readonly reason?: string;
  /** seconds to wait, for 'rate_limited' */
  readonly retryAfter?: number;
  constructor(code: string, message: string, status = 0, more: { reason?: string; retryAfter?: number } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    if (more.reason !== undefined) this.reason = more.reason;
    if (more.retryAfter !== undefined) this.retryAfter = more.retryAfter;
  }
}

/** A queued write the server refused after it had been applied locally (it has been rolled back). */
export interface SyncError {
  code: string;
  message: string;
  /** the operations of the rejected write, as passed to the SDK */
  ops: BatchOp[];
}

export interface ConnectionState {
  /** the realtime connection to the server is open */
  online: boolean;
  /** writes are being delivered or collections are being refreshed */
  syncing: boolean;
  /** queued writes the server has not confirmed yet */
  pendingWrites: number;
}

/** What you know about your partner right now. */
export interface Presence {
  online: boolean;
  /** the partner's current route (e.g. '/f/us-chat'), null when offline or unknown */
  at: string | null;
  /** when the partner was last online (epoch ms); null if never seen */
  lastSeen: number | null;
  /** small ephemeral state the partner published with setPresence(); {} when offline */
  state: Record<string, Json>;
}

export interface Channel<T = Json> {
  /** best-effort: dropped when either phone is offline; ≤ 16 KB; not echoed to the sender */
  send(msg: T): void;
  on(cb: (msg: T, fromMemberId: string) => void): () => void;
}

/** What a new member chooses when creating or joining a Raft. */
export interface MemberInit {
  name: string;
  color: string;
  otter: OtterLook;
}

export interface CodeTicket {
  /** short human-typable code, formatted like 'K7QM-2XWD' */
  code: string;
  expiresAt: number;
}

/** What a joiner may see before joining. */
export interface RaftPreview {
  raftName: string;
  inviter: Pick<Member, 'name' | 'color' | 'otter'>;
  expiresAt: number;
}

export interface BlobInfo {
  id: string;
  url: string;
  width: number;
  height: number;
}

export interface UploadOpts {
  /** longest edge in pixels after on-device downscaling (default 1600) */
  maxEdge?: number;
  /** initial JPEG/WebP quality 0–1 (default 0.82); lowered automatically to stay under the size limit */
  quality?: number;
}

/** Everything the signed-in member can see in the Raft, as plain JSON (session.exportAll()). */
export interface ExportBundle {
  format: 'otter-half-export';
  version: 1;
  exportedAt: number;
  space: Space;
  me: string;
  docs: Array<Omit<Doc<Json>, 'pending'>>;
  blobs: Array<{ id: string; type: string; size: number; createdAt: number; createdBy: string }>;
}
