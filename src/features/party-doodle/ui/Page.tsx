// Small shared pieces: the shell for rounds and sets, the paper a drawing sits on, and "it drifted away".
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, EmptyState, Skeleton } from '@/core/ui';
import { SessionShell } from '@/kits/party-stage-kit';
import type { PartnerState } from '@/kits/party-stage-kit';
import { TITLE } from '../config';
import { usePartnerWho } from '../hooks/people';

export interface Parts { children: ReactNode; footer?: ReactNode; menu?: ReactNode; partnerState?: PartnerState }
/** A view hands its parts to whoever owns the frame (a single round or a live set). */
export type Frame = (parts: Parts) => ReactNode;

export function RoundShell({ children, footer, menu, partnerState }: Parts) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartnerWho();
  return (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={partnerState} menu={menu} footer={footer} onExit={nav.back}>
      {children}
    </SessionShell>
  );
}
export const roundFrame: Frame = (parts) => <RoundShell {...parts} />;

/** Keeps a square page, the text under it and the thumb zone on one phone screen. */
export function PageWidth({ children, roomy = false }: { children: ReactNode; roomy?: boolean }) {
  return <div className="mx-auto w-full" style={{ maxWidth: `max(13rem, min(26rem, calc(100dvh - ${roomy ? 21 : 26}rem)))` }}>{children}</div>;
}

export function PaperSkeleton({ line = 'The ink is still arriving.' }: { line?: string }) {
  return (
    <div className="flex flex-col items-center gap-3" role="status">
      <Skeleton variant="card" className="aspect-square w-full" />
      <p className="text-sm font-semibold text-ink-2">{line}</p>
    </div>
  );
}

export function DriftedAway({ title = 'This doodle has drifted away.', body }: { title?: string; body?: string }) {
  const nav = useNav();
  return (
    <EmptyState icon="🌊" title={title} body={body ?? 'The tide does that now and then. There is always another page.'}
      action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>} />
  );
}
