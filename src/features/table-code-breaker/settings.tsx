import type { ReactElement } from 'react';
import { useMySetting } from '@/core/services';
import { Switch } from '@/core/ui';
import { TEXT } from './content';

export const LETTERS_KEY = 'table-code-breaker.letters';

/** In the shell's comfort sheet; the daily screen has the same choice in its menu. */
export function LettersSwitch(): ReactElement {
  const [on, setOn] = useMySetting(LETTERS_KEY, false);
  return <Switch label={TEXT.letters} description={TEXT.lettersAbout} value={on} onChange={(v) => void setOn(v)} />;
}
