// An open Year Capsule: one question a page, two answers side by side, and what I have written this year.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs, now, type Member } from '@/core/sdk';
import { Avatar, Button, Card, Chip, Screen, Skeleton, formatDate } from '@/core/ui';
import { useSealedPair } from '@/kits/us-seal-kit';
import { halfState, openInstant, seasonOf } from './capsule';
import { markOpened, plainPage, setCall } from './capsuleStore';
import { hasInk } from './logic';
import { LiftLid } from './LiftLid';
import { PARTS, routes, type Call, type CapsuleHalf, type CapsuleRow } from './model';
import { dayWord } from './Paper';
import { PROMPT_SET_1, type CapsulePrompt } from './prompts';
import { quietly } from './store';
import type { Us } from './useNotes';
import type { Year } from './useYear';

const CALLS: { value: Call; label: string }[] = [{ value: 'yes', label: 'Yes' }, { value: 'sort-of', label: 'Sort of' }, { value: 'not-quite', label: 'Not quite' }];

function Answer({ who, name, half, prompt, c }: { who: Member | null; name: string; half: CapsuleHalf | undefined; prompt: CapsulePrompt; c: CapsuleRow }): ReactElement {
  const text = half?.answers[prompt.key];
  const empty = !half ? `${name === 'You' ? 'Your' : `${name}'s`} side stayed empty that year.` : 'Left blank that year.';
  return (
    <Card className="border-l-4" style={{ borderLeftColor: who?.color }} data-answer={name === 'You' ? 'mine' : 'theirs'}>
      <div className="mb-2 flex items-center gap-2">{who && <Avatar member={who} size={32} />}<h3 className="font-bold">{name}</h3></div>
      {hasInk(text) ? <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">{text}</p> : <p className="italic text-ink-2">{empty}</p>}
      {prompt.key === 'prediction' && who && hasInk(text) && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-sm font-bold">Did it come true?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Did ${name === 'You' ? 'your' : `${name}'s`} prediction come true?`}>
            {CALLS.map((x) => <Chip key={x.value} selected={c.calls?.[who.id] === x.value} onClick={() => quietly(setCall(c.id, who.id, x.value))}>{x.label}</Chip>)}
          </div>
        </div>
      )}
    </Card>
  );
}

function ThisYear({ id, prompt }: { id: string; prompt: CapsulePrompt }): ReactElement | null {
  const { state } = useSealedPair<CapsuleHalf>(PARTS, id);
  const [open, setOpen] = useState(false);
  const set = halfState(state.mine, now()) === 'set';
  const text = (state.mine ? (set ? undefined : state.mine.body) : state.draft)?.answers[prompt.key];
  if (!set && !hasInk(text)) return null;
  return (
    <Card variant="inset" data-now>
      <Button variant="ghost" block aria-expanded={open} onClick={() => setOpen((v) => !v)}>What you've written this year</Button>
      {open && <p className="mt-2 whitespace-pre-wrap break-words">{set ? 'This year’s half is sealed now. You can compare them next time.' : text}</p>}
    </Card>
  );
}

export function CapsuleReader({ c, us, year }: { c: CapsuleRow; us: Us; year: Year }): ReactElement {
  const nav = useNav();
  const { state, markSeen } = useSealedPair<CapsuleHalf>(PARTS, c.id, { rule: { type: 'at', when: openInstant(c) } });
  const [page, setPage] = useState(0);
  const [past, setPast] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const startX = useRef<number | null>(null);
  const season = year.md ? seasonOf(year.md, us.today) : null;
  const newer = season && season.startDay > c.startDay ? season.id : year.capsules.filter((x) => x.kind === 'year' && x.startDay > c.startDay).sort((a, b) => b.startDay.localeCompare(a.startDay))[0]?.id;
  const next = useSealedPair<CapsuleHalf>(PARTS, newer ?? c.id);
  const prompt: CapsulePrompt | undefined = PROMPT_SET_1[page];
  const last = PROMPT_SET_1.length;
  const opened = c.opened[us.me.id];
  const onHardest = opened !== undefined && prompt?.key === 'hardest';
  useEffect(() => {
    plainPage.open = onHardest;
    return () => { plainPage.open = false; };
  }, [onHardest]);

  if (!state.ready) return <Screen title={c.title}><Skeleton variant="card" height={300} /></Screen>;
  if (opened === undefined) {
    const writeFirst = season && newer === season.id && next.state.ready && !next.state.mine && !past;
    if (writeFirst) {
      return (
        <Screen title={c.title}>
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <h2 className="font-display text-3xl text-balance">Write this year's first?</h2>
            <p className="text-ink-2">It's lovely to compare before you look back.</p>
            <div className="mt-4 flex w-full flex-col gap-2">
              <Button block onClick={() => nav.go(year.capsules.some((x) => x.id === season.id) ? routes.capsule(season.id) : routes.capsules)}>Write this year's</Button>
              <Button block variant="secondary" onClick={() => setPast(true)}>Open it now</Button>
            </div>
          </div>
        </Screen>
      );
    }
    return <LiftLid title={c.title} line={`Your ${c.startDay.slice(0, 4)} selves say hello.`} days={0} onLift={async () => { markSeen(); await markOpened(c); }} />;
  }

  const turn = (to: number): void => {
    if (to < 0 || to > last) return;
    sfx.play('flip', { volume: 0.5 });
    setPage(to);
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: 'nearest' });
    });
  };
  const mine = state.mine?.body;
  const theirs = state.theirs?.body;
  const photos = [{ half: theirs, name: us.Name }, { half: mine, name: 'You' }].flatMap((x) => (x.half?.photo ? [{ photo: x.half.photo, name: x.name }] : []));
  return (
    <Screen title={c.title} subtitle={page < last ? `Page ${page + 1} of ${last}` : 'The last page'} footer={(
      <div className="flex gap-2">
        <Button className="flex-1" variant="secondary" icon={ChevronLeft} disabled={page === 0} onClick={() => turn(page - 1)}>Back</Button>
        {page < last ? <Button className="flex-1" onClick={() => turn(page + 1)}>Next <ChevronRight size={18} aria-hidden="true" /></Button> : <Button className="flex-1" onClick={() => nav.back()}>Close the tin</Button>}
      </div>
    )}>
      <div className="flex min-h-[60vh] flex-col gap-4" data-reader-page={prompt?.key ?? 'end'}
        onTouchStart={(e) => { startX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const dx = (e.changedTouches[0]?.clientX ?? 0) - (startX.current ?? 0);
          if (startX.current !== null && Math.abs(dx) > 70) turn(page + (dx < 0 ? 1 : -1));
          startX.current = null;
        }}>
        {prompt ? (
          <>
            <h2 ref={top} tabIndex={-1} className="pt-2 font-display text-2xl text-balance outline-none">{prompt.key !== 'hardest' && <span aria-hidden="true">{prompt.emoji} </span>}{prompt.prompt}</h2>
            <Answer who={us.partner} name={us.Name} half={theirs} prompt={prompt} c={c} />
            <Answer who={us.me} name="You" half={mine} prompt={prompt} c={c} />
            {newer && <ThisYear id={newer} prompt={prompt} />}
          </>
        ) : (
          <>
            <h2 ref={top} tabIndex={-1} className="pt-2 font-display text-2xl outline-none">That was {c.startDay.slice(0, 4)}</h2>
            {photos.map(({ photo, name }) => (
              <figure key={photo.id}><img src={blobs.url(photo.id)} alt={photo.alt || `Photo from ${name === 'You' ? 'you' : name}`} width={photo.w} height={photo.h} className="h-auto w-full rounded-card" /><figcaption className="mt-1 text-center text-sm text-ink-2">{photo.alt || `From ${name === 'You' ? 'you' : name}`}</figcaption></figure>
            ))}
            <p className="text-ink-2">Sealed {formatDate(c.startDay)}. Opened {dayWord(opened)}.</p>
            {(newer || season) && <Button variant="secondary" onClick={() => nav.go(routes.capsules)}>This year's capsule</Button>}
          </>
        )}
      </div>
    </Screen>
  );
}
