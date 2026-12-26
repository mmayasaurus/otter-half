// The party domain's only cross-domain reference: an optional, shape-checked link to `pet-otter-kit`.
// `import.meta.glob` yields `{}` when the kit is absent, so there is no compile-time dependency.
import type { ComponentType, ReactNode } from 'react';

export type OtterKitLike = {
  OtterAvatar: ComponentType<{ memberId: string; size?: 24 | 32 | 40 | 56 | 72; badge?: ReactNode }>;
  OtterReaction?: ComponentType<{ memberId: string; call: string; onDone?: () => void; size?: number }>;
  /** The reaction's sound alone, for when nothing may move. */
  playOtterCall?: (call: string, opts?: { memberId?: string }) => void;
};

type Loader = () => Promise<unknown>;

function findLoader(): Loader | null {
  try {
    const found = import.meta.glob('/src/kits/pet-otter-kit/index.{ts,tsx}') as Record<string, Loader>;
    const first = Object.values(found)[0];
    return typeof first === 'function' ? first : null;
  } catch {
    return null;
  }
}

function accept(mod: unknown): OtterKitLike | null {
  if (!mod || typeof mod !== 'object') return null;
  const m = mod as Record<string, unknown>;
  const isComponent = (v: unknown) => typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v);
  if (typeof m.OtterAvatar !== 'function') return null;
  return {
    OtterAvatar: m.OtterAvatar as OtterKitLike['OtterAvatar'],
    OtterReaction: isComponent(m.OtterReaction) ? (m.OtterReaction as OtterKitLike['OtterReaction']) : undefined,
    playOtterCall: typeof m.playOtterCall === 'function' ? (m.playOtterCall as OtterKitLike['playOtterCall']) : undefined,
  };
}

let cached: Promise<OtterKitLike | null> | null = null;
let settled: OtterKitLike | null | undefined;
let override: Loader | null | undefined;

/** Resolves the pet otter kit, or null when it is absent, mis-shaped or fails to load. Cached. */
export function loadOtterKit(): Promise<OtterKitLike | null> {
  if (cached) return cached;
  const loader = override !== undefined ? override : findLoader();
  cached = (loader ? Promise.resolve().then(loader).then(accept, () => null) : Promise.resolve(null)).then((kit) => {
    settled = kit;
    return kit;
  });
  return cached;
}

/** The kit if it has already resolved (so a later mount renders it without a flash), else undefined. */
export function peekOtterKit(): OtterKitLike | null | undefined {
  return settled;
}

/** Tests only: inject a loader (`null` = kit absent, `undefined` = back to the real glob) and clear the cache. */
export function setOtterKitLoaderForTests(loader: Loader | null | undefined): void {
  override = loader;
  cached = null;
  settled = undefined;
}
