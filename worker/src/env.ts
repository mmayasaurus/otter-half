// Bindings of the Worker. `Env` is generated from wrangler.jsonc by `wrangler types`
// (worker-configuration.d.ts); DEV is only ever set by local development (`wrangler dev --var DEV:1`).
import type { RaftRoom } from './raft';

export interface AppEnv extends Omit<Env, 'RAFT' | 'ALLOWED_ORIGINS'> {
  RAFT: DurableObjectNamespace<RaftRoom>;
  ALLOWED_ORIGINS: string;
  /** "1" in local development only: enables /api/dev/* and localhost origins. Never set in production. */
  DEV?: string;
}
