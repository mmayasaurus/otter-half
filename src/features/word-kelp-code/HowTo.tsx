// The rules, one small picture per step (spec 6.4). The pictures are decoration: the text says everything.
import type { ReactNode } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import { HowToSheet, WordRow } from '@/kits/word-play-kit';
import { HOW_TO, fill, t } from './copy';
import { KelpStrands, PipDots } from './parts';

const Tiles = ({ children }: { children: ReactNode }) => <div className="relative w-44">{children}</div>;

/** Two otters side by side with their inner paws joined. */
function HeldPaws() {
  const me = useMe();
  const partner = usePartner();
  return (
    <div className="relative flex w-fit items-end">
      <OtterAvatar look={me.otter} size={68} mood="happy" animated={false} />
      <OtterAvatar look={partner?.otter} size={68} mood="happy" animated={false} className="-ml-3" />
      <span className="absolute -top-1 left-1/2 -translate-x-1/2 text-sm">💛</span>
    </div>
  );
}

export function HowTo({ open, onClose, partnerName }: { open: boolean; onClose: () => void; partnerName: string | null }) {
  const art: ReactNode[] = [
    <Tiles key="hide">
      <WordRow length={5} letters={[...'cloud']} size="sm" />
      <KelpStrands still />
    </Tiles>,
    <Tiles key="guess"><WordRow length={5} letters={[...'sto']} active size="sm" /></Tiles>,
    <Tiles key="marks"><WordRow length={5} letters={[...'stone']} marks={['gone', 'adrift', 'anchored', 'gone', 'gone']} reveal={false} size="sm" /></Tiles>,
    <PipDots key="pips" used={3} />,
    <HeldPaws key="paws" />,
  ];
  const steps = HOW_TO.map((text, i) => ({ text: fill(text, { partner: partnerName ?? 'your partner' }), art: art[i] }));
  return <HowToSheet title={t('howTo')} steps={steps} open={open} onClose={onClose} legend />;
}
