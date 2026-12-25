// The frame the board and its list share: header, menu, the add button and its sheets.
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref, type UIEvent } from 'react';
import { LayoutGrid, List, MoreVertical, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Avatar, Fab, IconButton, Menu, Screen, confirmDialog } from '@/core/ui';
import { AddSheet } from './AddSheet';
import { useBoard } from './context';
import { COPY } from './content/copy';
import { SettingsSheet } from './SettingsSheet';

/** True once the phone has been offline for a moment: no flicker while it connects. */
export function useOffline(): boolean {
  const { online } = useBoard();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (online) return setOffline(false);
    const timer = setTimeout(() => setOffline(true), 2500);
    return () => clearTimeout(timer);
  }, [online]);
  return offline;
}

export function Banner({ children, action }: { children: ReactNode; action?: ReactNode }): ReactElement {
  return (
    <div role="status" className="flex min-h-9 shrink-0 items-center justify-center gap-2 border-b border-line bg-surface px-4 py-1.5 text-center text-sm text-ink-2">
      <span>{children}</span>
      {action}
    </div>
  );
}

export async function confirmWash(count: number): Promise<boolean> {
  return confirmDialog({
    title: 'Let the tide take the board?',
    body: `${count === 1 ? 'The one pin drifts' : `All ${count} pins drift`} to the archive and the board starts fresh. You can bring it back for 24 hours, and single pins any time.`,
    confirmLabel: 'Let it go', cancelLabel: 'Not yet', icon: '🌊',
  });
}

export function BoardFrame({ mode, children, scroll, fab = true, onCover, bodyRef, onBodyScroll, addOpen, setAddOpen }: {
  mode: 'board' | 'list';
  children: ReactNode;
  scroll: boolean;
  fab?: boolean;
  /** A sheet lies over the screen: nothing under it counts as looked at. */
  onCover?(covered: boolean): void;
  bodyRef?: Ref<HTMLDivElement>;
  onBodyScroll?(e: UIEvent<HTMLDivElement>): void;
  addOpen: boolean;
  setAddOpen(open: boolean): void;
}): ReactElement {
  const nav = useNav();
  const { partner, partnerAt, onBoard, online, store } = useBoard();
  const [settings, setSettings] = useState(false);
  const cover = useRef(onCover);
  cover.current = onCover;
  useEffect(() => cover.current?.(addOpen || settings), [addOpen, settings]);
  const here = partner && partnerAt !== null;
  return (
    <Screen
      title="Drift Board" scroll={scroll} padded={scroll} bodyRef={bodyRef} onBodyScroll={onBodyScroll}
      actions={
        <>
          {here && (
            <span className="usb-arrive mr-1 inline-flex rounded-full ring-2 ring-good ring-offset-2 ring-offset-bg" title={`${partner.name} is here now`}>
              <Avatar member={partner} size={28} ring={false} presence="online" />
            </span>
          )}
          <IconButton
            label={mode === 'board' ? 'Show as list' : 'Show as board'} icon={mode === 'board' ? <List /> : <LayoutGrid />}
            onClick={() => (mode === 'board' ? nav.go('/list', { replace: true }) : nav.go('/', { replace: true }))}
          />
          <Menu
            label="Board options" icon={<MoreVertical />}
            items={[
              { label: 'Archive', icon: '🗂️', onSelect: () => nav.go('/archive') },
              {
                label: 'Let the tide take it', icon: '🌊', disabled: onBoard.length === 0 || !online,
                hint: onBoard.length === 0 ? COPY.emptyWash : !online ? COPY.offlineWash : undefined,
                onSelect: () => void confirmWash(onBoard.length).then((yes) => (yes ? store.wash() : undefined)),
              },
              { label: 'Settings', icon: '⚙️', onSelect: () => setSettings(true) },
            ]}
          />
        </>
      }
    >
      {children}
      {fab && <Fab label="Pin something" icon={<Plus />} onClick={() => setAddOpen(true)} />}
      <AddSheet open={addOpen} onClose={() => setAddOpen(false)} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
