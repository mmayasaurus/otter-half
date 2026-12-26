// Setting the table (spec 4.4). Everything is chosen already; the thumb only has to press the button.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Handshake } from 'lucide-react';
import { useSession } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Badge, Button, PartnerGate, SegmentedControl, TextField, cx } from '@/core/ui';
import { headToHead, ruleChips, useOurRules, useResults, useTableMatches } from '@/kits/table-core-kit';
import type { NewMatchOptions, TableMode } from '@/kits/table-core-kit';
import { OurRulesSheet } from './OurRulesSheet';
import { modesOf } from './catalog';
import { HONOUR_LINE, LOBBY, STAKE_HELP, STAKE_HELP_CURRENCY, STAKE_IDEAS, TIDE_LEVELS, hash, stakeMentionsCurrency } from './copy';
import { LAST, NO_CHOICES, TABLE_FULL, defaultDraft, offeredModes, rulesOf, seatOfMember, toOptions } from './newMatch';
import type { Draft, FirstChoice } from './newMatch';
import { STAKE_MAX } from './route';
import { HeadStartOffer } from './small/HeadStartOffer';
import { SheetOrInline } from './small/SheetOrInline';
import { SeriesChip } from './small/chips';
import type { AnyTableDef, TableLink } from './types';
import './shell.css';

export interface NewMatchSheetProps {
  def: AnyTableDef;
  onCreate(o: NewMatchOptions<unknown>): void;
  open?: boolean;
  onClose?(): void;
  initial?: Partial<TableLink>;
  busy?: boolean;
  /** Why the last attempt did not work; shown above the button. */
  error?: string;
  /** The bot would not start this time: no practice and no team games. */
  tideOut?: boolean;
}

export function NewMatchSheet(p: NewMatchSheetProps): ReactElement {
  // a fresh draft every time the sheet opens, and none while it is closed
  const [visit, setVisit] = useState(0);
  const was = useRef(p.open);
  useEffect(() => {
    if (p.open && !was.current) setVisit((n) => n + 1);
    was.current = p.open;
  }, [p.open]);
  return <Setup key={visit} {...p} />;
}

const PRESET_TAG = { classic: 'Classic', quick: 'Quick', twist: 'Twist' } as const;
const NO_MODES: { mode: TableMode; locked?: 'unpaired' }[] = [];

function Setup({ def, onCreate, open, onClose, initial, busy, error, tideOut }: NewMatchSheetProps): ReactElement {
  const { me, partner } = useSession();
  const ours = useOurRules(def.game.id, def.ruleSpecs);
  const [last] = useMySetting(LAST, NO_CHOICES);
  const { matches } = useTableMatches({ game: def.game.id, status: 'active' });
  const results = useResults({ game: def.game.id });
  const id = def.game.id;
  const paired = partner !== null && partner !== undefined;
  const full = matches.filter((m) => !m.shelvedBy).length >= TABLE_FULL;
  const hasBot = def.bot !== undefined && !tideOut;
  const offered = useMemo(() => (me ? offeredModes(modesOf(id), hasBot, paired) : NO_MODES), [id, hasBot, paired, me]);
  const usable = useMemo(() => offered.filter((m) => !m.locked && !(full && (m.mode === 'partner' || m.mode === 'team'))), [offered, full]);

  const [touched, setTouched] = useState<Partial<Draft>>({});
  // until something is touched the draft follows what loads: Our Rules, the last choices, the partner
  const base = useMemo(
    () => defaultDraft({ def, modes: usable.length ? usable : offered, ours, link: initial, last: last[id] }),
    [def, usable, offered, ours, initial, last, id],
  );
  const draft: Draft = { ...base, ...touched };
  const set = (patch: Partial<Draft>): void => setTouched((t) => ({ ...t, ...patch }));
  const [tweak, setTweak] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [stakeOpen, setStakeOpen] = useState(Boolean(initial?.stake));
  const [facts, setFacts] = useState(false);
  // the same first idea all day on both phones, another one tomorrow and at the next game
  const [step, setStep] = useState(() => hash(`${id}${day.today()}`));
  const idea = STAKE_IDEAS[step % STAKE_IDEAS.length]!;

  const { mode } = draft;
  const other = partner?.name ?? 'your partner';
  const rules = rulesOf(draft.rules, def.ruleSpecs, def.presets, ours);
  const chips = ruleChips(def.ruleSpecs, rules);
  const levels = def.bot?.levels ?? [];
  const bot = (mode === 'team' || mode === 'solo') && levels.length > 0;
  const card = bot ? def.bot?.card?.(draft.level) : undefined;
  const lopsided = me && partner ? headToHead(results, [me.id, partner.id]).lopsided : undefined;
  const locked = offered.some((m) => m.locked);
  const ready = usable.some((m) => m.mode === mode);

  const starts: Record<Exclude<FirstChoice, 'auto'>, string> =
    mode === 'team' ? { me: 'You two', other: 'The Tide', random: 'Flip for it' }
    : mode === 'solo' ? { me: 'You', other: 'The Tide', random: 'Flip for it' }
    : { me: 'Me', other, random: 'Flip for it' };
  const auto = mode === 'solo' ? 'You take turns starting' : results.some((r) => r.mode === mode) ? "Whoever didn't take the last one starts" : 'Flip for it';
  const startText = draft.first === 'auto' ? auto : draft.first === 'random' ? starts.random : `${starts[draft.first]} ${starts[draft.first].startsWith('You') || draft.first === 'me' ? 'start' : 'starts'}`;

  const footer = (
    <div className="flex flex-col gap-2">
      {error && <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-sm">{error}</p>}
      <Button block size="lg" loading={busy} disabled={!ready} onClick={() => me && onCreate(toOptions({ draft, def, ours, mySeat: seatOfMember(me, partner ?? null), link: initial }))}>
        {mode === 'solo' ? 'Start practice' : 'Set the table'}
      </Button>
    </div>
  );

  return (
    <SheetOrInline open={open} onClose={onClose} title="New game" footer={footer} dismissible={!busy}>
      <Part title="Who's playing">
        <div role="radiogroup" aria-label="Who's playing" className="flex flex-col gap-2">
          {offered.filter((m) => !m.locked).map((m) => (
            <Pick
              key={m.mode} on={mode === m.mode} disabled={!usable.includes(m)} onPick={() => set({ mode: m.mode, first: 'auto' })}
              title={{ partner: `With ${other}`, team: 'Us vs the Tide', solo: 'Practice', tabletop: 'One phone' }[m.mode]}
              body={{ partner: 'One move now, the reply whenever.', team: 'You two share a side and take turns', solo: 'Just you and the Tide. Works offline.', tabletop: 'Pass it across the sofa' }[m.mode]}
            />
          ))}
        </div>
        {full && paired && <p className="text-sm text-ink-2">{LOBBY.full}</p>}
        {locked && <PartnerGate compact title="Playing together takes two" body="Invite your partner and the rest of the table opens up." />}
      </Part>

      <Part title="Rules" action={<Button variant="ghost" size="sm" onClick={() => setTweak(true)}>Tweak…</Button>}>
        <div role="radiogroup" aria-label="Rules" className="flex flex-col gap-2">
          {ours.saved && (
            <Pick on={draft.rules.kind === 'ours'} onPick={() => set({ rules: { kind: 'ours' } })} title={ours.name ? `Our Rules: ${ours.name}` : 'Our Rules'} body="The way you two play it." tag="Ours" />
          )}
          {def.presets.map((x) => (
            <Pick
              key={x.id} on={draft.rules.kind === 'preset' && draft.rules.id === x.id} onPick={() => set({ rules: { kind: 'preset', id: x.id } })}
              title={x.title} body={x.blurb} tag={x.title === PRESET_TAG[x.kind] ? undefined : PRESET_TAG[x.kind]}
            />
          ))}
          {draft.rules.kind === 'custom' && <Pick on onPick={() => undefined} title={draft.rules.name ?? 'Custom for this game'} body="Your own mix, just this once." />}
        </div>
        {chips.length > 0 && <div className="flex flex-wrap gap-1.5" aria-label="What is different">{chips.map((c) => <Badge key={c} variant="outline">{c}</Badge>)}</div>}
      </Part>

      {bot && (
        <Part title="The Tide's level">
          {levels.length > 1 && (
            <SegmentedControl label="The Tide's level" value={draft.level} onChange={(level) => set({ level })} options={levels.map((l) => ({ value: l, label: TIDE_LEVELS[l].name }))} />
          )}
          <p className="text-sm text-ink-2">{card?.blurb ?? TIDE_LEVELS[draft.level].blurb}</p>
          {card && card.facts.length > 0 && (
            <>
              <Button variant="ghost" size="sm" className="self-start" aria-expanded={facts} onClick={() => setFacts((f) => !f)}>What does that mean?</Button>
              {facts && <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">{card.facts.map((f) => <li key={f}>{f}</li>)}</ul>}
            </>
          )}
        </Part>
      )}

      {!def.layout?.hideWhoStarts && (
        <Part title="Who starts" action={!startOpen && <Button variant="ghost" size="sm" onClick={() => setStartOpen(true)}>Change</Button>}>
          <p className="text-ink-2">{startText}</p>
          {startOpen && (
            <SegmentedControl
              label="Who starts" value={draft.first === 'auto' ? null : draft.first} onChange={(first) => set({ first })}
              options={[{ value: 'me', label: starts.me }, { value: 'other', label: starts.other }, { value: 'random', label: starts.random }]}
            />
          )}
        </Part>
      )}

      {(mode === 'partner' || mode === 'tabletop') && (stakeOpen ? (
        <div className="flex flex-col gap-1">
          <TextField
            label="Friendly stake" optional maxLength={STAKE_MAX} showCount value={draft.stake} onChange={(stake) => set({ stake })}
            hint={stakeMentionsCurrency(draft.stake) ? STAKE_HELP_CURRENCY : STAKE_HELP}
          />
          <div className="flex flex-wrap items-center gap-x-5">
            <button
              type="button" key={idea} onClick={() => set({ stake: idea })} aria-label={`Use this idea: ${idea}`} aria-pressed={draft.stake === idea}
              className="group flex min-h-11 max-w-full items-center"
            >
              <span className="ts-fade flex items-center gap-1.5 rounded-control bg-accent-soft px-3 py-1.5 text-left text-sm leading-snug font-semibold text-ink transition-transform group-active:scale-[0.97]">
                {draft.stake === idea ? <Check size={15} strokeWidth={3} className="shrink-0 text-accent" aria-hidden="true" /> : <Handshake size={15} className="shrink-0 text-accent" aria-hidden="true" />}
                {idea}
              </span>
            </button>
            <Button variant="ghost" size="sm" className="-ml-3 px-3" onClick={() => setStep((n) => n + 1)}>Another idea</Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="-ml-3 self-start px-3" onClick={() => setStakeOpen(true)}>Add a friendly stake</Button>
      ))}

      {initial?.seriesId && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <SeriesChip seriesId={initial.seriesId} />
          <span>This game counts toward it.</span>
        </div>
      )}
      {mode === 'partner' && lopsided && def.headStarts && (
        <HeadStartOffer def={def} value={draft.headStart} onAccept={(headStart) => set({ headStart })} onClear={() => set({ headStart: null })} />
      )}
      {def.game.viewFor && mode === 'partner' && <p className="text-xs text-ink-2">{HONOUR_LINE}</p>}

      {tweak && (
        <OurRulesSheet
          open onClose={() => setTweak(false)} mode="pick" specs={def.ruleSpecs} presets={def.presets} value={rules} name={ours.name}
          onChange={(r, name) => {
            const saving = name !== undefined;
            if (saving) ours.save(r, name || undefined);
            set({ rules: saving ? { kind: 'ours' } : { kind: 'custom', rules: r } });
          }}
        />
      )}
    </SheetOrInline>
  );
}

function Part({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h3 className="font-display text-lg">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Pick({ on, title, body, tag, disabled, onPick }: { on: boolean; title: string; body?: string; tag?: string; disabled?: boolean; onPick(): void }): ReactElement {
  return (
    <button
      type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onPick}
      className={cx('flex min-h-14 w-full items-center gap-3 rounded-control border px-3 py-2 text-left disabled:opacity-50', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
    >
      <span className={cx('flex size-6 shrink-0 items-center justify-center rounded-pill border-2', on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong')} aria-hidden="true">
        {on && <Check size={14} strokeWidth={3.5} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold break-words">{title}</span>
        {body && <span className="block text-sm leading-snug text-ink-2">{body}</span>}
      </span>
      {tag && <Badge>{tag}</Badge>}
    </button>
  );
}
