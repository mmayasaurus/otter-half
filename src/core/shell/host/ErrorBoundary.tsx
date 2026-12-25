// Error boundary used around every hosted feature, every widget and the whole app.
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  /** What to show instead. `reset` clears the error and renders the children again. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  /** When this value changes while an error is showing, the boundary resets itself (e.g. the route). */
  resetKey?: unknown;
  onError?: (error: Error, info: ErrorInfo) => void;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[shell] a screen crashed:', error, info.componentStack);
    this.props.onError?.(error, info);
  }

  componentDidUpdate(prev: Props): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error) return this.props.fallback(this.state.error, this.reset);
    return this.props.children;
  }
}

/** A dynamic import that failed to download (offline, or the file belongs to an older deploy). */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically|Unable to preload CSS|Failed to fetch/i.test(message);
}
