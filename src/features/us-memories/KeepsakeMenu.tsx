// The "⋯" of a keepsake (spec 4.8): only what this person may do with it.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ExternalLink, FolderDown, MessageCircle, Pencil, Trash2, Undo2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Menu, confirmDialog, toast, type MenuItem } from '@/core/ui';
import { canHandoff, handoff, openRef, type Keepsake } from '@/kits/us-common-kit';
import { useSealedPair } from '@/kits/us-seal-kit';
import { COPY } from './copy';
import { useAbout, useCtx, useDriftwood } from './hooks';
import { pairIdOf } from './ids';
import { leaveIntent } from './intent';
import { actionsFor, type Action } from './logic';
import { COLL, PAIR_OPTIONS, type KeepsakeMeta, type SideBody } from './model';
import { deleteKeepsake, report, screenPath, setTucked } from './store';

export function tuckAway(k: Keepsake): void {
  setTucked(k, true).catch(report('tucking away'));
  toast('Tucked away', { icon: '🧺', key: 'us-memories.tuck', action: { label: 'Undo', onClick: () => bringBack(k, false) } });
}
export function bringBack(k: Keepsake, say = true): void {
  setTucked(k, false).catch(report('bringing back'));
  sfx.play('pop', { volume: 0.5 });
  if (say) toast('Back on the beach', { icon: '🪵', key: 'us-memories.tuck' });
}

export function KeepsakeMenu({ k, meta, onScreen = false, onTuck, onEdit, onSide }: {
  k: Keepsake;
  meta: KeepsakeMeta | undefined;
  /** this is the keepsake's own screen: leave it when the keepsake goes */
  onScreen?: boolean;
  /** play something first; call tuckAway() when done */
  onTuck?(): void;
  onEdit?(): void;
  onSide?(): void;
}): ReactElement {
  const nav = useNav();
  const ctx = useCtx();
  const [deleting, setDeleting] = useState(false);

  const go = (what: 'edit' | 'side'): void => {
    leaveIntent(k.id, what);
    nav.go(screenPath(k));
  };
  const make: Record<Action, () => MenuItem> = {
    edit: () => ({
      label: k.source.kind === 'laugh' ? 'Edit laugh' : 'Edit memory', icon: Pencil,
      onSelect: onEdit ?? (() => (k.source.kind === 'laugh' ? go('edit') : nav.go(`${screenPath(k)}/edit`))),
    }),
    side: () => ({ label: k.sides?.[ctx.me.id] ? 'Change your side' : COPY.addSide, icon: '🐚', onSelect: onSide ?? (() => go('side')) }),
    share: () => ({ label: 'Send to Chat', icon: MessageCircle, onSelect: () => handoff({ to: 'us-chat', action: 'compose', draft: { share: k.source } }) }),
    open: () => ({ label: 'Open the original', icon: ExternalLink, onSelect: () => openRef(k.source) }),
    tuck: () => ({
      label: 'Tuck away', icon: FolderDown,
      onSelect: () => {
        haptics.light();
        sfx.play('whoosh', { volume: 0.4 });
        if (onTuck) onTuck();
        else tuckAway(k);
      },
    }),
    'bring-back': () => ({ label: 'Bring back', icon: Undo2, onSelect: () => bringBack(k) }),
    delete: () => ({ label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDeleting(true) }),
  };
  const items = actionsFor(k, meta, ctx.me.id, canHandoff('us-chat', 'compose')).map((a) => make[a]());
  return (
    <>
      <Menu label={`More for ${k.title}`} items={items} />
      {deleting ? <DeleteFlow k={k} onScreen={onScreen} onDone={() => setDeleting(false)} /> : null}
    </>
  );
}

/** Mounted only while deleting, because it needs the sealed pair and a timeline has many cards. */
function DeleteFlow({ k, onScreen, onDone }: { k: Keepsake; onScreen: boolean; onDone(): void }): null {
  const nav = useNav();
  const { outbox } = useDriftwood();
  const { meta } = useAbout(k.id);
  const pair = useSealedPair<SideBody>(COLL.sides, pairIdOf(k.id), PAIR_OPTIONS);
  const latest = useRef({ meta, pair, nav, onDone });
  latest.current = { meta, pair, nav, onDone };
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (async () => {
      const sure = await confirmDialog({
        title: k.source.kind === 'laugh' ? 'Delete this laugh?' : 'Delete this memory?',
        body: 'It disappears from both phones, photos included.', danger: true, confirmLabel: 'Delete', cancelLabel: 'Keep it',
      });
      if (!sure) {
        latest.current.onDone();
        return;
      }
      if (onScreen) latest.current.nav.go('/', { replace: true });
      try {
        await deleteKeepsake(outbox, k, latest.current.meta, latest.current.pair);
        toast(COPY.deleted);
      } catch (e) {
        report('deleting')(e);
        toast("That didn't go. Try again?", { tone: 'warn' });
      }
      latest.current.onDone();
    })();
  }, [k, outbox, onScreen]);
  return null;
}
