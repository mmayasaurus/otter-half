// Small shared pieces: the shell, and "it drifted away".
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, EmptyState, Skeleton } from '@/core/ui';
import { SessionShell } from '@/kits/party-stage-kit';
import type { PartnerState } from '@/kits/party-stage-kit';
import { TITLE } from '../config';
import { usePartnerWho } from '../hooks/people';

export interface Parts { children: ReactNode; footer?: ReactNode; menu?: ReactNode; partnerState?: PartnerState; title?: string;
  /** the view fills the whole room below the header by itself */
  fills?: boolean }
/** A view hands its parts to whoever owns the frame: a screen of its own, or a trade. */
export type Frame = (parts: Parts) => ReactNode;

export function Shell({ title = TITLE, onExit, children, footer, menu, partnerState }: Omit<Parts, 'fills'> & { onExit?: () => void }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartnerWho();
  return (
    <SessionShell title={title} me={me} partner={partner} partnerState={partnerState} menu={menu} footer={footer} onExit={onExit ?? nav.back}>
      {children}
    </SessionShell>
  );
}
export const plainFrame: Frame = ({ fills: _fills, ...parts }) => <Shell {...parts} />;

export function GlyphSkeleton() {
  return (
    <div className="flex flex-col items-center gap-5 pt-6" role="status" aria-label="Fetching the glyph">
      <Skeleton variant="card" className="w-full" height={120} />
      <Skeleton variant="text" className="w-2/3" />
    </div>
  );
}

export function DriftedAway({ title = 'This glyph has drifted off.', body, action }: { title?: string; body?: string; action?: ReactNode }) {
  const nav = useNav();
  return (
    <EmptyState icon="🌊" title={title} body={body} action={action ?? <Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>} />
  );
}
