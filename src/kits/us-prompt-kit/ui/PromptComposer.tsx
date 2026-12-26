import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { day, notify } from '@/core/services';
import { Button, ChipGroup, SegmentedControl, TextArea, toast } from '@/core/ui';
import { CUSTOM_CAP, CUSTOM_MAX, CUSTOM_MIN, useCustomPrompts } from '../hooks';
import { report } from '../store';
import { COPY, DEPTHS, STARTER_STEMS } from '../text';
import { TOPICS, TOPIC_ORDER, suggestTopics } from '../topics';
import type { DialDepth, PromptWho, TopicTag } from '../types';
import { usePeople } from './people';
import './prompts.css';

export interface Host { feature: string; link: string }
export interface Draft { text: string; for: PromptWho; depth: DialDepth; topics: TopicTag[] }

/** Write a question for a later day. The partner hears that one is waiting, never what it says. */
export function PromptComposer({ host, onAdded }: { host: Host; onAdded?(id: string): void }): ReactElement {
  const custom = useCustomPrompts();
  const { me, partner } = usePeople();
  const full = custom.mine.filter((c) => c.usedAt === undefined).length >= CUSTOM_CAP;
  const save = async (draft: Draft): Promise<void> => {
    const id = await custom.add(draft.text, draft);
    if (me && partner) {
      notify.partner({
        feature: host.feature, link: host.link, kind: 'gift', key: `us-prompt-kit:custom:${me.id}:${day.today()}`,
        title: `${me.name} tucked a question into the tide for you`,
      }).catch(report('telling your partner'));
    }
    onAdded?.(id);
  };
  if (full) return <p className="rounded-control bg-surface-2 px-4 py-3 text-base text-ink-2">{COPY.tideFull}</p>;
  return <ComposerForm onSave={save} />;
}

export function ComposerForm({ initial, saveLabel = 'Tuck it into the tide', onSave, onCancel }: {
  initial?: Draft; saveLabel?: string; onSave(draft: Draft): Promise<void>; onCancel?(): void;
}): ReactElement {
  const { partner } = usePeople();
  const reduced = useReducedMotion();
  const [text, setText] = useState(initial?.text ?? '');
  const [who, setWho] = useState<'partner' | 'both'>(initial ? (initial.for === 'both' ? 'both' : 'partner') : partner ? 'partner' : 'both');
  const [depth, setDepth] = useState<DialDepth>(initial?.depth ?? 1);
  const [chosen, setChosen] = useState<TopicTag[] | null>(initial?.topics ?? null);       // null: follow the words
  const [stem, setStem] = useState(() => Math.floor(day.today().split('-').reduce((n, s) => n + Number(s), 0)) % STARTER_STEMS.length);
  const [boat, setBoat] = useState(0);
  const [busy, setBusy] = useState(false);
  const boatDone = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(boatDone.current), []);
  useEffect(() => {
    if (text || reduced) return undefined;
    const timer = setInterval(() => setStem((n) => (n + 1) % STARTER_STEMS.length), 6000);
    return () => clearInterval(timer);
  }, [text, reduced]);

  const hints = suggestTopics(text);
  const topics = chosen ?? hints;
  const tagged = topics.filter((t) => hints.includes(t));
  const length = text.trim().length;
  const save = async (): Promise<void> => {
    if (length < CUSTOM_MIN || busy) return;
    setBusy(true);
    try {
      await onSave({ text: text.trim(), for: who === 'partner' && partner ? partner.id : 'both', depth, topics });
    } catch (error) {
      report('saving a written question')(error);
      toast('That one would not save. Your words are still here.', { tone: 'bad' });
      return;
    } finally {
      setBusy(false);
    }
    if (initial) return;
    sfx.play('whoosh');
    setText('');
    setChosen(null);
    if (!reduced) {
      setBoat((n) => n + 1);
      boatDone.current = setTimeout(() => setBoat(0), 1500);
    }
    toast('Tucked into the tide');
  };

  return (
    <div className="pk-composer relative flex flex-col gap-4">
      <TextArea label="Your question" value={text} onChange={setText} maxLength={CUSTOM_MAX} showCount minRows={3} placeholder={STARTER_STEMS[stem]}
        hint={length > 0 && length < CUSTOM_MIN ? 'A few more words' : undefined} />
      {partner && (
        <ChipGroup label="Who is it for?" value={who} onChange={(v) => v && setWho(v)}
          options={[{ value: 'partner', label: `for ${partner.name}` }, { value: 'both', label: 'for us both' }]} />
      )}
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-bold text-ink" aria-hidden="true">How deep is it?</p>
        <SegmentedControl label="How deep is it?" value={depth} onChange={setDepth} options={([1, 2, 3] as const).map((d) => ({ value: d, label: DEPTHS[d].label }))} />
      </div>
      <ChipGroup multiple label="Does it touch a topic?" value={topics} onChange={(next) => setChosen(next.slice(-2))}
        options={TOPIC_ORDER.map((t) => ({ value: t, label: TOPICS[t].label, icon: TOPICS[t].emoji }))} />
      {tagged.length > 0 && (
        <p className="text-sm text-ink-2" role="status">
          Looks like this touches {tagged.map((t) => TOPICS[t].label).join(' and ')}. Tagged so it only comes up when {tagged.length > 1 ? 'those topics are' : 'that topic is'} open.
        </p>
      )}
      <div className="flex gap-3">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button className="flex-1" disabled={length < CUSTOM_MIN} loading={busy} onClick={() => void save()}>{saveLabel}</Button>
      </div>
      <AnimatePresence>
        {boat > 0 && (
          <motion.span key={boat} className="pk-boat" aria-hidden="true" initial={{ x: 0, y: 0, scale: 0.4, rotate: 0, opacity: 0 }}
            animate={{ x: [0, 12, 60, 150], y: [0, 30, 150, 360], scale: [0.4, 1, 1, 0.8], rotate: [0, -6, 6, -4], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.4, ease: 'easeInOut' }}>
            <svg width="76" height="52" viewBox="0 0 76 52"><path d="M4 28h68L60 48H16Z" /><path d="M38 4 22 28h32Z" /><path d="M38 4v24M16 48l22-20 22 20" /></svg>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
