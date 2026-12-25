// Looks: private, named outfits, one tap to wear (spec 3.4 and 4.4).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookmarkPlus, Dices, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { pulse } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { day } from '@/core/services';
import { Badge, Button, Checkbox, Dialog, EmptyState, Menu, Skeleton, TextField, promptDialog } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { LOOKS, addLook, deleteLook, renameLook, updateLook, wearSavedLook } from './actions';
import type { SavedLook } from './actions';
import { effective } from './draft';
import { TAB_PATH } from './links';
import { NAME_MAX, cleanLookName, coatOf, elsewhere, pieceCount, sameLook, suggestLookName } from './outfit';
import type { LookDoc } from './outfit';
import type { Pieces } from './own';
import { usePool } from './store';

export function useLooks(): { looks: SavedLook[]; loading: boolean } {
  const { docs, loading } = useCollection<LookDoc>(LOOKS);
  const looks = useMemo(() => docs
    .filter((d) => d.data && typeof d.data.name === 'string' && d.data.worn && typeof d.data.worn === 'object')
    .sort((a, b) => (b.data.wornAt ?? b.createdAt) - (a.data.wornAt ?? a.createdAt)), [docs]);
  return { looks, loading };
}

/** Forty still otters are fine, hundreds are not: each one is drawn when its card first comes into view. */
function Thumb({ look, profile }: { look: LookDoc; profile: OtterProfile }): ReactNode {
  const box = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !box.current) return;
    const eye = new IntersectionObserver((hits) => {
      if (hits.some((h) => h.isIntersecting)) setSeen(true);
    }, { rootMargin: '120px' });
    eye.observe(box.current);
    return () => eye.disconnect();
  }, [seen]);
  return (
    <span ref={box} className="block h-24 w-24 leading-none" aria-hidden="true">
      {seen && <Otter look={{ ...profile.look, ...look.coat, worn: look.worn }} stage={profile.stage} keepBabyCoat={profile.keepBabyCoat ?? false} pose="sit" size={96} animate={false} label="" />}
    </span>
  );
}

const countLine = (look: LookDoc): string => {
  const n = pieceCount(look.worn);
  const base = n === 0 ? 'Just fur' : n === 1 ? '1 piece' : `${n} pieces`;
  return look.coat ? `${base} and the coat` : base;
};

function LookCard({ look, profile, pieces, ready }: { look: SavedLook; profile: OtterProfile; pieces: Pieces; ready: boolean }): ReactNode {
  const { dress } = usePool();
  const card = useRef<HTMLDivElement>(null);
  const { name, worn, coat } = look.data;
  const saved = profile.look.worn;
  const on = sameLook(look.data, { worn: saved, ...(coat ? { coat: coatOf(profile.look) } : {}) });
  const gone = ready ? elsewhere(worn, saved, pieces) : 0;
  const rename = async (): Promise<void> => {
    const typed = await promptDialog({ title: 'A new name for this look', label: 'Name', initialValue: name, maxLength: NAME_MAX * 2 });
    const next = typed === null ? '' : cleanLookName(typed);
    if (next && next !== name) await renameLook(look.id, next);
  };
  return (
    <div ref={card} className="relative flex min-w-0 flex-col rounded-card border-2 border-line bg-surface">
      <button type="button" disabled={!ready} aria-label={[`Wear ${name}`, countLine(look.data), on && 'wearing', gone > 0 && (gone === 1 ? '1 piece is elsewhere' : `${gone} pieces are elsewhere`)].filter(Boolean).join(', ')}
        className="flex w-full flex-1 flex-col items-center gap-1 rounded-card px-2 pb-3 pt-4 text-center"
        onClick={() => {
          if (card.current) pulse(card.current);
          void wearSavedLook(look, profile, pieces);
        }}>
        <Thumb look={look.data} profile={profile} />
        <span className="w-full font-bold leading-tight text-ink [overflow-wrap:anywhere]">{name}</span>
        <span className="text-sm text-ink-2">{countLine(look.data)}</span>
        {gone > 0 && <span className="text-sm text-ink-3">{gone === 1 ? '1 piece is elsewhere' : `${gone} pieces are elsewhere`}</span>}
      </button>
      {on && <span className="pointer-events-none absolute left-2 top-2" aria-hidden="true"><Badge tone="primary">Wearing</Badge></span>}
      <div className="absolute right-0 top-0">
        <Menu label={`More for ${name}`} items={[
          { label: 'Rename', icon: Pencil, onSelect: () => void rename() },
          { label: "Update to what's on", icon: RefreshCw, onSelect: () => void updateLook(look, effective(saved, dress), coatOf(profile.look)) },
          'divider',
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void deleteLook(look) },
        ]} />
      </div>
    </div>
  );
}

export function LooksTab({ profile, pieces, ready, onSave, onSurprise }: {
  profile: OtterProfile; pieces: Pieces; ready: boolean; onSave: () => void; onSurprise: (() => void) | null;
}): ReactNode {
  const nav = useNav();
  const { looks, loading } = useLooks();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={BookmarkPlus} onClick={onSave}>Save what's on</Button>
        {onSurprise && <Button variant="ghost" icon={Dices} onClick={onSurprise}>Surprise me</Button>}
      </div>
      {loading ? <div className="wd-looks" aria-busy="true"><Skeleton height={190} /><Skeleton height={190} /></div>
        : looks.length === 0 ? (
          <EmptyState icon="🪞" title="No saved looks yet" body="Put something on, then keep it here for one-tap changes."
            action={<Button onClick={() => nav.go(TAB_PATH.dress, { replace: true })}>Go to dress-up</Button>} />
        ) : (
          <>
            <div className="wd-looks">{looks.map((l) => <LookCard key={l.id} look={l} profile={profile} pieces={pieces} ready={ready} />)}</div>
            <p className="m-0 text-sm text-ink-2">Saved looks are for your eyes. Nobody else sees this list.</p>
          </>
        )}
    </div>
  );
}

/** "Save this as a look": a name, and whether the coat comes along. Mounted only while it is open. */
export function SaveLook({ profile, onClose }: { profile: OtterProfile; onClose: () => void }): ReactNode {
  const { dress } = usePool();
  const { looks } = useLooks();
  const [suggestion] = useState(() => suggestLookName(`${profile.memberId}:${looks.length}:${day.today()}`));
  const [name, setName] = useState(suggestion);
  const [withCoat, setWithCoat] = useState(false);
  const [open, setOpen] = useState(true);
  const form = useId();
  const close = (): void => {
    setOpen(false);
    setTimeout(onClose, 200);
  };
  const save = async (): Promise<void> => {
    close();
    await addLook(cleanLookName(name) || suggestion, effective(profile.look.worn, dress), withCoat ? coatOf(profile.look) : undefined, looks, profile.memberId);
  };
  return (
    <Dialog open={open} onClose={close} title="Keep this look"
      actions={<><Button variant="ghost" onClick={close}>Cancel</Button><Button type="submit" form={form}>Keep it</Button></>}>
      <form id={form} className="grid gap-3 text-left" onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}>
        <TextField label="Name" value={name} onChange={setName} maxLength={NAME_MAX * 2} clearable autoComplete="off" enterKeyHint="done" />
        <Checkbox label="Remember the coat too" value={withCoat} onChange={setWithCoat} />
      </form>
    </Dialog>
  );
}
