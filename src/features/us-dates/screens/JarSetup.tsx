// The jar on its shelf: what tonight has room for, and the shake itself (spec 3.6 A).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, cx, EmptyState, OtterAvatar, Screen, SegmentedControl, Stack, Switch } from '@/core/ui';
import { JarArt } from '../components/art';
import { OfflineLine } from '../components/bits';
import { useDates } from '../context';
import { fitting, type CurrentDraw } from '../logic/jar';
import type { Cost, Energy, JarFilters, Length, Place } from '../types';
import { usePartnerHere, type Shake } from './Jar';

const LEN: { value: Length | 'any'; label: string }[] = [{ value: 'short', label: '30 min' }, { value: 'evening', label: 'An evening' }, { value: 'day', label: 'A day' }, { value: 'any', label: 'Any' }];
const SPEND: { value: Cost; label: string }[] = [{ value: 'free', label: 'Free' }, { value: 'low', label: 'A little' }, { value: 'splurge', label: 'Splurge' }];
const PEP: { value: Energy; label: string }[] = [{ value: 'low', label: 'Low-key' }, { value: 'medium', label: 'Lively' }, { value: 'high', label: 'Full tilt' }];
const WHERE: { value: Place | 'either'; label: string }[] = [{ value: 'home', label: 'At home' }, { value: 'out', label: 'Out' }, { value: 'either', label: 'Either' }];

export function JarSetup({ filters, onFilters, shake, shelved, last, onBack }: {
  filters: JarFilters;
  onFilters(next: JarFilters): void;
  shake: Shake;
  shelved: boolean;
  last: CurrentDraw | null;
  onBack?(): void;
}): ReactElement {
  const { me, partner, pile, titleOf } = useDates();
  const nav = useNav();
  const still = useReducedMotion();
  const here = usePartnerHere();
  const [shaking, setShaking] = useState(false);
  const [empty, setEmpty] = useState(false);
  const p = fitting(pile.map((r) => r.card), filters);
  const put = <K extends keyof JarFilters>(key: K, value: JarFilters[K]): void => {
    setEmpty(false);
    onFilters({ ...filters, [key]: value });
  };

  const run = useRef<() => void>(() => undefined);
  run.current = () => {
    setShaking(false);
    const ok = shake(filters, last ? { draw: last.draw, ordering: false } : undefined);
    setEmpty(!ok);
  };
  useEffect(() => {
    if (!shaking) return;
    const timer = setTimeout(() => run.current(), 600);
    return () => clearTimeout(timer);
  }, [shaking]);
  const start = (): void => {
    if (shaking) return;
    sfx.play('whoosh');
    haptics.medium();
    if (still) run.current();
    else setShaking(true);
  };

  return (
    <Screen title="Date Jar" subtitle="Can't decide? Let it draw three." back={onBack ?? true} footer={<Button block onClick={start} disabled={shaking}>Shake the jar</Button>}>
      <OfflineLine />
      {shelved && <p role="status" className="mb-3 text-center text-ink-2">The jar went back on the shelf.</p>}
      {last?.phase.phase === 'picked' && (
        <PickCard title={titleOf(last.phase.cardId)} onOpen={() => last.phase.phase === 'picked' && nav.go(`/idea/${last.phase.cardId}`)} />
      )}
      <div className="flex items-end justify-center">
        <span className={cx('relative z-10 -mr-5', shaking && 'dates-shrug')}><OtterAvatar look={me.otter} size={84} mood={shaking ? 'excited' : 'happy'} /></span>
        <button type="button" onClick={start} aria-label="Shake the jar" tabIndex={-1} className={cx('rounded-card', shaking && 'dates-shake')}>
          <JarArt mine={me.color} theirs={partner?.color ?? 'var(--oh-together)'} size={150} rattling={shaking} />
        </button>
        <span className="relative z-10 -ml-5 w-[84px]">{partner && <OtterAvatar look={partner.otter} size={84} mood={here ? 'happy' : 'sleepy'} />}</span>
      </div>
      {empty && (
        <EmptyState icon="🫙" title="The jar's empty for those settings." body="Loosen one, or swipe a handful first." action={<Button variant="secondary" onClick={() => nav.go('/deck')}>Open the deck</Button>} />
      )}
      <div className="mt-4"><Stack gap={4}>
        <Control label="Tonight we have…"><SegmentedControl label="Tonight we have" options={LEN} value={filters.len} onChange={(v) => put('len', v)} /></Control>
        <Control label="Spend up to"><SegmentedControl label="Spend up to" options={SPEND} value={filters.cost} onChange={(v) => put('cost', v)} /></Control>
        <Control label="Energy up to"><SegmentedControl label="Energy up to" options={PEP} value={filters.energy} onChange={(v) => put('energy', v)} /></Control>
        <Control label="Where"><SegmentedControl label="Where" options={WHERE} value={filters.place} onChange={(v) => put('place', v)} /></Control>
        <div>
          <Switch label="We're apart" description="Only ideas that work over a call." value={filters.apart} onChange={(v) => put('apart', v)} />
          <Switch label="Surprise us" description="Draw from the whole deck." value={filters.pool === 'deck'} onChange={(v) => put('pool', v ? 'deck' : 'pile')} />
        </div>
      </Stack></div>
      <p className="mt-3 text-center text-sm text-ink-2" aria-live="polite">
        {p} in your Yes pile {p === 1 ? 'fits' : 'fit'}.{p < 3 && filters.pool === 'pile' ? ' The jar will top up from the deck.' : ''}
      </p>
    </Screen>
  );
}

function PickCard({ title, onOpen }: { title: string; onOpen(): void }): ReactElement {
  return <div className="mb-4"><Card tone="together" padded="sm" onClick={onOpen}><p className="text-left"><span className="block text-sm text-ink-2">Tonight&rsquo;s pick</span><span className="font-display text-lg leading-tight font-semibold">{title}</span></p></Card></div>;
}

function Control({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return <div className="flex flex-col gap-1.5"><p aria-hidden="true" className="text-sm font-bold text-ink-2">{label}</p>{children}</div>;
}
