// A calm word instead of a broken screen when a collection cannot be read (spec 3.4).
import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button, EmptyState } from '@/core/ui';
import { LABEL } from '@/core/copy';
import { BottleArt } from './art';

export class ErrorCatch extends Component<{ title: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    console.warn('[meta-notify]', error);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon={<BottleArt size={72} />}
        title={this.props.title}
        action={<Button variant="secondary" onClick={() => this.setState({ failed: false })}>{LABEL.tryAgain}</Button>}
      />
    );
  }
}
