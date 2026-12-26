// Shell extensions: a kit contributes screens and blocks to the app shell without editing shell code.
// A kit opts in by adding src/kits/<kit-id>/shell.ts (or shell.tsx) with `export default defineShell({ … })`.
// Keep that file tiny: it is bundled eagerly, so it may import only types and `defineShell`; every screen and
// block is reached through a lazy `load: () => import('./Screen')`.
import { useEffect, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { matchPath } from '@/core/nav';

type Loader = () => Promise<{ default: ComponentType<any> }>;

export type ShellTab = 'home' | 'cove' | 'together' | 'play' | 'adventure';

/** A full screen mounted by the shell at a shell route. The component receives `{ params }`. */
export interface ShellRoute {
  /** Pattern in nav.matchPath syntax: '/purse', '/logbook/*', '/join/:code'. '/' is Home. Never below '/f/'. */
  path: string;
  load: Loader;
  /** true = no tab bar and no shell header (onboarding and other full-screen flows). Default false. */
  fullscreen?: boolean;
  /** The bottom tab that is highlighted while this screen shows. */
  tab?: ShellTab;
  /** true = this screen says by itself that the phone is offline or still sending, so the shell's strip stays away. */
  showsConnection?: boolean;
  /** Higher wins when two kits claim the same path. Default 0. The shell's built-in screens are the fallback. */
  priority?: number;
}

/** A piece of UI rendered inside a named slot of a shell screen. */
export interface ShellBlock {
  /** Unique within its slot for this kit. */
  id: string;
  load: Loader;
  /** Lower first. Default 100. */
  order?: number;
}

/**
 * Slots every shell build renders:
 *  - 'app.overlay'        once at the app root, above every screen (toast routers, celebrations, coach marks)
 *  - 'home.top' | 'home.cards' | 'home.bottom'   inside the built-in Home screen
 *  - 'settings.sections'  inside the built-in Settings screen
 *  - 'hub.cove' | 'hub.together' | 'hub.play' | 'hub.adventure'   at the top of each built-in hub
 * Kits may define further slot names for their own screens and render them with <ShellBlocks slot="…" />.
 */
export type ShellSlot = string;

export interface ShellExtension {
  /** The kit's id (its folder name). */
  id: string;
  routes?: ShellRoute[];
  blocks?: Record<ShellSlot, ShellBlock[]>;
}

/** Identity helper that gives extensions type checking. */
export function defineShell(ext: ShellExtension): ShellExtension {
  return ext;
}

let cache: ShellExtension[] | null = null;
let loading: Promise<ShellExtension[]> | null = null;

async function collect(): Promise<ShellExtension[]> {
  if (import.meta.env.DEV) {
    // Dev: load each extension separately so one half-written kit cannot break the whole app.
    const { extensions } = await import('./shell-lazy');
    const keys = Object.keys(extensions);
    const settled = await Promise.allSettled(keys.map((k) => extensions[k]()));
    const ok: ShellExtension[] = [];
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value?.default?.id) ok.push(r.value.default);
      else console.warn('[registry] skipped a shell extension that failed to load:', keys[i]);
    });
    return ok;
  }
  const { extensions } = await import('./shell-eager');
  return Object.values(extensions)
    .map((mod) => mod.default)
    .filter((e) => Boolean(e?.id));
}

/** Load (once) every kit's shell extension. */
export function loadShellExtensions(): Promise<ShellExtension[]> {
  if (cache) return Promise.resolve(cache);
  loading ??= collect().then((list) => {
    cache = [...list].sort((a, b) => a.id.localeCompare(b.id));
    return cache;
  });
  return loading;
}

/** Extensions loaded so far — complete after loadShellExtensions() has resolved. */
export function getShellExtensions(): ShellExtension[] {
  return cache ?? [];
}

export interface ShellRouteMatch {
  route: ShellRoute;
  params: Record<string, string>;
  /** Id of the kit that contributed the screen. */
  kit: string;
}

/** Static segments weigh most, then ':params'; a trailing '*' weighs nothing. */
function specificity(pattern: string): number {
  return pattern
    .split('/')
    .filter(Boolean)
    .reduce((n, seg) => n + (seg === '*' ? 0 : seg.startsWith(':') ? 10 : 100), 0);
}

/** The kit screen for an in-app path, or null when the shell should show its built-in screen. */
export function findShellRoute(path: string, list: ShellExtension[] = getShellExtensions()): ShellRouteMatch | null {
  const clean = path.split(/[?#]/)[0] || '/';
  if (clean === '/f' || clean.startsWith('/f/')) return null;
  let best: ShellRouteMatch | null = null;
  let bestScore = -Infinity;
  for (const ext of list) {
    for (const route of ext.routes ?? []) {
      if (route.path === '/f' || route.path.startsWith('/f/')) continue;
      const params = matchPath(route.path, clean);
      if (!params) continue;
      const score = (route.priority ?? 0) * 100_000 + specificity(route.path);
      if (score > bestScore) {
        best = { route, params, kit: ext.id };
        bestScore = score;
      }
    }
  }
  return best;
}

export interface ShellBlockEntry extends ShellBlock {
  kit: string;
  /** `${kit}:${id}` — stable React key. */
  key: string;
  order: number;
}

/** Every block contributed to a slot, in display order. */
export function getShellBlocks(slot: ShellSlot, list: ShellExtension[] = getShellExtensions()): ShellBlockEntry[] {
  const out: ShellBlockEntry[] = [];
  for (const ext of list) {
    for (const block of ext.blocks?.[slot] ?? []) {
      out.push({ ...block, kit: ext.id, key: `${ext.id}:${block.id}`, order: block.order ?? 100 });
    }
  }
  return out.sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
}

export function useShellExtensions(): { extensions: ShellExtension[]; loading: boolean } {
  const [extensions, setExtensions] = useState<ShellExtension[] | null>(cache);
  useEffect(() => {
    let alive = true;
    void loadShellExtensions().then((list) => {
      if (alive) setExtensions(list);
    });
    return () => {
      alive = false;
    };
  }, []);
  return { extensions: extensions ?? [], loading: extensions === null };
}

/** The kit screen for a path (null = use the built-in screen). `loading` is true until extensions are known. */
export function useShellRoute(path: string): { match: ShellRouteMatch | null; loading: boolean } {
  const { extensions, loading: busy } = useShellExtensions();
  const match = useMemo(() => findShellRoute(path, extensions), [path, extensions]);
  return { match, loading: busy };
}

export function useShellBlocks(slot: ShellSlot): ShellBlockEntry[] {
  const { extensions } = useShellExtensions();
  return useMemo(() => getShellBlocks(slot, extensions), [slot, extensions]);
}
