import { usePartner } from '@/core/sdk';
import { HowToSheet } from '@/kits/word-play-kit';
import { copy } from '../data/copy';
import { PremiumLegend, howToSteps } from '../data/howto';

export function HowTo({ open, onClose }: { open: boolean; onClose(): void }) {
  const partner = usePartner();
  return <HowToSheet title={copy.title} steps={howToSteps(partner?.name ?? null)} open={open} onClose={onClose} footer={<PremiumLegend />} />;
}
