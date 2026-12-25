// Cove settings (spec 3.8), in two groups, so nobody changes a shared thing by accident.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useSearch } from 'wouter';
import { useNav } from '@/core/nav';
import { day, notify } from '@/core/services';
import { Card, ListRow, Screen, Section, SegmentedControl, Select, Stack, Switch, toast } from '@/core/ui';
import { ShareDial, useLowTide, useShareDefault } from '@/kits/pet-cove-kit';
import type { CoveSettings, ShareCategory } from '@/kits/pet-cove-kit';
import { EVENING_HOURS } from './night';
import { useCove } from './state';
import { S } from './strings';

const CATEGORIES: readonly ShareCategory[] = ['goals', 'checkin', 'journal', 'calm', 'rituals', 'rest'];
const FOCUS = ['sharing', 'feed', 'world', 'pearls', 'sound'] as const;

function saved(work: Promise<unknown>): void {
  work.catch((error: unknown) => {
    console.warn('[pet-cove] a setting was not saved', error);
    toast(S.kitError);
  });
}

function ShareRow({ category }: { category: ShareCategory }): ReactNode {
  const [level, setLevel] = useShareDefault(category);
  return (
    <div data-share={category}>
      <h3 className="m-0 mb-2 text-base">{S.shareCat[category]}</h3>
      <ShareDial compact category={category} value={level} onChange={(l) => saved(setLevel(l))} />
    </div>
  );
}

function FeedRow({ category }: { category: ShareCategory }): ReactNode {
  const { settings, saveSettings } = useCove();
  const [level] = useShareDefault(category);
  const full = level === 'full';
  return (
    <Switch label={S.feedSwitch(S.shareCat[category].toLowerCase())} description={full ? undefined : S.feedHint} disabled={!full}
      value={full && settings.feedOptIn[category] === true} onChange={(on) => saved(saveSettings({ feedOptIn: { [category]: on } }))} />
  );
}

export default function SettingsScreen(): ReactNode {
  const nav = useNav();
  const focus = new URLSearchParams(useSearch()).get('focus');
  const { me, partner, settings, saveSettings } = useCove();
  const rest = useLowTide();
  const save = (patch: Partial<CoveSettings>): void => saved(saveSettings(patch));

  useEffect(() => {
    if (!FOCUS.some((f) => f === focus)) return;
    const t = setTimeout(() => document.getElementById(`cove-${focus}`)?.scrollIntoView({ block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [focus]);

  const mode = useRef(settings.pearlSpending);
  mode.current = settings.pearlSpending;
  const votePearls = (vote: 'open' | 'ask-first'): void => {
    if (vote === settings.myPearlVote) return;
    const before = settings.pearlSpending;
    saved(saveSettings({ myPearlVote: vote }).then(async () => {
      // "Open" takes both of us, so my vote may change nothing: a note goes out only when the mode really moved.
      await new Promise((r) => setTimeout(r, 150));
      const after = mode.current;
      if (!partner || after === before) return;
      await notify.partner({ feature: 'pet-cove', kind: 'info', title: S.pearlModeTitle(after), key: `pet-cove:pearl-mode:${after}:${day.today()}` });
    }));
  };
  const hours = EVENING_HOURS.map((h) => ({ value: String(h), label: `${h}:00` }));
  const partnerName = partner?.name ?? S.yourPartner;

  return (
    <Screen title={S.setTitle} tone="cove" back>
      <Stack gap={8}>
        <Stack gap={5}>
          <h2 className="m-0 text-2xl">{S.setJustYou}</h2>
          <section id="cove-sharing" className="scroll-mt-20">
            <Section title={S.setShareHead}><Card><Stack gap={5}>{CATEGORIES.map((c) => <ShareRow key={c} category={c} />)}</Stack></Card></Section>
          </section>
          <section id="cove-feed" className="scroll-mt-20">
            <Section title={S.setFeedHead}><Card><Stack gap={4}>{CATEGORIES.map((c) => <FeedRow key={c} category={c} />)}</Stack></Card></Section>
          </section>
          <section id="cove-sound" className="scroll-mt-20">
            <Card>
              <Stack gap={4}>
                <Select label={S.setEvening} options={hours} value={String(settings.eveningHour)} onChange={(h) => save({ eveningHour: Number(h) })} />
                <Switch label={S.setQuiet} description={S.setQuietHint} value={settings.quietCalls} onChange={(quietCalls) => save({ quietCalls })} />
              </Stack>
            </Card>
          </section>
          <Card padded={false}><ListRow leading="🛌" title={S.lowTide} subtitle={S.lowTideSub} trailing={rest.on ? S.lowTideOn : undefined} chevron onClick={() => nav.go('/low-tide')} /></Card>
        </Stack>
        <Stack gap={5}>
          <div><h2 className="m-0 text-2xl">{S.setBoth}</h2><p className="m-0 mt-1 text-sm text-ink-2">{S.setBothNote}</p></div>
          <section id="cove-world" className="scroll-mt-20">
            <Card>
              <Stack gap={5}>
                <div>
                  <h3 className="m-0 mb-2 text-base">{S.setHemisphere}</h3>
                  <SegmentedControl block label={S.setHemisphere} value={settings.hemisphere} options={[{ value: 'north', label: S.north }, { value: 'south', label: S.south }]} onChange={(hemisphere) => save({ hemisphere })} />
                </div>
                <Switch label={S.setSeasons} description={S.setSeasonsHint} value={settings.seasonsOn} onChange={(seasonsOn) => save({ seasonsOn })} />
                <Switch label={S.setColors} description={S.setColorsHint} value={settings.myShowColors} onChange={(myShowColors) => save({ myShowColors })} />
              </Stack>
            </Card>
          </section>
          <section id="cove-pearls" className="scroll-mt-20">
            <Card>
              <Stack gap={2}>
                <h3 className="m-0 text-base">{S.setPearl}</h3>
                <SegmentedControl block label={S.setPearl} value={settings.myPearlVote} options={[{ value: 'open', label: S.pearlOpen }, { value: 'ask-first', label: S.pearlAsk }]} onChange={votePearls} />
                <p className="m-0 text-sm text-ink" role="status">{S.pearlModeTitle(settings.pearlSpending)}</p>
                <p className="m-0 text-sm text-ink-2">{S.pearlOpenHint} {S.pearlMutual}</p>
                <p className="m-0 text-sm text-ink-2">{S.pearlAskHint}</p>
              </Stack>
            </Card>
          </section>
          <Card variant="flat" className="bg-surface-2" data-member={me.id}>
            <h2 className="m-0 mb-2 text-lg">{S.canSeeTitle(partnerName)}</h2>
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-ink-2">{S.canSee.map((l) => <li key={l}>{l}</li>)}</ul>
          </Card>
        </Stack>
      </Stack>
    </Screen>
  );
}
