// Adventure settings (spec 3.5): the same block in the hub's sheet and in the app's Settings.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { MutualSwitchRow, useMutualSwitch } from '@/core/consent';
import { useConnection } from '@/core/sdk';
import { SegmentedControl, Switch } from '@/core/ui';
import { CONTENT_V } from '@/kits/rpg-content';
import { ENGINE_V } from '@/kits/rpg-engine';
import { SAVE_V, rpg, useCampaign, useRpgSettings } from '@/kits/rpg-save';
import { RpgUiSettings } from '@/kits/rpg-ui';
import { toastError } from './actions';
import { choosePace, useAsks, useKeepSettings } from './asks';
import type { KettleDepth, Pace } from './derive';
import { KETTLE_LABEL, S, say } from './strings';
import { useNoticePrefs } from './today';
import type { NoticePrefs } from './today';

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h3 className="font-display text-lg leading-tight font-semibold">{title}</h3>
      {children}
      {note && <p className="text-sm leading-snug text-ink-2">{note}</p>}
    </section>
  );
}

const PACES: { value: Pace; label: string }[] = [{ value: 'daily', label: S['pace.daily'] }, { value: 'weekends', label: S['pace.weekends'] }];
const DEPTHS = (Object.keys(KETTLE_LABEL) as KettleDepth[]).map((value) => ({ value, label: KETTLE_LABEL[value] }));
const NOTICES: { key: keyof NoticePrefs; label: string }[] = [
  { key: 'turn', label: S['set.notices.turn'] }, { key: 'gifts', label: S['set.notices.gifts'] }, { key: 'news', label: S['set.notices.news'] },
];

function Reveals() {
  return <Group title={S['set.reveals']}><RpgUiSettings /></Group>;
}

function Signed() {
  const { online } = useConnection();
  const settings = useRpgSettings();
  const asks = useAsks();
  const deep = useMutualSwitch('custom.rpg.deep-coals');
  const [prefs, setPrefs] = useNoticePrefs();
  /** What I just asked the server for, shown until its answer is here. */
  const [pending, setPending] = useState<{ pace?: Pace; dontWait?: boolean }>({});
  useKeepSettings();

  const save = (p: typeof pending, work: Promise<void>): void => {
    setPending((was) => ({ ...was, ...p }));
    void work.catch(toastError).finally(() => setPending({}));
  };
  const pace = pending.pace ?? settings.pace;
  return (
    <>
      {!online && <p role="status" className="rounded-control bg-surface-2 px-3 py-2 text-sm font-bold">{S['set.offline']}</p>}
      <Group title={S['set.pace']} note={S['set.pace.help']}>
        <SegmentedControl
          block label={S['set.pace']} options={PACES.map((p) => ({ ...p, disabled: !online }))} value={pace}
          onChange={(v) => { if (v !== pace) save({ pace: v }, choosePace(v)); }}
        />
      </Group>
      <Group title={S['set.tuning']}>
        <Switch
          label={S['set.gentler']} value={asks.mine.gentler} disabled={!online} onChange={(gentler) => asks.ask({ gentler })}
          description={S['set.gentler.help']}
        />
        {asks.gentler && !asks.mine.gentler && <p role="status" className="text-sm font-bold">{S['set.gentler.pair']}</p>}
        <MutualSwitchRow id="custom.rpg.knottier" title={S['set.knottier']} blurb={S['set.knottier.help']} />
        {asks.gentler && <p className="text-sm font-bold text-ink-2">{S['set.knottier.rest']}</p>}
      </Group>
      <Group title={S['set.table']}>
        <MutualSwitchRow id="custom.rpg.open-table" title={S['set.open']} blurb={S['set.open.help']} />
      </Group>
      <Group title={S['set.kettle']} note={S['set.kettle.help']}>
        <SegmentedControl
          block label={S['set.kettle']} options={DEPTHS} value={asks.mine.kettle}
          onChange={(kettle) => {
            asks.ask({ kettle });
            // the mutual switch is what the Kettle itself checks before it keeps an answer truly private
            if (deep.mine !== (kettle === 'deep-coals')) void Promise.resolve(deep.setMine(kettle === 'deep-coals')).catch(toastError);
          }}
        />
        <p role="status" className="text-sm font-bold">{say('set.kettle.now', { depth: KETTLE_LABEL[asks.kettle] })}</p>
      </Group>
      <Group title={S['set.together']}>
        <Switch
          label={S['set.dont-wait']} description={S['set.dont-wait.help']} disabled={!online} value={pending.dontWait ?? settings.dontWaitForMe}
          onChange={(dontWait) => save({ dontWait }, rpg.setSettings({ dontWaitForMe: dontWait }))}
        />
      </Group>
      <Group title={S['set.notices']} note={S['set.notices.help']}>
        {NOTICES.map(({ key, label }) => (
          <Switch key={key} label={label} value={prefs[key]} onChange={(on) => void setPrefs({ ...prefs, [key]: on }).catch(toastError)} />
        ))}
      </Group>
      <Reveals />
      <p className="nums text-sm text-ink-3">{say('set.versions', { content: CONTENT_V, engine: ENGINE_V, save: SAVE_V })}</p>
    </>
  );
}

export default function SettingsBlock() {
  const { status } = useCampaign();
  return (
    <div className="flex flex-col gap-6">
      {status === 'ready' ? <Signed /> : <><Reveals />{status === 'none' && <p className="text-ink-2">{S['set.unsigned']}</p>}</>}
    </div>
  );
}
