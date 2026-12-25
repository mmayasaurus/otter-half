import { useState } from 'react';
import type { ReactElement } from 'react';
import { Feather, Pencil, Trash2, Undo2 } from 'lucide-react';
import { useMySetting, day } from '@/core/services';
import { Badge, Button, Card, Menu, Section, Switch, confirmDialog, formatDay } from '@/core/ui';
import { unretire } from '../local';
import { useCustomPrompts, useRetired } from '../hooks';
import { report } from '../store';
import { DEPTHS } from '../text';
import type { CustomPrompt } from '../types';
import { DepthDial } from './DepthDial';
import { ComposerForm, PromptComposer } from './PromptComposer';
import type { Host } from './PromptComposer';
import { TopicSwitches } from './TopicSwitches';
import { usePeople } from './people';

/** Everything the kit owns, in one scrollable panel for a Sheet or a settings screen. */
export function PromptSettings({ host }: { host: Host }): ReactElement {
  const [why, setWhy] = useMySetting('us-prompt-kit.showWhy', false);
  return (
    <div className="flex flex-col gap-7">
      <Section title="How deep?"><DepthDial /></Section>
      <Section title="Topics"><TopicSwitches /></Section>
      <WrittenByUs host={host} />
      <NotForUs />
      <Section title="On each card">
        <Switch label="Show why a question is asked" description="Opens the short reason under the question." value={why}
          onChange={(on) => void setWhy(on).catch(report('saving a setting'))} />
      </Section>
    </div>
  );
}

function WrittenByUs({ host }: { host: Host }): ReactElement {
  const custom = useCustomPrompts();
  const { partnerName } = usePeople();
  const [writing, setWriting] = useState(false);
  const n = custom.theirsWaiting;
  return (
    <Section title="Written by us" action={!writing && <Button variant="ghost" size="sm" icon={Feather} onClick={() => setWriting(true)}>Write one</Button>}>
      <div className="flex flex-col gap-3">
        {n > 0 && <p className="rounded-control bg-primary-soft px-3 py-2 text-sm font-semibold text-ink">{n === 1 ? `1 question from ${partnerName} is waiting` : `${n} questions from ${partnerName} are waiting`}</p>}
        {writing && (
          <Card variant="flat">
            <PromptComposer host={host} onAdded={() => setWriting(false)} />
            <Button variant="ghost" size="sm" block className="mt-2" onClick={() => setWriting(false)}>Close</Button>
          </Card>
        )}
        {custom.mine.length === 0
          ? !writing && <p className="text-sm text-ink-2">Questions you write yourselves turn up on their own day, in between the others.</p>
          : <ul className="flex flex-col divide-y divide-line">{custom.mine.map((c) => <Written key={c.id} prompt={c} custom={custom} />)}</ul>}
      </div>
    </Section>
  );
}

function Written({ prompt, custom }: { prompt: CustomPrompt; custom: ReturnType<typeof useCustomPrompts> }): ReactElement {
  const [editing, setEditing] = useState(false);
  const { partnerName } = usePeople();
  const used = prompt.usedAt !== undefined;
  if (editing && !used) {
    return (
      <li className="py-3">
        <ComposerForm initial={prompt} saveLabel="Save" onCancel={() => setEditing(false)} onSave={async (draft) => {
          await custom.edit(prompt.id, draft);
          setEditing(false);
        }} />
      </li>
    );
  }
  return (
    <li className="flex items-start gap-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-base text-ink [overflow-wrap:anywhere]">{prompt.text}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
          <Badge tone={used ? 'good' : undefined}>{used ? `Asked ${formatDay(day.key(prompt.usedAt!))}` : 'Waiting'}</Badge>
          <span>{prompt.for === 'both' ? 'for us both' : `for ${partnerName}`} · {DEPTHS[prompt.depth].label}</span>
        </p>
      </div>
      {!used && (
        <Menu label={`More for “${prompt.text.slice(0, 40)}”`} items={[
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(true) },
          { label: 'Take it out', icon: Trash2, danger: true, onSelect: () => {
            void confirmDialog({ title: 'Take this question out?', body: "It hasn't been asked yet, and it won't be.", confirmLabel: 'Take it out', danger: true })
              .then((yes) => (yes ? custom.remove(prompt.id) : undefined)).catch(report('removing a written question'));
          } },
        ]} />
      )}
    </li>
  );
}

function NotForUs(): ReactElement | null {
  const retired = useRetired();
  return (
    <Section title="Not for us" description="Cards you've waved goodbye to. They stay away until one of you brings them back.">
      {retired.length === 0 ? <p className="text-sm text-ink-2">Nothing here. Every card is still in the deck.</p> : (
        <ul className="flex flex-col divide-y divide-line">
          {retired.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <p className="min-w-0 flex-1 text-base text-ink-2">{r.text}</p>
              <Button variant="secondary" size="sm" icon={Undo2} aria-label={`Bring back: ${r.text}`} onClick={() => unretire(r.id)}>Bring back</Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
