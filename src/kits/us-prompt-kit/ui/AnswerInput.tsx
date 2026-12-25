import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { haptics, sfx, shake, useReducedMotion } from '@/core/fx';
import { Button, EmojiPicker, Sheet, Slider, TextArea, TextField } from '@/core/ui';
import { ECHO_LABEL, FINISH_MAX, MAX_EMOJI, MAX_PICKS, NOTE_MAX, TEXT_MAX, formOf, sliderWords } from '../answers';
import { renderText } from '../text';
import type { AnswerValue, Prompt } from '../types';
import { Options, Quiet } from './options';
import { usePeople } from './people';
import './prompts.css';

export interface AnswerInputProps {
  prompt: Prompt;
  value: AnswerValue | undefined;
  onChange(v: AnswerValue | undefined): void;
  mode?: 'answer' | 'guess';
  echo?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
}

/** Twenty-four moods, used when an emoji prompt brings no palette of its own. */
export const MOODS = ['😌', '😊', '🥰', '😂', '🤩', '😎', '🤗', '🥳', '😴', '🥱', '🤔', '😬', '😵‍💫', '😢', '😤', '🫠', '☀️', '🌤️', '🌧️', '⛈️', '🌊', '🔥', '🌱', '💤'];
const STILL = ['yes', 'mostly', 'changed'] as const;
const LIMIT = "Three's the limit";

type WithNote = Extract<AnswerValue, { form: 'pick-one' | 'pick-many' | 'this-or-that' | 'slider' | 'emoji' | 'echo' }>;

/** The note already written, kept while the person changes their pick. */
const noteIn = (v: AnswerValue | undefined): { note?: string } => (v && 'note' in v && v.note ? { note: v.note } : {});

export function AnswerInput({ prompt, value, onChange, mode = 'answer', echo, autoFocus, disabled }: AnswerInputProps): ReactElement {
  const { partnerName, myName } = usePeople();
  const guess = mode === 'guess';
  const Name = partnerName.charAt(0).toUpperCase() + partnerName.slice(1);
  const label = guess ? `What will ${partnerName} pick?` : 'Your answer';
  const say = (text: string): string => renderText(text, { me: myName, partner: partnerName });
  const options = (prompt.options ?? []).map(say);
  const form = echo ? 'echo' : formOf(prompt);
  const heading = guess && <p className="font-display text-lg text-ink">{form === 'slider' ? `Where will ${partnerName} land?` : label}</p>;
  const note = !guess && value && form !== 'text' && form !== 'finish'
    && <NoteField value={value as WithNote} onChange={onChange} disabled={disabled} />;
  const clear = value !== undefined && !disabled
    && <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange(undefined)}>Clear my pick</Button>;

  switch (form) {
    case 'echo': {
      const at = value?.form === 'echo' ? STILL.indexOf(value.still) : -1;
      return (
        <div className="flex flex-col gap-3">
          <Options label="Is it still true?" options={STILL.map((s) => ECHO_LABEL[s])} picked={at < 0 ? [] : [at]} disabled={disabled}
            onPick={(i) => onChange({ form: 'echo', still: STILL[i]!, ...noteIn(value) })} />
          {note}{clear}
        </div>
      );
    }
    case 'pick-one': case 'this-or-that': {
      const pick = value?.form === form ? value.pick : -1;
      return (
        <div className="flex flex-col gap-3">
          {heading}
          <Options label={label} options={options} picked={pick < 0 ? [] : [pick]} disabled={disabled} tiles={form === 'this-or-that'}
            onPick={(i) => onChange(form === 'pick-one'
              ? { form, pick: i, ...noteIn(value) }
              : { form, pick: i === 0 ? 0 : 1, ...noteIn(value) })} />
          {note}{clear}
        </div>
      );
    }
    case 'pick-many':
      return (
        <PickMany label={label} options={options} picks={value?.form === 'pick-many' ? value.picks : []} disabled={disabled}
          onPicks={(picks) => onChange({ form: 'pick-many', picks, ...noteIn(value) })}>
          {value?.form === 'pick-many' && value.picks.length > 0 && note}
        </PickMany>
      );
    case 'slider': {
      const ends = { left: say(prompt.slider?.left ?? 'one end'), right: say(prompt.slider?.right ?? 'the other') };
      return (
        <div className="flex flex-col gap-3">
          {heading}
          <SliderInput label={guess ? `Where will ${partnerName} land?` : 'Your answer'} ends={ends} disabled={disabled}
            at={value?.form === 'slider' ? value.at : undefined}
            onAt={(at) => onChange({ form: 'slider', at, ...noteIn(value) })} />
          {note}{clear}
        </div>
      );
    }
    case 'emoji':
      return (
        <EmojiInput palette={prompt.options?.length ? prompt.options : MOODS} emoji={value?.form === 'emoji' ? value.emoji : []} disabled={disabled}
          onEmoji={(emoji) => onChange({ form: 'emoji', emoji, ...noteIn(value) })}>
          {value?.form === 'emoji' && value.emoji.length > 0 && note}
        </EmojiInput>
      );
    case 'finish':
      return (
        <div className="flex flex-col gap-2">
          <p className="font-display text-2xl leading-snug text-ink" aria-hidden="true">{say(prompt.text)}</p>
          <TextField label={guess ? `How will ${partnerName} finish it?` : 'Finish the sentence'} hideLabel={!guess} value={value?.form === 'finish' ? value.text : ''}
            maxLength={FINISH_MAX} placeholder="…" autoFocus={autoFocus} disabled={disabled}
            onChange={(text) => onChange({ form: 'finish', text })} />
        </div>
      );
    default:
      return (
        <TextArea label={guess ? `What will ${partnerName} say?` : 'Your answer'} hideLabel={!guess} aria-describedby={undefined}
          value={value?.form === 'text' ? value.text : ''} maxLength={TEXT_MAX} minRows={3} placeholder={guess ? `${Name} might say…` : 'A few words is plenty'}
          autoFocus={autoFocus} disabled={disabled} onChange={(text) => onChange({ form: 'text', text })} />
      );
  }
}

function NoteField({ value, onChange, disabled }: { value: WithNote; onChange(v: AnswerValue): void; disabled?: boolean }): ReactElement {
  return (
    <TextField label="Add a few words" optional value={value.note ?? ''} maxLength={NOTE_MAX} disabled={disabled}
      onChange={(note) => {
        const { note: _old, ...rest } = value;
        onChange((note ? { ...rest, note } : rest) as AnswerValue);
      }} />
  );
}

/** A gentle "no more": the group shakes a little and says why. */
function useLimit(): { ref: React.RefObject<HTMLDivElement | null>; hit: boolean; refuse(): void; reset(): void } {
  const ref = useRef<HTMLDivElement>(null);
  const [hit, setHit] = useState(false);
  return {
    ref, hit, reset: () => setHit(false),
    refuse: () => {
      setHit(true);
      haptics.light();
      if (ref.current) shake(ref.current);
    },
  };
}

function PickMany({ label, options, picks, disabled, onPicks, children }: {
  label: string; options: string[]; picks: number[]; disabled?: boolean; onPicks(p: number[]): void; children: React.ReactNode;
}): ReactElement {
  const limit = useLimit();
  return (
    <div className="flex flex-col gap-3">
      <div ref={limit.ref}>
        <Options multiple label={`${label}: up to ${MAX_PICKS}`} options={options} picked={picks} disabled={disabled}
          onPick={(i) => {
            if (picks.includes(i)) {
              limit.reset();
              onPicks(picks.filter((p) => p !== i));
            } else if (picks.length >= MAX_PICKS) limit.refuse();
            else onPicks([...picks, i].sort((a, b) => a - b));
          }} />
      </div>
      <Quiet>{limit.hit && picks.length >= MAX_PICKS ? LIMIT : `${picks.length} of up to ${MAX_PICKS}`}</Quiet>
      {children}
    </div>
  );
}

function SliderInput({ label, ends, at, disabled, onAt }: {
  label: string; ends: { left: string; right: string }; at: number | undefined; disabled?: boolean; onAt(at: number): void;
}): ReactElement {
  const words = at === undefined ? 'Slide to where you are' : sliderWords(at, ends);
  const onKeyDown = (event: KeyboardEvent): void => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[event.key];
    if (disabled || (step === undefined && !(at === undefined && (event.key === 'Enter' || event.key === ' ')))) return;
    event.preventDefault();
    event.stopPropagation();
    onAt(Math.max(0, Math.min(100, (at ?? 50) + (step ?? 0))));
  };
  return (
    <div className="pk-slider" data-touched={at !== undefined} onKeyDownCapture={onKeyDown}
      onPointerUp={() => (at === undefined && !disabled ? onAt(50) : undefined)}>
      <Slider label={label} hideLabel value={at ?? 50} min={0} max={100} showValue={false} disabled={disabled} ends={[ends.left, ends.right]}
        formatValue={() => (at === undefined ? 'not set yet' : words)} onChange={onAt} />
      <p className="mt-1 text-center font-display text-lg text-ink">{words.charAt(0).toUpperCase() + words.slice(1)}</p>
    </div>
  );
}

function EmojiInput({ palette, emoji, disabled, onEmoji, children }: {
  palette: readonly string[]; emoji: string[]; disabled?: boolean; onEmoji(e: string[]): void; children: React.ReactNode;
}): ReactElement {
  const limit = useLimit();
  const still = useReducedMotion();
  const [more, setMore] = useState(false);
  const fresh = useRef(emoji.length);
  useEffect(() => {
    fresh.current = emoji.length;
  });
  const toggle = (e: string): void => {
    if (emoji.includes(e)) {
      limit.reset();
      onEmoji(emoji.filter((x) => x !== e));
    } else if (emoji.length >= MAX_EMOJI) limit.refuse();
    else {
      sfx.play('pop');
      haptics.tap();
      onEmoji([...emoji, e]);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <div ref={limit.ref} className="flex justify-center gap-3" role="group" aria-label="Your emoji">
        {Array.from({ length: MAX_EMOJI }, (_, i) => emoji[i]).map((e, i) => (e ? (
          <button key={`${i}-${e}`} type="button" className="pk-slot" data-filled="true" data-pop={!still && i >= fresh.current ? 'true' : undefined}
            aria-label={`Remove ${e}`} disabled={disabled} onClick={() => toggle(e)}>{e}</button>
        ) : <span key={i} className="pk-slot" aria-hidden="true" />))}
      </div>
      <Quiet>{limit.hit && emoji.length >= MAX_EMOJI ? LIMIT : emoji.length === 0 ? 'Pick one to three' : `${emoji.length} of up to ${MAX_EMOJI}`}</Quiet>
      <div className="pk-palette" role="group" aria-label="Emoji to choose from">
        {palette.map((e) => (
          <button key={e} type="button" className="pk-emoji" aria-pressed={emoji.includes(e)} disabled={disabled} onClick={() => toggle(e)}>{e}</button>
        ))}
        <button type="button" className="pk-emoji" aria-label="More emoji" disabled={disabled} onClick={() => setMore(true)}><Plus size={20} aria-hidden="true" /></button>
      </div>
      {children}
      <Sheet open={more} onClose={() => setMore(false)} title="More emoji" size="half">
        <EmojiPicker label="Emoji" value={null} onChange={(e) => {
          if (!emoji.includes(e)) toggle(e);
          setMore(false);
        }} />
      </Sheet>
    </div>
  );
}
