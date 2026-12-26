// Three answers to "you'd like this" (spec 4.6). The third leaves no trace on the phone it came from.
import type { ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, toast } from '@/core/ui';
import { SETTING, answerRec } from '../actions';
import { useShelf } from '../shelf';
import type { Item } from '../types';

export function RecAnswers({ item }: { item: Item }): ReactElement {
  const shelf = useShelf();
  const [hushed] = useMySetting<string[]>(SETTING.hushedRecs, []);
  const answer = (kind: 'mine' | 'together' | 'no', say?: string): void => {
    answerRec(shelf, item, kind, hushed);
    if (!say) return;
    sfx.play('place');
    haptics.light();
    toast(say);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => answer('mine', 'On your pile.')}>Onto my pile</Button>
      <Button variant="secondary" onClick={() => answer('together', "It's for both of you now.")}>Let's do it together</Button>
      <Button variant="ghost" onClick={() => answer('no')}>Not for me</Button>
    </div>
  );
}
