// The creator itself. Loaded lazily through OtterCreator.tsx: only onboarding and the Looking Pool need it.
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Dices, RefreshCw, Shell } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { Button, Chip, Switch, TextField, cx } from '@/core/ui';
import { TRAIT_ICONS } from './badges';
import { bibPath } from './bib';
import { CHEEK_LABELS, COAT_TEXT, CREATOR_TEXT as T, EYE_LABELS, MUZZLE_LABELS, NAMES, TRAIT_TEXT, WHISKER_LABELS } from './content';
import { describeOtter } from './describe';
import { FloatBackdrop } from './FloatBackdrop';
import { Otter } from './Otter';
import { COATS, COAT_ORDER, MUZZLES, darken } from './palette';
import { useOtterToDraw } from './profile';
import { LOOK_OPTIONS, validateDraft } from './profile.logic';
import { PRONOUN_PRESETS, cleanName, isPronounWord, presetOf, pronounFill, validPronouns } from './pronouns';
import { stageIndex } from './stages';
import { TRAIT_IDS } from './traits';
import type { CoatId, OtterCreatorProps, OtterDraft, Pronouns, TraitId } from './types';

const GROOM_MS = 900;
const pick = <X,>(list: readonly X[]): X => list[Math.floor(Math.random() * list.length)]!;

/** The next suggestion: names cycle in order from wherever the current one is. */
export function nextName(current: string, start = Math.floor(Math.random() * NAMES.length)): string {
  const at = NAMES.indexOf(current.trim());
  return NAMES[(at === -1 ? start : at + 1) % NAMES.length]!;
}

/** A labelled radio group over native inputs, so arrow keys and screen readers behave as people expect. */
function Radios<V extends string>({ label, hint, hideLabel, options, value, onChange, className, option }: {
  label: string; hint?: string; hideLabel?: boolean; options: readonly { value: V; label: string }[]; value: V | undefined; onChange: (v: V) => void;
  className?: string; option: (o: { value: V; label: string }) => ReactNode;
}): ReactNode {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 p-0 text-sm font-bold text-ink'}>{label}</legend>
      {hint && <p className="mb-2 text-sm text-ink-2">{hint}</p>}
      <div className={className}>
        {options.map((o) => (
          <label key={o.value} className="ok-radio">
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {option(o)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const PILL = 'ok-pill inline-flex min-h-11 items-center gap-1.5 rounded-pill border-2 px-3.5 text-sm font-bold';
function Pills<V extends string>(props: { label: string; hideLabel?: boolean; hint?: string; options: readonly { value: V; label: string }[]; value: V | undefined; onChange: (v: V) => void }): ReactNode {
  return <Radios {...props} className="flex flex-wrap gap-2" option={(o) => <span className={PILL}>{o.label}</span>} />;
}

const optionsOf = <K extends string>(labels: Record<K, string>, order: readonly K[]): { value: K; label: string }[] => order.map((value) => ({ value, label: labels[value] }));
const MUZZLE_OPTS = optionsOf(MUZZLE_LABELS, LOOK_OPTIONS.muzzle);
const EYE_OPTS = optionsOf(EYE_LABELS, LOOK_OPTIONS.eyes);
const WHISKER_OPTS = optionsOf(WHISKER_LABELS, LOOK_OPTIONS.whiskers);
const CHEEK_OPTS = optionsOf(CHEEK_LABELS, LOOK_OPTIONS.cheeks);
const COAT_OPTS = COAT_ORDER.map((value) => ({ value, label: COAT_TEXT[value].name }));
type PronounChoice = 'she' | 'he' | 'they' | 'name' | 'custom';
const PRONOUN_OPTS: { value: PronounChoice; label: string }[] = [...PRONOUN_PRESETS.map((p) => ({ value: p.id, label: p.label })), { value: 'custom', label: T.custom }];
type LeanChoice = TraitId | 'none';
const LEAN_OPTS: { value: LeanChoice; label: string }[] = [...TRAIT_IDS.map((id) => ({ value: id, label: TRAIT_TEXT[id].name })), { value: 'none', label: T.noLeaning }];

function Swatch({ coat }: { coat: CoatId }): ReactNode {
  const c = COATS[coat];
  return (
    <svg width={48} height={48} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx={24} cy={24} r={21} fill={c.base} stroke={darken(c.shade, 0.42)} strokeWidth={2} />
      <path d="M10 33 Q24 21 38 33 Q32 44 24 44 Q16 44 10 33Z" fill={c.belly} />
      <path d="M14 17 q3 -4 6 -1 M22 12.6 q3 -4 6 -1 M28 19 q3 -4 6 -1" fill="none" stroke={coat === 'silvertip' ? '#E8E6E1' : c.shade} strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

function PronounFields({ value, onChange, compact }: { value: Pronouns; onChange: (p: Pronouns) => void; compact: boolean }): ReactNode {
  // Editing drops the derived forms (theirs, themself): they are worked out again from the new words.
  const set = (patch: Partial<Pronouns>): void => {
    const { subject, object, possessive, plural } = { ...value, ...patch };
    onChange({ subject, object, possessive, plural: Boolean(plural) });
  };
  const bad = (word: string): string | undefined => (word !== '' && !isPronounWord(word) ? T.badPronouns : undefined);
  return (
    <div className="grid gap-3">
      <div className={cx('grid gap-3', !compact && 'sm:grid-cols-3')}>
        <TextField label={T.customSubject} value={value.subject} maxLength={12} autoCapitalize="none" autoComplete="off" onChange={(subject) => set({ subject })} error={bad(value.subject)} />
        <TextField label={T.customObject} value={value.object} maxLength={12} autoCapitalize="none" autoComplete="off" onChange={(object) => set({ object })} error={bad(value.object)} />
        <TextField label={T.customPossessive} value={value.possessive} maxLength={12} autoCapitalize="none" autoComplete="off" onChange={(possessive) => set({ possessive })} error={bad(value.possessive)} />
      </div>
      <Switch label={T.verbSwitch} value={Boolean(value.plural)} onChange={(plural) => set({ plural })} />
    </div>
  );
}

export default function CreatorPanel({ value, onChange, compact = false, mode = 'create', memberId: asked }: OtterCreatorProps): ReactNode {
  const { me, partner } = useSession();
  const memberId = asked ?? me?.id;
  const { profile } = useOtterToDraw(memberId);
  const { profile: theirs } = useOtterToDraw(partner?.id);
  const reduced = useReducedMotion();
  const [grooming, setGrooming] = useState(false);
  const [touched, setTouched] = useState(false);
  const [custom, setCustom] = useState(false);
  const groomTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(groomTimer.current), []);

  const setLook = (patch: Partial<OtterDraft['look']>): void => onChange({ ...value, look: { ...value.look, ...patch } });
  const setCoat = (coat: CoatId): void => {
    setLook({ coat });
    if (reduced) return;
    setGrooming(true);
    clearTimeout(groomTimer.current);
    groomTimer.current = setTimeout(() => setGrooming(false), GROOM_MS);
  };
  const surprise = (): void => {
    let next = value.look;
    // Never the same otter twice in a row, and never the name.
    while (JSON.stringify(next) === JSON.stringify(value.look)) {
      next = { coat: pick(COAT_ORDER), muzzle: pick(LOOK_OPTIONS.muzzle), eyes: pick(LOOK_OPTIONS.eyes), whiskers: pick(LOOK_OPTIONS.whiskers), cheeks: pick(LOOK_OPTIONS.cheeks) };
    }
    onChange({ ...value, look: next });
  };

  const check = validateDraft(value);
  const nameError = !check.ok && check.field === 'name' && (touched || value.name.trim() !== '') ? check.message : undefined;
  const preset = presetOf(value.pronouns);
  const choice: PronounChoice = custom ? 'custom' : preset;
  const shownName = cleanName(value.name) ?? 'Your otter';
  const named = { name: shownName, pronouns: validPronouns(value.pronouns) ? value.pronouns : PRONOUN_PRESETS[2]!.pronouns };
  const stage = mode === 'edit' ? (profile?.stage ?? 'fluff') : 'fluff';
  const pose = grooming ? 'groom' : 'float';
  const bibSeed = memberId ?? 'otter';
  const twin = theirs && !theirs.provisional && theirs.look.coat === value.look.coat ? theirs.name : null;

  const preview = (
    <Otter look={{ ...value.look, bibSeed, worn: mode === 'edit' ? (profile?.look.worn ?? {}) : {}, ...(profile?.look.keepstone ? { keepstone: profile.look.keepstone } : {}) }}
      stage={stage} keepBabyCoat={value.keepBabyCoat ?? false} pose={pose} size={compact ? 120 : 200}
      label={`${describeOtter(named, 'float')}. ${COAT_TEXT[value.look.coat].name} coat, ${MUZZLE_LABELS[value.look.muzzle].toLowerCase()} muzzle, ${EYE_LABELS[value.look.eyes].toLowerCase()} eyes, ${WHISKER_LABELS[value.look.whiskers].toLowerCase()} whiskers, ${CHEEK_LABELS[value.look.cheeks].toLowerCase()} cheeks`} />
  );
  const extras = (
    <div className={cx('flex flex-wrap items-center gap-2', compact ? 'flex-col' : 'justify-center')}>
      <Button size="sm" variant="secondary" icon={Dices} onClick={surprise}>{T.surprise}</Button>
      {twin && <Chip size="sm" tone="together" icon={Shell}>{T.twinning.replace('{name}', twin)}</Chip>}
    </div>
  );

  const sections = (
    <div className="grid min-w-0 gap-6">
      <section className="grid gap-4">
        <div className="grid gap-2">
          <TextField label={T.nameLabel} hint={T.nameHint} value={value.name} autoComplete="off" enterKeyHint="done" error={nameError}
            onChange={(name) => { setTouched(true); onChange({ ...value, name }); }} />
          <div><Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => onChange({ ...value, name: nextName(value.name) })}>{T.suggest}</Button></div>
        </div>
        <Pills label={T.pronounsLabel} options={PRONOUN_OPTS} value={choice} onChange={(id) => {
          const found = PRONOUN_PRESETS.find((p) => p.id === id);
          setCustom(!found);
          if (found) onChange({ ...value, pronouns: { ...found.pronouns } });
          else if (value.pronouns.nameOnly) onChange({ ...value, pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: true } });
        }} />
        {choice === 'custom' && <PronounFields value={value.pronouns} compact={compact} onChange={(pronouns) => { setCustom(true); onChange({ ...value, pronouns }); }} />}
        <p className="text-sm text-ink-2" aria-live="polite">{pronounFill(T.example, named)}</p>
      </section>

      <section className="grid gap-2">
        <Radios label={T.coat} options={COAT_OPTS} value={value.look.coat} onChange={setCoat}
          className={compact ? 'grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2' : 'grid grid-cols-4 gap-2'}
          option={(o) => <span className="ok-pill grid justify-items-center gap-1 rounded-card border-2 px-1 py-2 text-xs font-bold"><Swatch coat={o.value} />{o.label}</span>} />
        <p className="text-sm text-ink-2">{COAT_TEXT[value.look.coat].blurb}</p>
      </section>

      <section className="grid gap-4">
        <Pills label={T.muzzle} options={MUZZLE_OPTS} value={value.look.muzzle} onChange={(muzzle) => setLook({ muzzle })} />
        <Pills label={T.eyes} options={EYE_OPTS} value={value.look.eyes} onChange={(eyes) => setLook({ eyes })} />
        <Pills label={T.whiskers} options={WHISKER_OPTS} value={value.look.whiskers} onChange={(whiskers) => setLook({ whiskers })} />
        <Pills label={T.cheeks} options={CHEEK_OPTS} value={value.look.cheeks} onChange={(cheeks) => setLook({ cheeks })} />
        {mode === 'edit' && stageIndex(stage) >= 1 && (
          <Switch label={T.keepBaby} description={T.keepBabyHint} value={value.keepBabyCoat ?? false} onChange={(keepBabyCoat) => onChange({ ...value, keepBabyCoat })} />
        )}
      </section>

      {mode === 'create' && (
        <Radios label={T.leaning} hint={T.leaningHint} options={LEAN_OPTS} value={value.leaning ?? 'none'} className="grid gap-2"
          onChange={(id) => {
            const { leaning: _dropped, ...rest } = value;
            onChange(id === 'none' ? rest : { ...rest, leaning: id });
          }}
          option={(o) => {
            const Icon = o.value === 'none' ? null : TRAIT_ICONS[o.value];
            return (
              <span className="ok-pill flex min-h-11 items-center gap-3 rounded-card border-2 px-3.5 py-2.5">
                {Icon && <Icon size={22} strokeWidth={2.4} className="flex-none" aria-hidden="true" />}
                <span className="grid"><strong>{o.value === 'none' ? o.label : TRAIT_TEXT[o.value].card}</strong>
                  <span className="text-sm">{o.value === 'none' ? T.noLeaningHint : `${o.label}. ${TRAIT_TEXT[o.value].blurb}`}</span></span>
              </span>
            );
          }} />
      )}

      <figure className={cx('m-0 grid items-center gap-3 rounded-card bg-surface-2 p-4', !compact && 'grid-cols-[auto_1fr]')}>
        <svg width={132} height={96} viewBox="-5 -5 50 36" role="img" aria-label={`${shownName}'s bib`} className="rounded-control">
          <rect x={-5} y={-5} width={50} height={36} fill={COATS[value.look.coat].base} />
          <path data-bib="" d={bibPath(bibSeed)} fill={MUZZLES[value.look.muzzle]} />
        </svg>
        <figcaption className="text-sm text-ink-2">{T.bibLine}</figcaption>
      </figure>
    </div>
  );

  if (compact) {
    return (
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-3">
        <div className="sticky top-0 grid justify-items-center gap-2">{preview}{extras}</div>
        {sections}
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <div className="grid gap-3"><FloatBackdrop timeOfDay="day" kelp={0.35} aspect={1.6}>{preview}</FloatBackdrop>{extras}</div>
      {sections}
    </div>
  );
}
