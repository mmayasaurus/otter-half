// Coat: hosts the kit's creator in its edit mode. The kit draws and validates; this tab keeps the draft (spec 3.3).
import { Component, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { Button, EmptyState } from '@/core/ui';
import { OtterCreator, validateDraft } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { coatChanges, draftOf, keepCoat } from './actions';
import { WORDS } from './content';
import { pool, usePool } from './store';

// ---- the creator travels in a chunk of its own ------------------------------------------------------------------
// The kit fetches it when it is first shown, and phones keep only what they have fetched. Somebody who opened the pool
// online but never this tab would lose the whole feature to an error screen offline (checklist 2). So it is fetched
// quietly once the pool has settled, and if it cannot be had, only this tab says so.

const LOAD_FAILED = /dynamically imported module|importing a module script|module script failed|preload/i;

class CreatorGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown): { error: unknown } {
    return { error };
  }
  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (!LOAD_FAILED.test(String(error))) throw error;
    return this.props.fallback;
  }
}

function CreatorMissing(): ReactNode {
  const { online } = useConnection();
  return (
    <EmptyState icon="🪮" title={WORDS.creatorMissingTitle} body={online ? WORDS.creatorMissingOnline : WORDS.creatorMissing}
      action={online ? <Button onClick={() => window.location.reload()}>Try again</Button> : undefined} />
  );
}

const SETTLE_MS = 1200;
let fetched = false;

/** Shows the creator to nobody, once, so that it is on the phone before it is needed. */
export function CreatorAhead({ profile }: { profile: OtterProfile }): ReactNode {
  const { online } = useConnection();
  const [due, setDue] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fetched || due || !online) return;
    const timer = setTimeout(() => setDue(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [online, due]);
  useEffect(() => {
    const root = box.current;
    if (!due || !root) return;
    const look = (): void => {
      if (!root.querySelector('input')) return;
      fetched = true;
      setDue(false);
    };
    const seen = new MutationObserver(look);
    seen.observe(root, { childList: true, subtree: true });
    look();
    return () => seen.disconnect();
  }, [due]);
  if (!due || fetched) return null;
  return (
    <div ref={box} hidden inert aria-hidden="true">
      <CreatorGuard fallback={null}><OtterCreator mode="edit" compact value={draftOf(profile)} onChange={() => undefined} /></CreatorGuard>
    </div>
  );
}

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
      <CreatorGuard fallback={<CreatorMissing />}>
        <OtterCreator mode="edit" compact value={coat ?? draftOf(profile)}
          onChange={(next) => pool.set({ coat: coatChanges(next, profile).any ? next : null })} />
      </CreatorGuard>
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
