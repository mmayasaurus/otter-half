// Which of us would…? Four tiles, one tap (spec 3.3).
import type { ReactNode } from 'react';
import { ChoiceRow, PromptCard } from '@/kits/party-stage-kit';
import type { AnyStep } from '../logic/types';
import { len } from '../logic/text';
import type { Tile } from '../logic/who';

const LONG_NAME = 14;

export function AnswerWhich(p: {
  step: AnyStep; partnerName?: string; value?: Tile; disabled: boolean; onPick: (t: Tile) => void; actions?: ReactNode; bar: ReactNode;
}) {
  const name = p.partnerName ?? 'My partner';
  return (
    <>
      <PromptCard eyebrow="Which of us would…" text={`${p.step.text}?`} size="lg" actions={p.actions} />
      {p.bar}
      <ChoiceRow<Tile> layout={len(name) > LONG_NAME ? 'stack' : 'four'} label={`Which of us would ${p.step.text}?`} value={p.value} disabled={p.disabled} onPick={p.onPick}
        options={[{ id: 'me', label: 'Me' }, { id: 'you', label: name }, { id: 'both', label: 'Both of us' }, { id: 'neither', label: 'Neither of us' }]} />
    </>
  );
}
