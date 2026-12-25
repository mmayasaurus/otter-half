// Tonight: in the same room or not, and in what mood (spec 4.2). Shared, and never says who set it or when.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { pulse, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Card, Section, SegmentedControl, Sheet, cx } from '@/core/ui';
import { useTonight } from '@/kits/party-deck-kit';
import { FilterChips } from '@/kits/party-stage-kit';
import { moodOf, tonightFresh, tonightLine } from '../model/misc';
import type { TonightSetting } from '../model/types';
import { MOODS, TONIGHT } from '../strings';

const SETTINGS: { value: TonightSetting; label: string }[] = [{ value: 'together', label: TONIGHT.together }, { value: 'apart', label: TONIGHT.apart }];
const NONE = 'none';
const MOOD_OPTIONS = [{ id: NONE, label: TONIGHT.moodNone }, ...MOODS.map((m) => ({ id: m.id, label: `${m.emoji} ${m.label}` }))];
type MoodId = NonNullable<ReturnType<typeof useTonight>['tonight']['mood']>;

export function TonightStrip() {
  const { tonight, set } = useTonight();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const fresh = tonightFresh(tonight.setAt, now());
  const mood = fresh ? moodOf(tonight.mood) : undefined;

  // A change that did not come from this phone just appears, with one small pulse.
  const mine = useRef(false);
  const shown = `${tonight.setting}|${tonight.mood ?? ''}|${fresh}`;
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    if (!mine.current && box.current) pulse(box.current, { scale: 1.02, duration: 300 });
    mine.current = false;
  }, [shown]);

  const write = (patch: Parameters<typeof set>[0]) => { mine.current = true; void set(patch); };
  const pickMood = (ids: string[]) => {
    const id = ids[0] ?? NONE;
    write({ setting: tonight.setting, mood: id === NONE ? undefined : (id as MoodId) });
    setOpen(false);
  };

  return (
    <Section title={TONIGHT.heading} data-section="tonight">
      <div ref={box} data-fresh={fresh} data-setting={tonight.setting} data-mood={mood?.id ?? ''}>
        <Card className={cx(!fresh && 'outline-2 outline-dashed -outline-offset-2 outline-line-strong')}>
          <SegmentedControl label={TONIGHT.control} options={SETTINGS} value={tonight.setting}
            onChange={(setting) => { sfx.play('slide'); write({ setting }); }} />
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border-2 border-line-strong bg-surface px-3.5 text-sm font-bold text-ink">
              {mood ? <><span aria-hidden="true">{mood.emoji}</span>{mood.label}</> : TONIGHT.moodAdd}
              <ChevronDown size={16} aria-hidden="true" className="text-ink-2" />
            </button>
            <p data-tonight-line="" className="min-w-0 flex-[1_1_9rem] text-sm leading-snug text-ink-2">
              {tonightLine(tonight, now())}{!fresh && <span className="block">{TONIGHT.hint}</span>}
            </p>
          </div>
        </Card>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={TONIGHT.moodSheet} description={TONIGHT.moodSheetBody}>
        <div className="pb-3"><FilterChips single options={MOOD_OPTIONS} value={[mood?.id ?? NONE]} onChange={pickMood} /></div>
      </Sheet>
    </Section>
  );
}
