// Drop in a thank-you (spec 3.3): a few words, an optional colour, and when it may be read.
import { useEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from 'react';
import { motion } from 'motion/react';
import { Shuffle } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useConnection, type Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import {
  Avatar, Button, Card, confirmDialog, formatDay, IconButton, PartnerGate, Row, Screen, Section, SegmentedControl, Stack, TextArea, toast,
} from '@/core/ui';
import { CARE_CURRENTS, CurrentChips, giveThanks, RefChip, useHandoff, type UsRef } from '@/kits/us-common-kit';
import {
  clearDraft, convertDraft, emptyDraft, isComplete, nearLimit, PART_MAX, readDraft, startersFor, TEXT_MAX, toThanksInput, writeDraft, type Draft, type Mode,
} from './compose';
import { useJar, useOnLeave } from './context';
import { COPY } from './content/copy';
import type { Starter } from './content/starters';
import { Glass } from './Glass';
import { isJarDay, nextJarDay, WEEKDAYS } from './jarDays';
import { PART_KEYS } from './pieces';

const SAVE_MS = 500;
const FALL_MS = 260;
/** How soon after a handoff is found its disappearance means it was an old copy. Later than this it has only run out. */
const STALE_MS = 30_000;

export function Composer({ hold }: { hold: boolean }): ReactElement {
  const { partner } = useJar();
  return partner ? <Form partner={partner} hold={hold} /> : (
    <Screen title={COPY.dropIn} back>
      <PartnerGate title={COPY.unpairedTitle} body={COPY.unpairedBody} />
    </Screen>
  );
}

function Form({ partner, hold }: { partner: Member; hold: boolean }): ReactElement {
  const { me, today, profile, setDropped } = useJar();
  const nav = useNav();
  const reduced = useReducedMotion();
  const { online } = useConnection();
  const [savedMode, saveMode] = useMySetting<Mode>('us-jar.mode', 'quick');
  // `mode: null` until I choose or an old draft decides: the remembered mode arrives a moment after the screen.
  const [found] = useState(() => readDraft(window.localStorage, now()));
  const [draft, setDraft] = useState<Omit<Draft, 'mode'> & { mode: Mode | null }>(() => ({ ...(found ?? emptyDraft()), mode: found?.mode ?? null, hold: hold || (found?.hold ?? false) }));
  const words: Draft = { ...draft, mode: draft.mode ?? savedMode };
  const change = (patch: Partial<Draft>): void => setDraft((d) => ({ ...d, mode: d.mode ?? savedMode, ...patch }));

  // A handoff is read once, then belongs to this screen; it is finished when I send or leave.
  const h = useHandoff('new-thanks');
  const [about, setAbout] = useState<UsRef | undefined>(undefined);
  const taken = useRef<{ at: number; current?: Draft['current'] } | null>(null);
  const sent = useRef(false);
  const finish = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!h) {
      // Gone moments after it was found, and not by me: a used handoff this phone had not yet forgotten.
      const stale = taken.current;
      if (!stale || sent.current || now() - stale.at > STALE_MS) return;
      taken.current = null;
      finish.current = undefined;
      setAbout(undefined);
      if (stale.current) setDraft((d) => (d.current === stale.current ? { ...d, current: undefined } : d));
      return;
    }
    finish.current = h.done;
    if (taken.current) return;
    const { current: tag } = h.draft;
    const current = tag && Object.hasOwn(CARE_CURRENTS, tag) ? tag : undefined;
    taken.current = { at: now(), current };
    setAbout(h.draft.about);
    if (current) setDraft((d) => ({ ...d, current }));
  }, [h]);

  const latest = useRef(words);
  useEffect(() => {
    latest.current = words;
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!sent.current) writeDraft(window.localStorage, latest.current, now());
    }, SAVE_MS);
    return () => clearTimeout(timer);
  }, [draft]);
  useOnLeave(() => {
    if (sent.current) return;
    writeDraft(window.localStorage, latest.current, now());
    finish.current?.();
  });

  const first = useRef<HTMLTextAreaElement>(null);
  const [page, setPage] = useState(0);
  const [spark, setSpark] = useState<Starter | null>(null);
  const starters = useMemo(() => startersFor(today, me.id, page), [today, me.id, page]);
  const applyStarter = (s: Starter): void => {
    const field = words.mode === 'quick' ? words.text : words.parts.did;
    if (field === '') {
      setSpark(null);
      change(words.mode === 'quick' ? { text: s.stem } : { parts: { ...words.parts, did: s.stem } });
    } else setSpark(s);
    const el = first.current;
    el?.focus();
    requestAnimationFrame(() => el?.setSelectionRange(el.value.length, el.value.length));
  };

  const switchMode = async (to: Mode): Promise<void> => {
    if (to === words.mode) return;
    const next = convertDraft(words, to);
    if (next.cut && !(await confirmDialog({ title: COPY.trimAsk, confirmLabel: 'Trim it', cancelLabel: 'Leave it be' }))) return;
    setDraft(next.draft);
    void saveMode(to);
  };

  const [falling, setFalling] = useState(false);
  const send = async (): Promise<void> => {
    if (sent.current || !isComplete(words)) return;
    sent.current = true;
    let id = '';
    try {
      id = await giveThanks(toThanksInput(words, partner.id, about));
    } catch (error) {
      console.error('us-jar: giving a thank-you failed', error);
    }
    if (!id) {
      sent.current = false;
      toast(COPY.notSent, { tone: 'warn' });
      return;
    }
    clearDraft(window.localStorage);
    finish.current?.();
    finish.current = undefined;
    setDropped(id);
    if (!online) toast(COPY.offlineGive, { icon: '🌊', key: 'us-jar.offline' });
    if (!reduced) {
      sfx.play('slide', { volume: 0.4 });
      setFalling(true);
      await new Promise((done) => setTimeout(done, FALL_MS));
    }
    nav.back();
  };

  const resumed = found !== null && draft.text === found.text && PART_KEYS.every((k) => draft.parts[k] === found.parts[k]);
  const opens = nextJarDay(today, profile.jarDay);
  const whenLine = !words.hold ? COPY.anyTime(partner.name) : isJarDay(today, profile.jarDay) ? COPY.opensToday : COPY.opens(WEEKDAYS[profile.jarDay], formatDay(opens, now()));

  return (
    <Screen
      title={COPY.dropIn}
      subtitle={<span className="inline-flex items-center gap-1.5">for {partner.name} <Avatar member={partner} size={20} decorative /></span>}
      back
      footer={<Button variant="primary" size="lg" block disabled={!isComplete(words)} onClick={() => void send()}>Drop it in</Button>}
    >
      <Stack gap={5}>
        <div className="flex justify-center">
          <motion.div animate={falling ? { y: window.innerHeight, rotate: 50 } : { y: 0, rotate: 0 }} transition={{ duration: FALL_MS / 1000, ease: 'easeIn' }} data-preview={words.current ?? 'plain'}>
            <Glass key={words.current ?? 'plain'} seed={`preview:${me.id}:${today}`} tone={words.current} size={72} flood={words.current !== undefined} />
          </motion.div>
        </div>

        {about ? <Row gap={2}><span className="font-bold text-ink-2">About</span><RefChip target={about} /></Row> : null}

        <div>
          <Row gap={2} align="center" justify="between">
            <p className="font-bold text-ink-2">Need a spark?</p>
            <IconButton label="Other ideas" icon={Shuffle} onClick={() => { setPage((p) => p + 1); setSpark(null); sfx.play('tick'); }} />
          </Row>
          <div className="flex flex-wrap gap-x-1.5" data-starters>
            {starters.map((s) => (
              <button key={s.id} type="button" className="group inline-flex min-h-11 max-w-full items-center py-1" onClick={() => applyStarter(s)}>
                <span className="inline-flex min-h-9 items-center rounded-pill border border-line-strong/60 bg-surface px-3 py-1 text-left text-sm font-semibold text-ink-2 transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none">{s.chip}</span>
              </button>
            ))}
          </div>
        </div>

        <Stack gap={3}>
          <SegmentedControl label="How to write it" options={[{ value: 'quick', label: 'Quick' }, { value: 'parts', label: 'Three small parts' }]} value={words.mode} onChange={(m) => void switchMode(m)} />
          {spark ? <p className="usj-in text-sm text-ink-2" role="status">Thank you for… {spark.chip}</p> : null}
          <Fields words={words} change={change} first={first} />
        </Stack>

        <Section title="How did it land?" description={COPY.currentHelp} className="mt-1">
          <CurrentChips value={words.current} onChange={(current) => change({ current })} />
          {words.current ? <p className="usj-in mt-1 text-ink-2" role="status">You {CARE_CURRENTS[words.current].feeling}</p> : null}
        </Section>

        <Card variant="flat">
          <Stack gap={2}>
            <SegmentedControl label="When it can be read" options={[{ value: 'now', label: 'Read now' }, { value: 'hold', label: 'Save for jar day' }]} value={words.hold ? 'hold' : 'now'} onChange={(v) => change({ hold: v === 'hold' })} />
            <p className="text-center text-sm text-ink-2" role="status">{whenLine}</p>
          </Stack>
        </Card>
        {resumed ? <p className="text-center text-sm text-ink-2">Picked up where you left off.</p> : null}
      </Stack>
    </Screen>
  );
}

function Fields({ words, change, first }: { words: Draft; change(patch: Partial<Draft>): void; first: RefObject<HTMLTextAreaElement | null> }): ReactElement {
  if (words.mode === 'quick') {
    return (
      <TextArea ref={first} label={COPY.quickLabel} placeholder={COPY.quickHint} value={words.text} maxLength={TEXT_MAX} showCount={nearLimit(words.text.length, TEXT_MAX)} minRows={3} onChange={(text) => change({ text })} />
    );
  }
  return (
    <Stack gap={3}>
      {PART_KEYS.map((k) => (
        <TextArea
          key={k}
          ref={k === 'did' ? first : undefined}
          label={COPY.parts[k].label}
          placeholder={COPY.parts[k].placeholder}
          value={words.parts[k]}
          maxLength={PART_MAX}
          showCount={nearLimit(words.parts[k].length, PART_MAX)}
          minRows={2}
          onChange={(line) => change({ parts: { ...words.parts, [k]: line } })}
        />
      ))}
      <p className="text-sm text-ink-2">{COPY.partsHelp}</p>
    </Stack>
  );
}
