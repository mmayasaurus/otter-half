// The cover: what is pinned, the latest pages, and one card per open chapter (spec 4.16).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { BookMarked, Hash } from 'lucide-react';
import { dateLabel } from '@/core/copy';
import { go } from '@/core/nav';
import { useSession } from '@/core/sdk';
import { Badge, Card, ListRow, OtterAvatar, Screen, Section, Stack } from '@/core/ui';
import { Cairn, ItemArt, Medallion } from '../art';
import { KeepsakeCardView } from '../components';
import { useLogbook, useWorld } from '../context';
import { TIER_KEYS } from '../evaluate';
import { tierName } from '../engine';
import { useCards, useLogbookSummary } from '../hooks';
import { t } from '../strings';
import { openCard, openKeystone, openSet } from './bits';
import { useCairn } from './useCairn';

interface Latest {
  key: string;
  at: number;
  title: string;
  art: ReactNode;
  open: () => void;
}

function useLatest(): Latest[] {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const cards = useCards();
  return useMemo(() => {
    if (!world) return [];
    const out: Latest[] = [];
    if (world.ambient.open.keystones) {
      for (const s of world.states) {
        // The newest tier of each stone; a personal one is mine to see.
        const k = TIER_KEYS.filter((key) => s.state.at?.[key]).at(-1);
        if (!k) continue;
        const def = registry.keystone(s.id);
        const title = def?.title ?? s.state.title ?? '';
        out.push({
          key: `t${s.docId}`, at: s.state.at![k]!, title: t('latest.tier', { title, tier: tierName(k) }),
          art: <Medallion id={s.id} icon={def?.icon ?? '🪨'} tier={Number(k) as 1 | 2 | 3} of={def?.tiers.length ?? 3} size={44} />,
          open: () => (def ? openKeystone(s.id) : go('/logbook/keystones')),
        });
      }
    }
    if (world.ambient.open.sets) {
      for (const def of registry.sets()) {
        const at = world.set(def.id)?.completedAt;
        if (at) {
          out.push({
            key: `s${def.id}`, at, title: t('latest.set', { title: def.title }),
            art: <ItemArt item={def.items[0]!} whole size={44} />, open: () => openSet(def.id),
          });
        }
      }
    }
    for (const card of cards) {
      // The page a finished shelf leaves behind would say the same thing twice.
      if (card.kind === 'set-complete' && world.ambient.open.sets) continue;
      out.push({ key: `c${card.docId}`, at: card.at, title: card.title, art: card.art, open: () => openCard(card.docId) });
    }
    return out.sort((a, b) => b.at - a.at).slice(0, 3);
  }, [world, registry, cards]);
}

function Chapter({ title, line, extra, art, onOpen }: { title: string; line: string; extra?: ReactNode; art: ReactNode; onOpen: () => void }) {
  return (
    <Card onClick={onOpen} className="w-full text-left">
      <span className="flex w-full items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center">{art}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-tight font-semibold text-ink">{title}</span>
          <span className="mt-0.5 block text-[0.95rem] text-ink-2">{line}</span>
          {extra && <span className="mt-1.5 block">{extra}</span>}
        </span>
      </span>
    </Card>
  );
}

export function Cover() {
  const { me } = useSession();
  const world = useWorld();
  const { core, core: { registry } } = useLogbook();
  const sum = useLogbookSummary();
  const cards = useCards();
  const latest = useLatest();
  const stones = useCairn();
  if (!world) return null;
  const pinned = cards.filter((card) => card.pinned);
  const afloat = world.read('meta.days-afloat').r;
  const empty = latest.length === 0;
  const shelf = registry.sets().find((def) => world.setView(def).have.length + world.setView(def).pool.length > 0) ?? registry.set('meta-keepsakes.tideline-twins');
  return (
    <Screen
      title={t('cover.title')}
      subtitle={afloat === 0 ? t('cover.subtitle.first', { raft: world.who.raftName }) : t('cover.subtitle', { raft: world.who.raftName, n: afloat })}
    >
      <Stack gap={6}>
        {pinned.length > 0 && (
          <Section title={t('cover.pinned')}>
            <div className="flex flex-wrap justify-center gap-3 px-1 py-2">
              {pinned.map((card, i) => (
                <button
                  key={card.docId} type="button" onClick={() => openCard(card.docId)} aria-label={`${card.title}, ${dateLabel(card.day, 'long')}`}
                  className={`min-w-0 max-w-36 grow basis-[5.9rem] ${['-rotate-3', 'rotate-2', '-rotate-1'][i % 3]} transition-transform active:scale-95`}
                >
                  <KeepsakeCardView card={card} size="thumb" />
                </button>
              ))}
            </div>
          </Section>
        )}

        {empty ? (
          <Card variant="inset">
            <span className="flex items-center gap-3">
              <span className="shrink-0"><OtterAvatar look={me?.otter} size={72} mood="happy" /></span>
              <span className="min-w-0 flex-1 text-ink-2">{t('cover.empty')}</span>
            </span>
          </Card>
        ) : (
          <Section title={t('cover.latest')}>
            <Card padded={false}>
              {latest.map((page) => (
                <ListRow
                  key={page.key} title={page.title} clamp={false} subtitle={dateLabel(core.ports.dayOf(page.at), 'soft')}
                  leading={page.art} onClick={page.open}
                />
              ))}
            </Card>
          </Section>
        )}

        <Stack gap={3} as="nav" aria-label={t('cover.title')}>
          {sum.revealed.keystones && (
            <Card onClick={() => go('/logbook/keystones')} className="w-full text-left">
              <span className="block w-full">
                <span className="flex justify-center"><Cairn stones={stones} height={120} /></span>
                <span className="mt-1 block font-display text-xl leading-tight font-semibold text-ink">{t('chapter.keystones')}</span>
                <span className="mt-0.5 block text-[0.95rem] text-ink-2">
                  {sum.raised === 0 ? t('keystones.cairn.zero') : t('chapter.keystones.count', { n: sum.raised })}
                </span>
                {sum.nearest && (
                  <span className="mt-1.5 block"><Badge icon={sum.nearest.def.icon}>{t('chapter.keystones.next', { title: sum.nearest.def.title })}</Badge></span>
                )}
              </span>
            </Card>
          )}
          {sum.revealed.sets && (
            <Chapter
              title={t('chapter.sets')} line={t('chapter.sets.count', { n: sum.setsComplete })} onOpen={() => go('/logbook/sets')}
              art={shelf ? <ItemArt item={shelf.items[0]!} whole size={60} /> : null}
              extra={sum.joinable > 0 ? <Badge tone="good" variant="solid" icon="✨">{t('chapter.sets.join', { n: sum.joinable })}</Badge> : undefined}
            />
          )}
          <Chapter
            title={t('chapter.cards')} line={t('chapter.cards.count', { n: sum.cards })} onOpen={() => go('/logbook/cards')}
            art={cards[0]
              ? <span className="text-5xl leading-none" aria-hidden="true">{cards[0].art}</span>
              : <BookMarked size={44} strokeWidth={1.8} className="text-pearl" aria-hidden="true" />}
          />
          <Chapter
            title={t('chapter.numbers')} line={t('chapter.numbers.sub')} onOpen={() => go('/logbook/numbers')}
            art={<Hash size={44} strokeWidth={2} className="text-shell" aria-hidden="true" />}
          />
        </Stack>
        <p className="pb-2 text-center text-sm text-ink-2 italic">{t('cover.more')}</p>
      </Stack>
    </Screen>
  );
}
