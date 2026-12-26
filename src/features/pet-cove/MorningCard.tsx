// One card about last night, once (spec 3.6). Whoever held alone reads nothing about the other one.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Button, Card, Row } from '@/core/ui';
import type { MorningKind } from './night';
import { useCove } from './state';
import { S } from './strings';
import { WaveButton } from './Wave';

const ICON: Record<MorningKind, string> = { rafted: '🦪', anchored: '⚓', kelp: '🌿' };

export function MorningCard({ kind, onSeen, onDismiss }: { kind: MorningKind; onSeen(kind: MorningKind): void; onDismiss(): void }): ReactNode {
  const { myName, partnerName } = useCove();
  useEffect(() => onSeen(kind), [kind, onSeen]);
  const line = kind === 'rafted' ? S.mornRafted : kind === 'anchored' ? S.mornAnchored(partnerName, myName) : S.mornKelp(myName);
  return (
    <Card tone="cove" data-morning={kind}>
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none" aria-hidden="true">{ICON[kind]}</span>
        <p className="m-0 min-w-0 flex-1 font-display text-lg leading-snug text-ink">{line}</p>
      </div>
      <Row gap={2} className="mt-3 flex-wrap justify-end">
        {kind === 'anchored' && <WaveButton size="md" />}
        <Button onClick={onDismiss}>{S.mornDismiss}</Button>
      </Row>
    </Card>
  );
}
