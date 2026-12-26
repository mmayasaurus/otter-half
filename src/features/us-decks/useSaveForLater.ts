// "Save for in person" and "Save for our Raft Check", with neutral words that read right on both phones (spec 4.8).
import { toast } from '@/core/ui';
import type { MenuItem } from '@/core/ui';
import { BookmarkPlus, Waves } from 'lucide-react';
import { canHandoff, refKey } from '@/kits/us-common-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { saveForLater, sealErrorMessage, useTalkLater } from '@/kits/us-seal-kit';
import type { TalkWhere } from '@/kits/us-seal-kit';
import { COPY } from './copy';
import { cardRef, neutralText } from './store';

export function useSaveForLater(card: Pick<Prompt, 'id' | 'text'> | null): MenuItem[] {
  const saved = useTalkLater();
  if (!card) return [];
  const ref = cardRef(card.id, card.text);
  const save = async (where: TalkWhere): Promise<void> => {
    // The kit keeps one item per card and place; it does not say when there was one, so look first.
    const there = saved.some((item) => item.where === where && refKey(item.target) === refKey(ref));
    try {
      await saveForLater(ref, neutralText(card.text), where);
      toast(there ? COPY.savedAlready : where === 'in-person' ? COPY.savedPerson : COPY.savedRaft);
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    }
  };
  return [
    { label: 'Save for in person', icon: BookmarkPlus, onSelect: () => void save('in-person') },
    ...(canHandoff('us-raft-check') ? [{ label: 'Save for our Raft Check', icon: Waves, onSelect: () => void save('raft-check') }] : []),
  ];
}
