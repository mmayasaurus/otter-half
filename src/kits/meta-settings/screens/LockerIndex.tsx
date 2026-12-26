// /settings: every setting in one scroll, with its current value.
import { Suspense, lazy, useEffect, useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { ChevronRight, CloudUpload } from 'lucide-react';
import { Link } from 'wouter';
import { ShellBlocks, useShellBlocks } from '@/core/registry';
import { useReducedMotion } from '@/core/fx';
import { useConnection, useMe } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import type { IconSpec } from '../types';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { BUILT_IN, type BuiltIn } from '../sections/builtin';
import { useFeatureSections } from '../sections/features';
import { IconTile } from '../sections/icons';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

// Values come from half a dozen kits. The rows never wait for them, and never fall over with them.
const Value = lazy(() => import('./values'));

function Row({ to, title, icon, index, children }: { to: string; title: string; icon: IconSpec; index: number; children?: ReactNode }): ReactElement {
  return (
    <Link href={to} className="lk-row" style={{ '--i': index } as CSSProperties}>
      <IconTile icon={icon} />
      <span className="lk-row__text">
        <span className="lk-label block">{title}</span>
        <span className="lk-hint block min-h-[1.15rem]">{children}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="flex-none text-ink-3" />
    </Link>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg">{title}</h2>
      <div className="lk-list lk-rows overflow-hidden rounded-card border border-line bg-surface">{children}</div>
    </section>
  );
}

const WAITING_MS = 3_000;

/** How many changes really wait: an ordinary save is gone within a moment and is not worth a word. */
function useWaiting(): number {
  const { online, pendingWrites } = useConnection();
  const some = pendingWrites > 0;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!some) return;
    const timer = setTimeout(() => setSlow(true), WAITING_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [some]);
  return slow || !online ? pendingWrites : 0;
}

export function LockerIndex(): ReactElement {
  const me = useMe();
  const waiting = useWaiting();
  const { sections } = useFeatureSections();
  const extras = useShellBlocks('settings.sections');
  const still = useReducedMotion();
  const rows = (group: BuiltIn['group'], from: number) =>
    BUILT_IN.filter((s) => s.group === group).map((s, i) => (
      <Row key={s.id} to={`/settings/${s.id}`} title={str(s.title)} icon={s.icon} index={from + i}>
        <ErrorBoundary fallback={() => null}><Suspense fallback={null}><Value of={s.id} /></Suspense></ErrorBoundary>
      </Row>
    ));
  return (
    <LockerPage title={str('index.title')} subtitle={str('index.sub')} actions={me && <OtterAvatar look={me.otter} size={56} animated={!still} />}>
      {waiting > 0 && (
        <p role="status" className="flex w-fit items-center gap-2 rounded-pill bg-surface-2 px-4 py-2 text-sm font-bold text-ink-2">
          <CloudUpload size={16} aria-hidden="true" />{str('index.outbox', { n: waiting })}
        </p>
      )}
      <Group title={str('index.group.you')}>{rows('you', 0)}</Group>
      <Group title={str('index.group.app')}>{rows('app', 4)}</Group>
      {sections.length > 0 && (
        <Group title={str('index.group.features')}>
          {sections.map((s, i) => <Row key={s.id} to={`/settings/x/${s.id}`} title={s.title} icon={s.icon} index={8 + i}>{s.summary}</Row>)}
        </Group>
      )}
      <Group title={str('index.group.safe')}>{rows('safe', 8 + sections.length)}</Group>
      {extras.length > 0 && (
        <section className="mt-6">
          {/* Each block brings a heading of its own size, so this one is only a small label above them. */}
          <h2 className="mb-3 font-body text-sm font-bold text-ink-2">{str('index.group.more')}</h2>
          <div className="flex flex-col gap-4"><ShellBlocks slot="settings.sections" /></div>
        </section>
      )}
    </LockerPage>
  );
}
