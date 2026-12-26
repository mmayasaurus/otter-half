// Ready-made renderers for shell extensions (see shell.ts): the shell and kits drop these in.
import { Component, Suspense, lazy } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { useShellBlocks } from './shell';
import type { ShellRouteMatch, ShellSlot } from './shell';
import { patient } from './patient';

type Loader = () => Promise<{ default: ComponentType<any> }>;

const lazyCache = new Map<Loader, ComponentType<any>>();

/** One lazy component per loader. A failed one is forgotten, so that the next mount fetches it again. */
function lazyOf(load: Loader, fetch: Loader = load): ComponentType<any> {
  let Comp = lazyCache.get(load);
  if (!Comp) {
    Comp = lazy(() =>
      fetch().catch((error: unknown) => {
        lazyCache.delete(load);
        throw error;
      }),
    );
    lazyCache.set(load, Comp);
  }
  return Comp;
}

/** Keeps a crashing or unloadable contribution from taking the screen around it down. */
class Isolate extends Component<{ label: string; fallback?: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error(`[shell] ${this.props.label} failed`, error);
  }

  render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** Renders every block that kits contributed to a slot, in order. `props` are passed to each block. */
export function ShellBlocks({ slot, props }: { slot: ShellSlot; props?: Record<string, unknown> }) {
  const blocks = useShellBlocks(slot);
  return (
    <>
      {blocks.map((block) => {
        const Block = lazyOf(block.load, patient(block.load)); // nothing shows while it waits for a signal
        return (
          <Isolate key={block.key} label={`block ${block.key} in ${slot}`}>
            <Suspense fallback={null}>
              <Block {...props} />
            </Suspense>
          </Isolate>
        );
      })}
    </>
  );
}

/** Renders a kit screen found with useShellRoute / findShellRoute. The screen receives `{ params }`. */
export function ShellRouteView({
  match,
  fallback = null,
  errorFallback = null,
}: {
  match: ShellRouteMatch;
  /** Shown while the screen's chunk loads. */
  fallback?: ReactNode;
  /** Shown when the screen fails to load or crashes — pass the built-in screen to degrade gracefully. */
  errorFallback?: ReactNode;
}) {
  const Screen = lazyOf(match.route.load);
  return (
    <Isolate key={`${match.kit}:${match.route.path}`} label={`screen ${match.route.path} of ${match.kit}`} fallback={errorFallback}>
      <Suspense fallback={fallback}>
        <Screen params={match.params} />
      </Suspense>
    </Isolate>
  );
}
