// Bindings of the Worker. `Env` is generated from wrangler.jsonc by `wrangler types`
// (worker-configuration.d.ts); DEV is only ever set by local development (`wrangler dev --var DEV:1`).
import type { RaftRoom } from './raft';

// `Env` carries the values of wrangler.jsonc as literal types: every variable is declared again here as what it is.
type Redeclared = 'RAFT' | 'ALLOWED_ORIGINS' | 'APP_ORIGIN' | 'VAPID_PUBLIC_KEY' | 'VAPID_SUBJECT' | 'VAPID_PRIVATE_JWK';

export interface AppEnv extends Omit<Env, Redeclared> {
  /** The app's own origin, without a slash at the end: every link in a push starts with it. */
  APP_ORIGIN: string;
  /** Web push. Without all three there is no push and nothing else changes. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_SUBJECT?: string;
  /** A secret (`wrangler secret put`), never in a file. */
  VAPID_PRIVATE_JWK?: string;
  RAFT: DurableObjectNamespace<RaftRoom>;
  ALLOWED_ORIGINS: string;
  /** "1" in local development only: enables /api/dev/* and localhost origins. Never set in production. */
  DEV?: string;
}
