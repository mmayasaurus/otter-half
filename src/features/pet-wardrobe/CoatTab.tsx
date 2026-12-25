// Coat: hosts the kit's creator in its edit mode. The kit draws and validates; this tab keeps the draft (spec 3.3).
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/core/ui';
import { OtterCreator, validateDraft } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { coatChanges, draftOf, keepCoat } from './actions';
import { pool, usePool } from './store';

/** The name field arrives with the lazily loaded creator, so wait for it. */
function useFocusName(wanted: boolean): React.RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current;
    if (!wanted || !root) return;
    const go = (): boolean => {
      const field = root.querySelector<HTMLInputElement>('input:not([type="radio"]):not([type="checkbox"])');
      if (!field) return false;
      field.scrollIntoView?.({ block: 'center' });
      field.focus({ preventScroll: true });
      return true;
    };
    if (go()) return;
    const seen = new MutationObserver(() => {
      if (go()) seen.disconnect();
    });
    seen.observe(root, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, [wanted]);
  return box;
}

export function CoatTab({ profile, focusName }: { profile: OtterProfile; focusName: boolean }): ReactNode {
  const { coat } = usePool();
  const box = useFocusName(focusName);
  return (
    <div ref={box}>
      <OtterCreator mode="edit" compact value={coat ?? draftOf(profile)}
        onChange={(next) => pool.set({ coat: coatChanges(next, profile).any ? next : null })} />
    </div>
  );
}

export function useCoatDirty(profile: OtterProfile | undefined): boolean {
  const { coat } = usePool();
  return Boolean(profile && (profile.provisional || (coat && coatChanges(coat, profile).any)));
}

export function CoatFooter({ profile }: { profile: OtterProfile }): ReactNode {
  const { coat } = usePool();
  const draft = coat ?? draftOf(profile);
  const check = validateDraft(draft);
  return (
    <div className="grid gap-2">
      {!check.ok && <p role="alert" className="m-0 text-sm font-bold text-bad">{check.message}</p>}
      <div className="flex flex-wrap gap-2">
        {coat && <Button variant="ghost" onClick={() => pool.set({ coat: null })}>Never mind</Button>}
        <Button className="flex-1" disabled={!check.ok} onClick={() => void keepCoat(draft, profile)}>{profile.provisional && !coat ? 'Keep this otter' : 'Keep these changes'}</Button>
      </div>
    </div>
  );
}
