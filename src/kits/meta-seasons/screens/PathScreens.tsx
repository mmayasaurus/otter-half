// A2 (every path) and A3 (one path): the trail, its gifts, the shelf, and what a partner opened meanwhile.
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { Badge, Button, Card, EmptyState, OtterAvatar, Screen, Section, Sheet, toast } from '@/core/ui';
import { saveMine } from '../actions';
import { longDate } from '../calendar/dates';
import { seasonLabel } from '../calendar/seasons';
import { TIDE_BY_ID } from '../content/tides';
import { PATH_HEADLINE_STEP, PATHS, pathById } from '../content/paths';
import { GiftBox, PathEmblem, Scene } from '../components/art';
import { giftOfStep, giftOfTide, type OpenedGift, useGiftOpener } from '../components/GiftOpener';
import { PathTrail, useStates } from '../components/PathTrail';
import { pathTone, SEASON_TONE } from '../components/tones';
import { pathClaimId } from '../docs';
import { useSeasonPath, useSnap } from '../hooks';
import { todayOn } from '../paths/engine';
import { ports } from '../ports';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { PathDef } from '../types';
import { haulOf, haulWords, rewardWords } from '../words';

type Opener = ReturnType<typeof useGiftOpener>;

const switching = (work: Promise<void>) => void work.catch((e: unknown) => console.warn('[almanac] the path was not switched', e));

/** Walks another path, with six seconds to change one's mind. */
function useSwitch(): (pathId: string) => void {
  const { active, switchTo, allWalked, progress } = useSeasonPath();
  return (pathId) => {
    const before = active.id;
    switching(switchTo(pathId));
    sfx.play('whoosh');
    haptics.light();
    const canUndo = !allWalked && before !== pathId && progress[before].state !== 'finished';
    toast(t('paths.switched', { path: pathById(pathId)!.title }), {
      icon: pathById(pathId)!.icon, key: 'almanac-path', duration: 6000,
      ...(canUndo ? { action: { label: t('paths.switched.undo'), onClick: () => switching(switchTo(before)) } } : null),
    });
  };
}

/** Steps of today as filled pips. Never says whose they were. */
function TodayPips(): ReactElement {
  const { paths, today } = useSnap();
  const { here, elsewhere, other } = todayOn(paths.recorded, paths.active.id, today);
  const path = pathById(other)?.title ?? '';
  const words = elsewhere > 0
    ? here > 0 ? t('paths.today.split', { n: here, m: elsewhere, path })
      : elsewhere === 1 ? t('paths.today.oneElsewhere', { path }) : t('paths.today.elsewhere', { n: elsewhere, path })
    : here === 0 ? t('paths.today.none') : here === 1 ? t('paths.today.one') : t('paths.today.many', { n: here });
  return (
    <div className="flex items-center gap-3">
      <span className="flex flex-none gap-1.5" aria-hidden>{[1, 2, 3].map((n) => <span key={n} className="al-pip" data-on={n <= here ? 'true' : n <= here + elsewhere ? 'other' : 'false'} />)}</span>
      <span className="min-w-0 text-balance text-sm font-semibold text-ink">{words}</span>
    </div>
  );
}

function Hero({ path, children }: { path: PathDef; children?: ReactNode }): ReactElement {
  const { paths, settings } = useSnap();
  const { steps, state } = paths.progress[path.id];
  const big = path.steps[PATH_HEADLINE_STEP - 1];
  return (
    <Card as="section" padded={false} className="overflow-hidden" data-tone={pathTone(path.id)} aria-label={path.title}>
      <Scene id={path.season} height={104} />
      <div className="flex flex-col gap-4 p-4">
        <div>
          <p className="text-sm font-semibold text-ink-2">
            {seasonLabel(path.season, settings.names)}{paths.open && ` · ${state === 'finished' ? t('paths.state.finished') : t('paths.step', { n: steps })}`}
          </p>
          <h2 className="al-title font-display font-bold leading-tight text-ink">{path.title}</h2>
          <p className="mt-1 text-ink">{state === 'finished' ? path.finishLine : path.blurb}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-tone-soft p-3">
          <span className="grid size-12 flex-none place-items-center rounded-full bg-surface text-2xl" aria-hidden>{big.icon}</span>
          <div className="min-w-0 flex-[1_1_7rem]">
            <p className="text-sm text-ink-2">{t('paths.headline')}</p>
            <p className="font-semibold text-ink">{big.name}</p>
          </div>
        </div>
        {paths.open && !paths.allWalked && path.id === paths.active.id && <TodayPips />}
        {children}
      </div>
    </Card>
  );
}

function StepSheet({ pathId, n, opener, onClose }: { pathId: string; n: number | null; opener: Opener; onClose(): void }): ReactElement {
  const { claims } = useSnap();
  const stateOf = useStates(pathId);
  const step = n === null ? null : pathById(pathId)!.steps[n - 1];
  const opened = step !== null && stateOf(step.n) === 'opened';
  const claim = step && claims.get(pathClaimId(pathId, step.n));
  return (
    <Sheet open={step !== null} onClose={onClose} title={step ? (step.name ?? t('node.sheet.title', { n: step.n })) : undefined} tone={pathTone(pathId)}
      description={step?.name ? t('node.sheet.title', { n: step.n }) : undefined}>
      {step && (
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex items-center gap-4 rounded-2xl bg-tone-soft p-4">
            <span className="grid size-16 flex-none place-items-center rounded-full bg-surface text-3xl text-tone" aria-hidden>
              {step.icon ?? (step.reward.shells ? '🐚' : '🦪')}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink">{rewardWords(step)}</p>
              {step.blurb && <p className="text-ink-2">{step.blurb}</p>}
            </div>
          </div>
          <p className="text-ink-2">
            {opened && claim ? t('node.sheet.opened', { date: longDate(ports().localDay(undefined, claim.at), true) }) : t('node.sheet.ahead')}
          </p>
          {opened && (
            <Button
              block variant="secondary"
              onClick={() => {
                onClose();
                opener.show([giftOfStep(pathId, step.n, 'me', true)]);
              }}
            >
              {t('paths.replay')}
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** The trail with everything a tap on it can do. */
function Trail({ pathId, opener }: { pathId: string; opener: Opener }): ReactElement {
  const stateOf = useStates(pathId);
  const [reading, setReading] = useState<number | null>(null);
  const busy = opener.busy?.startsWith(`${pathId}.`) ? Number(opener.busy.slice(pathId.length + 1)) : null;
  return (
    <Card as="section" padded="sm" aria-label={pathById(pathId)!.title}>
      <PathTrail pathId={pathId} busy={busy} onStep={(n) => (stateOf(n) === 'reached' ? void opener.open(pathId, n) : setReading(n))} />
      <p role="status" className="px-2 text-center text-sm text-ink-2">{opener.offline ? t('paths.offline') : ''}</p>
      <StepSheet pathId={pathId} n={reading} opener={opener} onClose={() => setReading(null)} />
    </Card>
  );
}

/** What my partner opened since I last looked (P2). Seen once it is closed, replayed, or left behind. */
function AwayStrip({ opener }: { opener: Opener }): ReactElement | null {
  const { claims, mine, people, ready } = useSnap();
  const partner = people.partner;
  const since = mine.claimsSeenAt ?? 0;
  const fresh = !ready || !partner ? [] : [...claims.values()].filter((c) => c.by === partner.id && c.at > since).sort((a, b) => a.at - b.at);
  const last = fresh.at(-1)?.at ?? 0;
  const shown = useRef({ last: 0, from: 0 });
  useEffect(() => {
    if (last > 0 && shown.current.last === 0) shown.current.from = performance.now();
    shown.current.last = last;
  }, [last]);
  useEffect(() => () => {
    const { last: at, from } = shown.current;
    if (at > 0 && performance.now() - from > 1500) void saveMine(almanacCore(), { claimsSeenAt: at }).catch(() => undefined);
  }, []);
  if (fresh.length === 0 || !partner) return null;

  const seen = () => void saveMine(almanacCore(), { claimsSeenAt: last }).catch(() => undefined);
  const gifts = fresh.flatMap((c): OpenedGift[] => {
    if (c.kind === 'path') return pathById(c.pathId) && c.n ? [giftOfStep(c.pathId!, c.n, 'partner', true)] : [];
    const tide = TIDE_BY_ID.get(c.tideId ?? '');
    return tide ? [giftOfTide(tide, c.kind, 'partner', true)] : [];
  });
  const what = haulWords(haulOf(gifts.map((g) => ({ reward: g.reward, name: g.reward.itemRef ? g.title : undefined, icon: g.icon }))));
  return (
    <Card tone="pearl" as="section" className="flex flex-col gap-3" data-away>
      <div className="flex items-start gap-3">
        <span className="flex-none text-tone"><GiftBox size={30} /></span>
        <p className="min-w-0 text-ink">
          {t(gifts.length === 1 ? 'paths.away.one' : 'paths.away.many', { name: partner.name, n: gifts.length, what })}
        </p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" variant="secondary" onClick={seen}>{t('paths.away.dismiss')}</Button>
        <Button
          size="sm" className="flex-1"
          onClick={() => {
            seen();
            opener.show(gifts);
          }}
        >
          {t(gifts.length === 1 ? 'paths.away.see.one' : 'paths.away.see.many')}
        </Button>
      </div>
    </Card>
  );
}

const giftCount = (n: number) => (n === 1 ? t('paths.gifts.one') : t('paths.gifts.many', { n }));

function ShelfCard({ path }: { path: PathDef }): ReactElement {
  const { paths, settings } = useSnap();
  const walk = useSwitch();
  const { steps, state, claimable } = paths.progress[path.id];
  const words = state === 'unwalked' ? t('paths.state.unwalked') : state === 'finished' ? t('paths.state.finished') : t('paths.state.walking', { n: steps });
  return (
    <Card as="li" data-tone={pathTone(path.id)} className="flex flex-col gap-3">
      <button type="button" className="flex min-h-12 items-center gap-3 text-start" aria-label={t('paths.view', { path: path.title })} onClick={() => go(`/almanac/paths/${path.id}`)}>
        <PathEmblem icon={path.icon} size={52} walked={state === 'finished'} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-bold text-ink">{path.title}</span>
          <span className="block text-sm text-ink-2">{seasonLabel(path.season, settings.names)} · {words}</span>
          {claimable.length > 0 && <Badge tone="accent" className="mt-1">{giftCount(claimable.length)}</Badge>}
        </span>
      </button>
      {state !== 'finished' && <Button size="sm" variant="secondary" block onClick={() => walk(path.id)}>{t('paths.walk')}</Button>}
    </Card>
  );
}

/** One calm card when the couple walks an out-of-season path. "Stay here" closes it for this visit. */
function InSeasonCard(): ReactElement | null {
  const { now, paths } = useSnap();
  const walk = useSwitch();
  const [stay, setStay] = useState(false);
  const path = PATHS.find((p) => p.season === now.season && paths.progress[p.id].state !== 'finished');
  if (stay || !path || paths.allWalked || paths.active.season === now.season) return null;
  return (
    <Card tone={SEASON_TONE[path.season]} className="flex flex-col gap-3">
      <p className="text-ink">{t('paths.inSeason', { path: path.title })}</p>
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" variant="secondary" onClick={() => setStay(true)}>{t('paths.inSeason.stay')}</Button>
        <Button size="sm" className="flex-1" onClick={() => walk(path.id)}>{t('paths.inSeason.switch')}</Button>
      </div>
    </Card>
  );
}

/** A path that filled up while gifts were still wrapped: the trail moved on, the gifts did not. */
function WrappedCard(): ReactElement | null {
  const { paths } = useSnap();
  const path = PATHS.find((p) => (paths.allWalked || p.id !== paths.active.id) && paths.progress[p.id].state === 'finished' && paths.progress[p.id].claimable.length > 0);
  if (!path) return null;
  const n = paths.progress[path.id].claimable.length;
  return (
    <Card tone={pathTone(path.id)} className="flex flex-col gap-3">
      <p className="text-ink">{t(n === 1 ? 'paths.wrapped.one' : 'paths.wrapped.many', { path: path.title, n })}</p>
      <Button size="sm" block onClick={() => go(`/almanac/paths/${path.id}`)}>{t('paths.wrapped.go')}</Button>
    </Card>
  );
}

function LockedPaths(): ReactElement {
  const { paths, people } = useSnap();
  const { active, opensOn, rule } = paths;
  return (
    <Screen title={t('paths.title')} tone={pathTone(active.id)}>
      <div className="flex flex-col gap-5">
        <Hero path={active}>
          <p className="rounded-2xl border-2 border-dashed border-line p-3 font-semibold text-ink">
            {opensOn ? t('paths.locked', { level: rule.level, date: longDate(opensOn) }) : t('paths.lockedLevel', { level: rule.level })}
          </p>
        </Hero>
        <Card as="section" padded="sm" className="relative overflow-hidden" aria-label={active.title}>
          <PathTrail pathId={active.id} preview={4} />
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2" aria-hidden>{people.me && <OtterAvatar look={people.me.otter} size={64} mood="happy" />}</span>
        </Card>
        <p className="text-center text-ink-2">{t('paths.lockedHint')}</p>
      </div>
    </Screen>
  );
}

function OpenAll({ pathId, opener }: { pathId: string; opener: Opener }): ReactElement | null {
  const n = useSnap().paths.progress[pathId].claimable.length;
  if (n < 2 && opener.busy !== 'all') return null;
  return <Button block variant="accent" loading={opener.busy === 'all'} onClick={() => void opener.openAll(pathId)}>{t('paths.openAll', { n })}</Button>;
}

export function PathsScreen(): ReactElement {
  const { paths } = useSnap();
  const { active, shelf, allWalked, claimable } = useSeasonPath();
  const opener = useGiftOpener();
  if (!paths.open) return <LockedPaths />;
  return (
    <Screen
      title={t('paths.title')} tone={pathTone(active.id)}
      footer={!allWalked && (claimable.length >= 2 || opener.busy === 'all') ? <OpenAll pathId={active.id} opener={opener} /> : undefined}
    >
      <div className="flex flex-col gap-5">
        <AwayStrip opener={opener} />
        <WrappedCard />
        {allWalked ? (
          <Card className="flex flex-col items-center gap-2 text-center">
            <span className="flex gap-2">{PATHS.map((p) => <span key={p.id} data-tone={pathTone(p.id)}><PathEmblem icon={p.icon} walked size={48} /></span>)}</span>
            <h2 className="font-display text-xl font-bold text-ink">{t('paths.allWalked')}</h2>
            <p className="text-ink-2">{t('paths.allWalked.body')}</p>
          </Card>
        ) : (
          <>
            <Hero path={active} />
            <Trail key={active.id} pathId={active.id} opener={opener} />
            <p className="px-2 text-center text-sm text-ink-2">{t('paths.how')}</p>
            <InSeasonCard />
          </>
        )}
        <Section title={t(allWalked ? 'paths.shelf.all' : 'paths.shelf')} description={allWalked ? undefined : t('paths.shelf.note')}>
          <ul className="flex flex-col gap-3">{(allWalked ? PATHS : shelf).map((p) => <ShelfCard key={p.id} path={p} />)}</ul>
        </Section>
      </div>
      {opener.dialog}
    </Screen>
  );
}

export function OnePathScreen({ pathId }: { pathId: string }): ReactElement {
  const { paths } = useSnap();
  const opener = useGiftOpener();
  const walk = useSwitch();
  const path = pathById(pathId);
  if (!path) {
    return (
      <Screen title={t('paths.title')}>
        <EmptyState icon="🧭" title={t('paths.unknown')} body={t('paths.unknown.body')}
          action={<Button onClick={() => go('/almanac/paths', { replace: true })}>{t('paths.unknown.action')}</Button>} />
      </Screen>
    );
  }
  if (!paths.open) return <LockedPaths />;
  const { state, claimable } = paths.progress[pathId];
  const on = paths.active.id === pathId && !paths.allWalked;
  return (
    <Screen
      title={path.title} tone={pathTone(pathId)}
      footer={
        <div className="flex flex-col gap-2">
          {(claimable.length >= 2 || opener.busy === 'all') && <OpenAll pathId={pathId} opener={opener} />}
          {state === 'finished' ? (
            <p className="py-2 text-center font-semibold text-ink-2">{t('paths.state.finished')}</p>
          ) : on ? (
            <p className="py-2 text-center font-semibold text-ink-2">{t('paths.on')}</p>
          ) : (
            <Button block variant={claimable.length >= 2 ? 'secondary' : 'primary'} onClick={() => walk(pathId)}>{t('paths.walk')}</Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <Hero path={path} />
        <Trail pathId={pathId} opener={opener} />
      </div>
      {opener.dialog}
    </Screen>
  );
}
