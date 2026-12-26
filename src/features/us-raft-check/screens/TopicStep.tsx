// "Anything to talk through?" on my own half. Calm zone: plain, quiet, and nothing is a perfectly good answer.
import type { ReactElement } from 'react';
import { Button, Card, TextArea, TextField, cx } from '@/core/ui';
import { useTalkLater } from '@/kits/us-seal-kit';
import { TOPIC_FADE_LINE } from '../content';
import type { PrepNote } from '../data';
import { MAX, isTopic } from '../logic/half';
import type { Draft, TopicWords } from '../types';
import { Calm } from '../ui/Calm';
import { FeelingWords } from '../ui/FeelingWords';
import { NoteChips } from '../ui/NoteChips';
import { BiggerThanAnApp, SoftHint } from '../ui/bits';

export type TopicChoice = 'nothing' | 'aloud' | 'write';
export const choiceOf = (topic: TopicWords | undefined): TopicChoice => (topic?.feel || isTopic(topic) ? 'write' : 'nothing');

const CHOICES: { id: TopicChoice; label: string }[] = [
  { id: 'nothing', label: 'Nothing this week' },
  { id: 'aloud', label: "I'd rather say it out loud" },
  { id: 'write', label: 'Write it here' },
];

export function TopicStep({ draft, edit, use, partnerName, choice, onChoice, aloud, onAloud }: {
  draft: Draft; edit(change: (d: Draft) => Draft): void; use(note: PrepNote, max: number, text: string, put: (d: Draft, text: string) => Draft): void;
  partnerName: string; choice: TopicChoice; onChoice(c: TopicChoice): void; aloud: string; onAloud(t: string): void;
}): ReactElement {
  const parked = useTalkLater('raft-check');
  const topic = draft.topic ?? {};
  const put = (patch: TopicWords): void => edit((d) => ({ ...d, topic: { ...d.topic, ...patch } }));
  const dismiss = (key: string): void => edit((d) => ({ ...d, hintsDismissed: [...d.hintsDismissed, key] }));
  const feel = topic.feel ?? { words: [] };
  return (
    <Calm>
      <div className="flex flex-col gap-4">
        {parked.length > 0 && (
          <Card variant="flat">
            <h3 className="text-sm font-bold text-ink-2">Parked for this</h3>
            <ul>
              {parked.map((t) => (
                <li key={t.id}><button type="button" className="min-h-11 w-full py-2 text-left break-words text-ink underline decoration-line-strong underline-offset-4"
                  onClick={() => { onChoice('write'); put({ about: t.text.slice(0, MAX.about) }); }}>{t.text}</button></li>
              ))}
            </ul>
          </Card>
        )}
        <div role="radiogroup" aria-label="Anything to talk through?" className="flex flex-col gap-2">
          {CHOICES.map((c) => (
            <label key={c.id} className={cx('flex min-h-14 cursor-pointer items-center rounded-card border-2 px-4 py-2 font-bold text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink', choice === c.id ? 'border-ink-2 bg-surface-2' : 'border-line bg-surface')}>
              <input type="radio" name="topic" className="sr-only" checked={choice === c.id} onChange={() => onChoice(c.id)} />{c.label}
            </label>
          ))}
        </div>
        {choice === 'aloud' && <TextField label="What shall we call it?" value={aloud} maxLength={MAX.title} hint={`${partnerName} will see this title, nothing else`} onChange={onAloud} />}
        {choice === 'write' && (
          <div className="rc-fade flex flex-col gap-4">
            <div>
              <h3 className="mb-1 font-bold text-ink">I feel…</h3>
              <FeelingWords value={feel.words} onChange={(words) => put({ feel: { ...feel, words } })} />
              <TextField label="Or in your own words" className="mt-2" value={feel.text ?? ''} maxLength={MAX.feel} onChange={(text) => put({ feel: { ...feel, text } })} />
            </div>
            <TextArea label="about…" value={topic.about ?? ''} maxLength={MAX.about} minRows={3} onChange={(t) => put({ about: t })} />
            <SoftHint field="about" text={topic.about} draft={draft} onDismiss={dismiss} />
            <TextArea label="I would love…" value={topic.love ?? ''} maxLength={MAX.love} minRows={2} onChange={(t) => put({ love: t })} />
            <SoftHint field="love" text={topic.love} draft={draft} onDismiss={dismiss} />
            <NoteChips step="topic" used={draft.usedPrep} onPick={(n) => use(n, MAX.about, topic.about ?? '', (d, t) => ({ ...d, topic: { ...d.topic, about: t } }))} />
            <p className="text-sm text-ink-2">{TOPIC_FADE_LINE}</p>
            <Button variant="ghost" size="sm" className="self-start" disabled={!draft.topic} onClick={() => { edit(({ topic: _gone, ...d }) => d); onChoice('nothing'); }}>Clear what I wrote</Button>
          </div>
        )}
        <BiggerThanAnApp />
      </div>
    </Calm>
  );
}
