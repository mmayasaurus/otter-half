import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback(retry: () => void): ReactNode;
}

/** Keeps a throw inside one section from taking the Locker with it. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('[meta-settings] a section failed', error);
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
  }
}
