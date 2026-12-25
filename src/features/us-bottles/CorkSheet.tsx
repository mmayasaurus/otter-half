// "How should it open?" — four ways, one choice.
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { CalendarHeart, Clock3, Hourglass, Shuffle, Waves } from 'lucide-react';
import { now } from '@/core/sdk';
import { day } from '@/core/services';
import { haptics, sfx } from '@/core/fx';
import { Button, Chip, Sheet, TextField, cx } from '@/core/ui';
import { DateTimeField, SurpriseSwitch, freshAt, zonesDiffer } from './DateTimeField';
import { PROBLEMS } from './copy';
import { BUILT_IN_IDEAS } from './ideas';
import { cleanCondition, condOk, ideaChips, ideaPool, initialRule, keyDateOptions, validateDraft, writtenIdeas, type SealCtx } from './logic';
import { LIMITS, type Bottle, type BottleDraft, type DraftRule, type RuleKind } from './model';
import { dayWords, inDaysWords } from './time';
import { useDates, type Us } from './useNotes';
import { useIdeas } from './useIdeas';

export function useSealCtx(us: Us): () => SealCtx {
  const keyDates = useDates();
  return () => ({ now: now(), today: day.today(), myTz: us.myTz, theirTz: us.partner ? us.theirTz : undefined, keyDates });
}

function Option({ kind, icon, title, body, checked, onPick, children }: {
  kind: RuleKind; icon: ReactNode; title: string; body: string; checked: boolean; onPick(): void; children?: ReactNode;
}): ReactElement {
  return (
    <div className={cx('rounded-card border-2 bg-surface transition-colors', checked ? 'border-primary' : 'border-line')} data-option={kind}>
      <label className="flex min-h-16 cursor-pointer items-center gap-3 rounded-card px-3 py-2 has-focus-visible:outline-3 has-focus-visible:outline-(--oh-focus)">
        <input type="radio" name="ub-rule" className="sr-only" checked={checked} onChange={onPick} />
        <span aria-hidden="true" className={cx('grid size-10 shrink-0 place-items-center rounded-control', checked ? 'bg-primary text-primary-ink' : 'bg-surface-2 text-ink-2')}>{icon}</span>
        <span className="min-w-0 flex-1"><span className="block font-bold">{title}</span><span className="block text-sm text-ink-2">{body}</span></span>
        <span aria-hidden="true" className={cx('grid size-6 shrink-0 place-items-center rounded-pill border-2', checked ? 'border-primary' : 'border-line-strong')}>
          {checked && <span className="size-3 rounded-pill bg-primary" />}
        </span>
      </label>
      {checked && children && <div className="border-t border-line px-3 pt-3 pb-4">{children}</div>}
    </div>
  );
}

export function CorkSheet({ open, onClose, draftId, draft, us, sent, busy, onChange, onSeal, onBrowse }: {
  open: boolean; onClose(): void; draftId: string; draft: BottleDraft; us: Us; sent: Bottle[]; busy: boolean;
  onChange(patch: { rule?: DraftRule; label?: string }): void; onSeal(rule: DraftRule): void; onBrowse(): void;
}): ReactElement {
  const ctx = useSealCtx(us);
  const [shuffles, setShuffles] = useState(0);
  const [tried, setTried] = useState(false);
  const rule = initialRule(draft);
  const c = ctx();
  const dates = useMemo(() => keyDateOptions(c.keyDates, c.today), [c.keyDates, c.today]);
  const { couple } = useIdeas(us.me.id);
  const pool = useMemo(() => ideaPool({ couple, builtIn: BUILT_IN_IDEAS, written: writtenIdeas(sent) }), [couple, sent]);
  const chips = useMemo(() => ideaChips(pool, draftId, shuffles), [pool, draftId, shuffles]);
  const problem = validateDraft({ ...draft, rule }, c);

  const choose = (next: DraftRule): void => {
    haptics.tap();
    sfx.play('tap');
    setTried(false);
    onChange({ rule: next });
  };
  const old = draft.rule;
  const pick = (rk: RuleKind): void => {
    if (rule?.rk === rk) return;
    if (rk === 'now') choose({ rk });
    else if (rk === 'at') choose(freshAt(us));
    else if (rk === 'key') choose({ rk, keyDateId: dates[0]?.id ?? '', surprise: false });
    else choose({ rk, cond: draft.idea?.cond ?? (old?.rk === 'when' ? old.cond : '') });
  };
  const seal = (): void => {
    if (!rule || problem) {
      setTried(true);
      haptics.error();
      return;
    }
    // A hidden zone switch means the time is mine, whatever the draft says.
    onSeal(rule.rk === 'at' && !zonesDiffer(rule, us) ? { ...rule, zone: 'mine' } : rule);
  };

  return (
    <Sheet open={open} onClose={onClose} title="How should it open?" size="full" footer={(
      <div className="flex flex-col gap-1">
        {tried && problem && problem !== 'soon' && problem !== 'far' && problem !== 'cond' && <p role="alert" className="pb-1 text-center text-sm font-bold text-bad">{PROBLEMS[problem]}</p>}
        <Button block size="lg" loading={busy} disabled={!rule} onClick={seal}>Seal and send</Button>
        <Button block variant="ghost" onClick={onClose}>Keep writing</Button>
      </div>
    )}>
      <div role="radiogroup" aria-label="How should it open?" className="flex flex-col gap-3 pb-2">
        <Option kind="now" icon={<Waves size={20} />} title="Right away" body={`It bobs into ${us.name}'s bay, ready now.`} checked={rule?.rk === 'now'} onPick={() => pick('now')} />
        <Option kind="at" icon={<Clock3 size={20} />} title="At a date and time" body="Corked until a moment you pick." checked={rule?.rk === 'at'} onPick={() => pick('at')}>
          {rule?.rk === 'at' && <DateTimeField rule={rule} us={us} onChange={choose} problem={problem === 'soon' || problem === 'far' || problem === 'no-time' ? problem : null} />}
        </Option>
        <Option kind="key" icon={<CalendarHeart size={20} />} title="On a key date" body="Opens on a day that matters to you two." checked={rule?.rk === 'key'} onPick={() => pick('key')}>
          {rule?.rk === 'key' && (dates.length ? (
            <div className="flex flex-col gap-3">
              <div role="radiogroup" aria-label="Your key dates" className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                {dates.map((d) => (
                  <button key={d.id} type="button" role="radio" aria-checked={d.id === rule.keyDateId} data-key-date={d.id} onClick={() => choose({ ...rule, keyDateId: d.id })}
                    className={cx('flex min-h-12 items-center gap-3 rounded-control px-3 py-1.5 text-left', d.id === rule.keyDateId ? 'bg-primary-soft' : 'bg-surface-2/50')}>
                    <span aria-hidden="true" className="text-xl">{d.emoji ?? '📅'}</span>
                    <span className="min-w-0 flex-1"><span className="block font-bold break-words">{d.title}</span><span className="block text-sm text-ink-2">{dayWords(d.day, c.today)} · {inDaysWords(d.inDays)}</span></span>
                  </button>
                ))}
              </div>
              <SurpriseSwitch value={rule.surprise === true} us={us} onChange={(surprise) => choose({ ...rule, surprise })} />
            </div>
          ) : <p className="text-sm text-ink-2">No key dates yet. Pick a date and time instead, or add your dates in the Almanac.</p>)}
        </Option>
        <Option kind="when" icon={<Hourglass size={20} />} title="Open when…" body={`${us.Name} chooses the moment.`} checked={rule?.rk === 'when'} onPick={() => pick('when')}>
          {rule?.rk === 'when' && (
            <div className="flex flex-col gap-3">
              <TextField label="Open when" placeholder="you can't sleep" value={rule.cond} maxLength={LIMITS.cond + 12} onChange={(cond) => onChange({ rule: { rk: 'when', cond } })}
                error={(tried || cleanCondition(rule.cond).length > LIMITS.cond) && !condOk(cleanCondition(rule.cond)) ? PROBLEMS.cond : undefined} />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Ideas">
                {chips.map((i) => <Chip key={i.id} size="sm" selected={cleanCondition(rule.cond) === i.text} onClick={() => choose({ rk: 'when', cond: i.text })}>…{i.text}</Chip>)}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="ghost" size="sm" icon={Shuffle} onClick={() => { setShuffles((n) => n + 1); sfx.play('shuffle', { volume: 0.5 }); }}>Shuffle</Button>
                <Button variant="ghost" size="sm" onClick={onBrowse}>Browse all ideas</Button>
              </div>
            </div>
          )}
        </Option>
        {rule && rule.rk !== 'when' && (
          <TextField label="Name on the tag" optional placeholder="For your first day" hint={`${us.Name} sees this on the outside.`} maxLength={LIMITS.label}
            value={draft.label ?? ''} onChange={(label) => onChange({ label })} />
        )}
      </div>
    </Sheet>
  );
}
