// What to do while the stream is not ours to cross (spec 2.6): never fewer than one thing, usually three.
import { link, useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { Button, Card, EmptyState, ListRow, Screen, Skeleton, toast } from '@/core/ui';
import type { DuoAction } from '@/kits/word-duo-kit';
import { t } from './copy';
import { MODULE_ID } from './game';
import type { Flags, Len } from './rules';
import { mayNudge, nextThing, nudge } from './store';
import type { Stream } from './store';

export function useMeanwhile(stream: Stream, except: string, len: Len): DuoAction[] {
  const { features } = useFeatures();
  const next = nextThing(stream, except);
  return [
    ...(next ? [{ icon: '🪨', label: next.label, href: link(MODULE_ID, next.sub) }] : []),
    { icon: '🦦', label: 'Practise a crossing', hint: `${len} letters, at your own pace`, href: link(MODULE_ID, `/solo?len=${len}&dist=short`) },
    ...(features.some((f) => f.id === 'word-tide-table') ? [{ icon: '🌊', label: "Today's Tide Table", hint: 'Fresh word bites for today', href: link('word-tide-table') }] : []),
  ];
}

export function Meanwhile({ stream, except, len }: { stream: Stream; except: string; len: Len }) {
  const nav = useNav();
  const actions = useMeanwhile(stream, except, len);
  return (
    <section className="w-full" aria-label="Meanwhile">
      <p className="mb-2 px-1 font-bold text-ink-2">Meanwhile:</p>
      <Card padded={false}>
        {actions.map((a) => (
          <ListRow key={a.label} leading={a.icon} title={a.label} subtitle={a.hint} clamp={false} onClick={() => a.href && nav.open(...split(a.href))} />
        ))}
      </Card>
    </section>
  );
}

/** '/f/<id>/m/1' → ['<id>', '/m/1'] */
function split(href: string): [string, string] {
  const [, id, sub] = /^\/f\/([^/?]+)(.*)$/.exec(href) ?? ['', MODULE_ID, '/'];
  return [id, sub || '/'];
}

export function NudgeButton({ thing, sub, since, flags, partner }: { thing: string; sub: string; since: number; flags: Flags; partner: string }) {
  if (!mayNudge(since, flags)) return null;
  return (
    <Button variant="ghost" onClick={() => void nudge(thing, sub, flags).then((sent) => sent && toast(t('nudged', { p: partner })))}>{t('nudge')}</Button>
  );
}

export const Loading = ({ title }: { title: string }) => <Screen title={title}><Skeleton lines={5} /></Screen>;

export function Gone() {
  const nav = useNav();
  return (
    <Screen title={t('title')} back={() => nav.go('/')}>
      <EmptyState icon="🌊" title={t('gone')} body="It may have been put away a while ago. There is always another stream." action={<Button onClick={() => nav.go('/', { replace: true })}>{t('back')}</Button>} />
    </Screen>
  );
}
