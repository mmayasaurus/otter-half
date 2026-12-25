// Shell slot `home.cards`: at most one card (H1).
import { almanacSlots } from '../slots';

export default function HomeBlock() {
  const useCard = almanacSlots.homeCard;
  return useCard()?.render() ?? null;
}
