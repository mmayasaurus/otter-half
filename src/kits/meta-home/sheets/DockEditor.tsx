// Choose the four shortcuts (spec 3.4, 4.12). Ticks and arrows save straight away; a dock left short is topped up.
import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { LABEL } from '@/core/copy';
import { Button, cx, IconButton, Sheet, Skeleton, toast } from '@/core/ui';
import { HOME } from '../config';
import { moveDockEntry, resolveDock, t } from '../logic';
import { useDock } from '../model/useDock';
import { patchMe } from '../model/useMe';
import type { DockAction } from '../types';

const GROUPS: readonly DockAction['group'][] = ['cove', 'together', 'play', 'adventure', 'meta'];

export function DockEditor({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('dock.editTitle')} description={t('dock.hint')} footer={<Button block onClick={onClose}>{LABEL.done}</Button>}>
      <Editor />
    </Sheet>
  );
}

/** Waits for my own dock: a draft that starts from the usual four would write over it at the first tap. */
function Editor() {
  const { dock, all, ready } = useDock();
  if (ready) return <Choices dock={dock} all={all} />;
  return (
    <div aria-hidden="true" data-testid="dock-waiting" className="flex flex-col gap-4 pb-2">
      <div className="grid grid-cols-4 gap-2">{Array.from({ length: HOME.DOCK_SLOTS }, (_, i) => <Skeleton key={i} height={72} />)}</div>
      <Skeleton variant="text" lines={5} />
    </div>
  );
}

function Choices({ dock, all }: { dock: readonly DockAction[]; all: readonly DockAction[] }) {
  const [draft, setDraft] = useState<string[]>(() => dock.map((a) => a.key));
  const byKey = new Map(all.map((a) => [a.key, a]));
  const save = (next: string[]): void => {
    setDraft(next);
    // Three ticks are a dock in the making: only a full one is written, so the Float never loses a slot.
    if (next.length === HOME.DOCK_SLOTS) patchMe({ dock: next });
  };
  const toggle = (key: string): void => {
    if (draft.includes(key)) save(draft.filter((k) => k !== key));
    else if (draft.length >= HOME.DOCK_SLOTS) toast(t('dock.full'), { key: 'meta-home-dock' });
    else save([...draft, key]);
  };
  return (
    <div className="flex flex-col gap-4 pb-2">
      <ol className="grid grid-cols-4 gap-2" aria-label={t('title.dock')}>
        {Array.from({ length: HOME.DOCK_SLOTS }, (_, i) => {
          const a = byKey.get(draft[i] ?? '');
          return (
            <li key={a?.key ?? `empty-${i}`} className={cx('flex min-h-[4.5rem] flex-col items-center gap-1 rounded-control px-1 pb-1.5 pt-2.5', a ? 'bg-primary-soft' : 'border-2 border-dashed border-line-strong')}>
              {a && <><span aria-hidden="true" className="text-[1.5rem] leading-none">{a.icon}</span><span className="line-clamp-2 text-center text-[0.8rem] font-extrabold leading-tight text-ink">{a.label}</span></>}
            </li>
          );
        })}
      </ol>
      {GROUPS.map((group) => {
        const list = all.filter((a) => a.group === group);
        if (list.length === 0) return null;
        return (
          <section key={group}>
            <h3 className="mb-1 font-display text-[1.05rem] font-semibold text-ink">{t(`dock.group.${group}`)}</h3>
            <ul className="divide-y divide-line">
              {list.map((a) => {
                const at = draft.indexOf(a.key);
                const on = at >= 0;
                return (
                  <li key={a.key} className="flex items-center">
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(a.key)} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
                      <span aria-hidden="true" className={cx('grid size-6 shrink-0 place-items-center rounded-[0.5rem] border-2', on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong')}>
                        {on && <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
                      </span>
                      <span aria-hidden="true" className="text-[1.3rem] leading-none">{a.icon}</span>
                      <span className="min-w-0 flex-1 font-bold leading-tight text-ink">{a.label}</span>
                    </button>
                    {on && (
                      <>
                        <IconButton label={t('dock.up', { label: a.label })} icon={ArrowUp} disabled={at === 0} onClick={() => save(moveDockEntry(draft, at, -1))} />
                        <IconButton label={t('dock.down', { label: a.label })} icon={ArrowDown} disabled={at === draft.length - 1} onClick={() => save(moveDockEntry(draft, at, 1))} />
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <Button variant="ghost" onClick={() => {
        patchMe({ dock: null });
        setDraft(usual(all));
      }}>{t('dock.reset')}</Button>
    </div>
  );
}

function usual(all: readonly DockAction[]): string[] {
  return resolveDock(null, all).map((a) => a.key);
}
