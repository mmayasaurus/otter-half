// The home card (H1) and the settings section, as hooks. The shell blocks render exactly these.
import { go } from '@/core/nav';
import { Card, ListRow, SegmentedControl, Switch } from '@/core/ui';
import { saveMine } from './actions';
import { CalendarCard, PrepCard, SeasonPathCard } from './components/pieces';
import { openPathGifts, type Snap } from './core';
import { useAlmanacSettings, usePrepPrompts, useSnap } from './hooks';
import { YOUR_DAYS_MAX } from './calendar/yourdays';
import { almanacCore } from './store';
import { t } from './strings';
import type { HomeCard, SettingsSection } from './types';

/** The bands of the home kit: higher sits nearer the top. */
export const PRIORITY = { yourDay: 92, prep: 68, gift: 65, headline: 55, path: 45 } as const;

/** Which card this phone shows, apart from the private preparation card. Null: nothing worth a card today. */
export function homeCardPlan(s: Pick<Snap, 'now' | 'paths' | 'tideGifts'>): { card: 'path' | 'calendar'; priority: number } | null {
  const { headline, yourDays } = s.now;
  const gift = s.tideGifts.length > 0 || openPathGifts(s).length > 0;
  if (s.paths.open) {
    if (s.paths.allWalked && !gift && !headline) return null;
    const priority = yourDays.length > 0 ? PRIORITY.yourDay : gift ? PRIORITY.gift : headline ? PRIORITY.headline : PRIORITY.path;
    return { card: 'path', priority };
  }
  if (gift) return { card: 'calendar', priority: yourDays.length > 0 ? PRIORITY.yourDay : PRIORITY.gift };
  // Raft Day has its own card, from the recap.
  if (!headline || headline.kind === 'raft-day' || headline.kind === 'season') return null;
  return { card: 'calendar', priority: yourDays.length > 0 ? PRIORITY.yourDay : PRIORITY.headline };
}

function useHomeCard(): HomeCard | null {
  const snap = useSnap();
  const prep = usePrepPrompts().find((p) => !p.dismissed);
  if (!snap.people.me) return null;
  if (prep) {
    return { id: `almanac-prep-${prep.yourDay.id}`, priority: PRIORITY.prep, dismissible: true, render: () => <PrepCard key={prep.yourDay.id} prompt={prep} /> };
  }
  const plan = homeCardPlan(snap);
  if (!plan) return null;
  return { id: 'almanac', priority: plan.priority, render: () => (plan.card === 'path' ? <SeasonPathCard /> : <CalendarCard />) };
}

function SettingsRows() {
  const [settings, update] = useAlmanacSettings();
  const { mine, yourDays } = useSnap();
  const save = (p: Promise<void>) => void p.catch(() => undefined);
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold text-ink">{t('settings.hemisphere')}</h3>
        <SegmentedControl
          label={t('settings.hemisphere')} value={settings.hemisphere} onChange={(hemisphere) => save(update({ hemisphere }))}
          options={[{ value: 'north' as const, label: t('settings.hemisphere.north') }, { value: 'south' as const, label: t('settings.hemisphere.south') }]}
        />
        <p className="text-sm text-ink-2">{t('settings.hemisphere.note')}</p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold text-ink">{t('settings.names')}</h3>
        <SegmentedControl
          label={t('settings.names')} value={settings.names} onChange={(names) => save(update({ names }))}
          options={[{ value: 'nature' as const, label: t('settings.names.nature') }, { value: 'cove' as const, label: t('settings.names.cove') }]}
        />
        <p className="text-sm text-ink-2">{t('settings.names.note')}</p>
      </div>
      <Switch
        label={t('settings.moon')} description={t('settings.moon.note')} value={mine.showMoon !== false}
        onChange={(showMoon) => save(saveMine(almanacCore(), { showMoon }))}
      />
      <ListRow
        className="-mx-4" leading="🎏" title={t('settings.days')} clamp={false} onClick={() => go('/almanac/days')}
        subtitle={yourDays.length > 0 ? t('settings.days.count', { n: yourDays.length, max: YOUR_DAYS_MAX }) : t('settings.days.none')}
      />
    </Card>
  );
}

function useSettingsSection(): SettingsSection | null {
  return { id: 'almanac', title: t('settings.title'), icon: '🗓️', order: 70, render: () => <SettingsRows /> };
}

/** For a host that takes hooks. Use these or the shell blocks, never both. */
export const almanacSlots: { id: 'meta-seasons'; homeCard: () => HomeCard | null; settingsSection: () => SettingsSection | null } = {
  id: 'meta-seasons', homeCard: useHomeCard, settingsSection: useSettingsSection,
};
