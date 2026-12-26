import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { motion } from 'motion/react';
import type { Member } from '@/core/sdk';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Avatar, cx } from '@/core/ui';
import { ECHO_LABEL, noteOf, sliderWords, summarize } from '../answers';
import { isHeavy } from '../consent';
import { renderText } from '../text';
import type { AnswerValue, MemberId, Prompt } from '../types';
import { Mark } from './options';
import { usePeople } from './people';
import './prompts.css';

const tint = (m: Member | null): CSSProperties => (m?.color ? ({ '--pk-color': m.color } as CSSProperties) : {});

/** The prompt with its words written for whoever is looking, or for the author of an answer ("what I love about you"). */
function useWorded(prompt: Prompt, by?: MemberId): Prompt {
  const { me, myName, partnerName } = usePeople();
  const theirs = by !== undefined && by !== me?.id;
  const say = (text: string): string => renderText(text, theirs ? { me: partnerName, partner: myName } : { me: myName, partner: partnerName });
  return {
    ...prompt, text: say(prompt.text), ...(prompt.options ? { options: prompt.options.map(say) } : {}),
    ...(prompt.slider ? { slider: { left: say(prompt.slider.left), right: say(prompt.slider.right) } } : {}),
  };
}

export function AnswerView({ prompt, value, by, compact }: { prompt: Prompt; value: AnswerValue; by: MemberId; compact?: boolean }): ReactElement {
  const { me, memberOf, nameOf } = usePeople();
  const p = useWorded(prompt, by);
  const who = memberOf(by);
  const name = by === me?.id ? 'You' : nameOf(by);
  const note = noteOf(value);
  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-2.5" style={tint(who)}>
        <Avatar member={who} size={28} />
        <p className="pk-line min-w-0 flex-1 truncate text-base text-ink">{summarize(p, value)}</p>
      </div>
    );
  }
  return (
    <figure className="pk-answer" style={tint(who)}>
      <figcaption className="flex items-center gap-2.5">
        <Avatar member={who} size={36} decorative />
        <span className="min-w-0 truncate text-sm font-bold text-ink-2">{name}</span>
      </figcaption>
      <Body p={p} value={value} who={who} />
      {note && <p className="text-base text-ink-2 [overflow-wrap:anywhere]">{note}</p>}
    </figure>
  );
}

function Body({ p, value, who }: { p: Prompt; value: AnswerValue; who: Member | null }): ReactElement {
  switch (value.form) {
    case 'text':
      return <blockquote className="pk-quote whitespace-pre-wrap">{String(value.text ?? '')}</blockquote>;
    case 'finish':
      return <blockquote className="pk-quote"><span className="text-ink-2">{p.text.replace(/\s*(…|\.\.\.)\s*$/, '')} </span>{String(value.text ?? '').trim()}</blockquote>;
    case 'pick-one': case 'pick-many': case 'this-or-that': {
      const picks = value.form === 'pick-many' ? (Array.isArray(value.picks) ? value.picks : []) : [value.pick];
      if (!p.options?.length) return <p className="text-base text-ink">{summarize(p, value)}</p>;
      return (
        <ul className="flex flex-col gap-1.5">
          {p.options.map((option, i) => (
            <li key={i} className="pk-result" data-on={picks.includes(i)}>
              <Mark on={picks.includes(i)} square={value.form === 'pick-many'} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option}</span>
              {picks.includes(i) && <span className="oh-sr">(picked)</span>}
            </li>
          ))}
        </ul>
      );
    }
    case 'slider':
      return (
        <div className="flex flex-col gap-1">
          <Track p={p} marks={[{ member: who, at: value.at }]} />
          <p className="font-display text-lg text-ink first-letter:uppercase">{sliderWords(value.at, p.slider)}</p>
        </div>
      );
    case 'emoji':
      return <p className="text-5xl leading-tight">{(Array.isArray(value.emoji) ? value.emoji : []).join(' ')}</p>;
    case 'echo':
      return <p className="pk-still">{ECHO_LABEL[value.still] ?? summarize(p, value)}</p>;
    default:
      return <p className="text-base text-ink">{summarize(p, value)}</p>;
  }
}

interface Spot { member: Member | null; at: number; still?: boolean }

function Track({ p, marks }: { p: Prompt; marks: Spot[] }): ReactElement {
  const close = marks.length === 2 && Math.abs(marks[0]!.at - marks[1]!.at) < 14;
  return (
    <div className="pk-track">
      <div className="pk-track__line">
        {marks.map((m, i) => (
          <motion.span
            key={i} className="pk-track__spot" style={tint(m.member)} data-lift={close ? (i === 0 ? 'up' : 'down') : undefined}
            initial={m.still === false ? { left: '50%', opacity: 0 } : false} animate={{ left: `${Math.max(0, Math.min(100, Number(m.at) || 0))}%`, opacity: 1 }}
            transition={{ duration: 0.45, delay: i * 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <Avatar member={m.member} size={32} />
          </motion.span>
        ))}
      </div>
      <div className="flex justify-between gap-4 text-sm font-semibold text-ink-2"><span>{p.slider?.left}</span><span className="text-right">{p.slider?.right}</span></div>
    </div>
  );
}

const picksOf = (v: AnswerValue): number[] | null =>
  (v.form === 'pick-one' || v.form === 'this-or-that' ? [v.pick] : v.form === 'pick-many' && Array.isArray(v.picks) ? v.picks : null);

/** Same picks, or two slider marks within ten points of each other. */
export function sameWavelength(a: AnswerValue, b: AnswerValue): boolean {
  if (a.form === 'slider' && b.form === 'slider') return Math.abs(a.at - b.at) <= 10;
  const [x, y] = [picksOf(a), picksOf(b)];
  return a.form === b.form && x !== null && y !== null && x.length === y.length && x.every((i) => y.includes(i));
}

export function AnswerPairView({ prompt, mine, theirs, quiet }: {
  prompt: Prompt; mine?: AnswerValue; theirs?: AnswerValue;
  /** No entrance and no sound: for history screens. */
  quiet?: boolean;
}): ReactElement | null {
  const { me, partner } = usePeople();
  const p = useWorded(prompt);
  const reduced = useReducedMotion();
  const both = mine !== undefined && theirs !== undefined;
  const shared = both && mine.form === theirs.form && (mine.form === 'slider' || (picksOf(mine) !== null && (p.options?.length ?? 0) > 0));
  const same = shared && sameWavelength(mine, theirs);
  const rang = useRef(false);
  const heavy = isHeavy(prompt);
  useEffect(() => {
    if (!shared || quiet || rang.current) return undefined;
    const timer = setTimeout(() => {
      rang.current = true;
      haptics.light();
      if (same && !heavy) sfx.play('match');
    }, reduced ? 0 : 650);
    return () => clearTimeout(timer);
  }, [shared, same, quiet, heavy, reduced]);

  if (!shared) {
    if (!mine && !theirs) return null;
    return (
      <div className="flex flex-col gap-5">
        {mine && <AnswerView prompt={prompt} value={mine} by={me?.id ?? ''} />}
        {theirs && <AnswerView prompt={prompt} value={theirs} by={partner?.id ?? ''} />}
      </div>
    );
  }
  const move = !quiet && !reduced;
  const notes = [{ who: me, name: 'You', note: noteOf(mine) }, { who: partner, name: partner?.name ?? 'Your partner', note: noteOf(theirs) }].filter((n) => n.note);
  return (
    <div className="flex flex-col gap-3">
      {mine.form === 'slider' && theirs.form === 'slider' ? (
        <>
          <Track p={p} marks={[{ member: me, at: mine.at, still: !move }, { member: partner, at: theirs.at, still: !move }]} />
          <p className="oh-sr">You: {sliderWords(mine.at, p.slider)}. {partner?.name ?? 'Your partner'}: {sliderWords(theirs.at, p.slider)}.</p>
        </>
      ) : (
        <ul className={cx('gap-2', mine.form === 'this-or-that' ? 'pk-pair' : 'flex flex-col')}>
          {(p.options ?? []).map((option, i) => {
            const here = [me, partner].filter((_, k) => (picksOf(k === 0 ? mine : theirs) ?? []).includes(i));
            return (
              <li key={i} className="pk-result pk-result--pair" data-on={here.length > 0} data-tile={mine.form === 'this-or-that' ? 'true' : undefined}>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option}</span>
                <span className="flex min-h-8 flex-none items-center -space-x-2">
                  {here.map((m) => (
                    <motion.span key={m?.id ?? 'other'} className="flex" initial={move ? { x: 28, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }}
                      transition={{ duration: 0.4, delay: m === me ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}>
                      <Avatar member={m} size={32} />
                    </motion.span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-center font-display text-lg text-ink">{same ? 'Same wavelength' : 'Two takes'}</p>
      {notes.map((n) => (
        <p key={n.name} className="pk-quote pk-quote--note" style={tint(n.who)}><span className="font-bold text-ink-2">{n.name}: </span>{n.note}</p>
      ))}
    </div>
  );
}
