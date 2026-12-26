// "Save to talk about": the button and the shared list (spec 4.7). No counts that grow, no nudging.
import { useState, type JSX } from 'react';
import { ArrowLeftRight, BookmarkPlus, ChevronDown, Ellipsis, Trash2, Users, Waves } from 'lucide-react';
import { Avatar, Button, Checkbox, EmptyState, IconButton, Menu, OtterAvatar, SegmentedControl, Sheet, cx, toast } from '@/core/ui';
import { RefChip, canHandoff, type UsRef } from '@/kits/us-common-kit';
import { TALK_COPY, fill } from './copy';
import { sealErrorMessage } from './errors';
import { usePeople } from './people';
import { report } from './platform';
import { markTalked, moveTalkLater, parkForLater, removeTalkLater, useTalkLater } from './talk-later';
import type { TalkLaterItem, TalkWhere } from './types';

export interface SaveForLaterButtonProps { target: UsRef; text: string; where?: TalkWhere; compact?: boolean }

export function SaveForLaterButton({ target, text, where, compact }: SaveForLaterButtonProps): JSX.Element {
  const save = async (to: TalkWhere): Promise<void> => {
    try {
      const added = await parkForLater(target, text, to);
      toast(!added ? TALK_COPY.already : to === 'in-person' ? TALK_COPY.savedInPerson : TALK_COPY.savedRaftCheck);
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    }
  };
  const label = compact ? TALK_COPY.saveShort : TALK_COPY.save;
  const look = { size: compact ? 'sm' : 'md', variant: compact ? 'ghost' : 'secondary', icon: BookmarkPlus } as const;
  const only: TalkWhere | undefined = where ?? (canHandoff('us-raft-check') ? undefined : 'in-person');
  if (only) return <Button {...look} onClick={() => void save(only)}>{label}</Button>;
  return (
    <Menu label={TALK_COPY.save} trigger={(t) => <Button {...t} {...look}>{label}</Button>} items={[
      { label: TALK_COPY.inPerson, icon: Users, onSelect: () => void save('in-person') },
      { label: TALK_COPY.raftCheck, icon: Waves, onSelect: () => void save('raft-check') },
    ]} />
  );
}

export interface TalkLaterSheetProps { open: boolean; onClose(): void; where?: TalkWhere }

export function TalkLaterSheet({ open, onClose, where }: TalkLaterSheetProps): JSX.Element {
  return (
    <Sheet open={open} onClose={onClose} title={TALK_COPY.sheetTitle} size="half">
      <List start={where ?? 'in-person'} />
    </Sheet>
  );
}

function List({ start }: { start: TalkWhere }): JSX.Element {
  const [where, setWhere] = useState<TalkWhere>(start);
  return (
    <div className="flex flex-col gap-3 pb-4">
      <SegmentedControl label={TALK_COPY.sheetTitle} value={where} onChange={setWhere}
        options={[{ value: 'in-person', label: TALK_COPY.segInPerson }, { value: 'raft-check', label: TALK_COPY.segRaftCheck }]} />
      <TalkLaterList items={useTalkLater(where, { includeDone: true })} actions={{ markTalked, moveTalkLater, removeTalkLater }} />
    </div>
  );
}

export interface TalkLaterActions {
  markTalked(id: string, done?: boolean): Promise<void>;
  moveTalkLater(id: string, where: TalkWhere): Promise<void>;
  removeTalkLater(id: string): Promise<void>;
}

/** The rows, without data access, for the demo page and tests. */
export function TalkLaterList({ items, actions }: { items: TalkLaterItem[]; actions: TalkLaterActions }): JSX.Element {
  const { me } = usePeople();
  const [showDone, setShowDone] = useState(false);
  const open = items.filter((i) => i.doneAt === undefined);
  const done = items.filter((i) => i.doneAt !== undefined);
  return (
    <>
      {open.length === 0 && (
        <EmptyState icon={<OtterAvatar look={me.otter} size={72} mood="calm" />} title={TALK_COPY.emptyTitle} body={TALK_COPY.emptyBody} />
      )}
      {open.length > 0 && <ul className="flex flex-col divide-y divide-line">{open.map((i) => <Item key={i.id} item={i} actions={actions} />)}</ul>}
      {done.length > 0 && (
        <div>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}
            className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-bold text-ink-2">
            <ChevronDown size={18} aria-hidden="true" className={cx('transition-transform duration-150', !showDone && '-rotate-90')} />
            {TALK_COPY.talkedGroup}
          </button>
          {showDone && <ul className="flex flex-col divide-y divide-line">{done.map((i) => <Item key={i.id} item={i} actions={actions} />)}</ul>}
        </div>
      )}
    </>
  );
}

function Item({ item, actions }: { item: TalkLaterItem; actions: TalkLaterActions }): JSX.Element {
  const { me, partner } = usePeople();
  const by = item.by === me.id ? me : partner;
  const other: TalkWhere = item.where === 'in-person' ? 'raft-check' : 'in-person';
  const talked = item.doneAt !== undefined;
  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="flex items-start gap-[12px]">
        <span className="mt-0.5 shrink-0"><Avatar member={by} size={32} /></span>
        <p className={cx('min-w-0 flex-1 self-center break-words', talked && 'text-ink-2')}><span className="sr-only">{fill(TALK_COPY.savedBy, { name: by.name })}: </span>{item.text}</p>
        <Menu label={fill(TALK_COPY.more, { text: item.text })} trigger={(t) => <IconButton {...t} label={fill(TALK_COPY.more, { text: item.text })} icon={Ellipsis} variant="plain" />} items={[
          !talked && { label: TALK_COPY.move[other], icon: ArrowLeftRight, onSelect: () => void actions.moveTalkLater(item.id, other).catch(report('moving an item')) },
          { label: TALK_COPY.remove, icon: Trash2, danger: true, onSelect: () => void actions.removeTalkLater(item.id).catch(report('removing an item')) },
        ]} />
      </div>
      {/* Under the text, not beside the menu: in large type these need the width. */}
      <div className="flex flex-col items-start gap-1.5 pl-[44px]">
        <RefChip target={item.target} size="sm" />
        <Checkbox label={TALK_COPY.talked} value={talked} onChange={(v) => void actions.markTalked(item.id, v).catch(report('marking an item'))} />
      </div>
    </li>
  );
}
