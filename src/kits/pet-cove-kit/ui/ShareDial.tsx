// Who sees this: three stops, each an icon and a word, with one plain sentence underneath.
import type { ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { Button, SegmentedControl, toast } from '@/core/ui';
import { CATEGORY_WORDS, SHARE, SHARE_UI, fill } from '../content/copy';
import { SHARE_LEVELS } from '../logic/share';
import { useShareDefault } from '../share';
import type { ShareDialProps, ShareLevel } from '../types';
import { explain } from './parts';

export interface ShareDialViewProps extends ShareDialProps { partnerName?: string; usual: ShareLevel; onMakeUsual(): void }
export function ShareDialView({ value, onChange, category, compact = false, allow, hideUsual = false, partnerName, usual, onMakeUsual }: ShareDialViewProps): ReactNode {
  const stops = SHARE_LEVELS.filter((l) => !allow || allow.includes(l));
  const help = partnerName ? fill(SHARE[value].help, { partner: partnerName }) : SHARE[value].helpSolo;
  return (
    <div>
      <SegmentedControl<ShareLevel> label={SHARE_UI.group} size={compact ? 'sm' : 'md'} value={value} onChange={onChange}
        options={stops.map((l) => ({ value: l, label: SHARE[l].word, icon: SHARE[l].icon }))} />
      <p className="mt-2 text-sm text-ink-2" aria-live="polite">{help}</p>
      {!hideUsual && value !== usual && stops.includes(value) && (
        <Button variant="ghost" size="sm" className="-ml-2 mt-1" onClick={onMakeUsual}>{fill(SHARE_UI.makeUsual, { category: CATEGORY_WORDS[category] })}</Button>
      )}
    </div>
  );
}

export function ShareDial(props: ShareDialProps): ReactNode {
  const { partner } = useSession();
  const [usual, setUsual] = useShareDefault(props.category);
  return (
    <ShareDialView {...props} partnerName={partner?.name} usual={usual}
      onMakeUsual={() => { setUsual(props.value).then(() => toast(SHARE_UI.usualSaved), (error: unknown) => toast(explain(error))); }} />
  );
}
