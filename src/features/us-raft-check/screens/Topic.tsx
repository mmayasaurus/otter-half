// Reading a topic (spec 3.6). Calm zone: words as they were written, time to take them in, and a pause that
// always comes with a time. Nothing here pays, plays or celebrates.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, Screen, Stack, TextArea, confirmDialog, formatDate, toast } from '@/core/ui';
import { ThreadButton, postComment } from '@/kits/us-common-kit';
import { ResponseTray, saveForLater, sealErrorMessage } from '@/kits/us-seal-kit';
import { LISTENER_LINES } from '../content';
import { removeTopic, useTopic } from '../data';
import { FADE_MS } from '../logic/chores';
import { checkPath, report, topicRef } from '../model';
import { useRaft } from '../raft';
import type { MemberId } from '../types';
import { Calm } from '../ui/Calm';
import { sayFeeling } from '../ui/FeelingWords';
import { BiggerThanAnApp, Loading, RangeLine, warn } from '../ui/bits';

const PAUSES = [{ label: 'Tonight', word: 'tonight' }, { label: 'Tomorrow', word: 'tomorrow' }, { label: 'This weekend', word: 'this weekend' }];

export function TopicScreen({ id, checkId, member }: { id: string; checkId: string; member: MemberId }): ReactElement {
  const nav = useNav();
  const { partnerName, now } = useRaft();
  const view = useTopic(checkId, member);
  const ref = topicRef(id);
  const [heard, setHeard] = useState('');
  const [busy, setBusy] = useState(false);
  const [pausing, setPausing] = useState(false);
  const back = <Button variant="secondary" onClick={() => nav.go(checkPath(checkId), { replace: true })}>Back to the check</Button>;

  if (view.status === 'loading') return <Loading title="To talk through" />;
  if (view.status !== 'open') {
    return (
      <Screen title="To talk through" tone="neutral">
        <EmptyState title={view.status === 'closed' ? 'This opens with the rest.' : 'This one has faded.'} action={view.status === 'closed' ? back : <Button variant="secondary" onClick={() => nav.go('/', { replace: true })}>Back to the raft</Button>} />
      </Screen>
    );
  }
  const { topic, mine } = view;
  const send = async (text: string, said: string): Promise<boolean> => {
    setBusy(true);
    try {
      await postComment(ref, { text });
      toast(said);
      return true;
    } catch (e) {
      report('replying to a topic')(e);
      warn(sealErrorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const aloud = async (): Promise<void> => {
    await saveForLater(ref, 'Something from our Raft Check', 'in-person');
    await send("I've read this. I'd like to talk about it in person.", `${partnerName} knows you'd like to talk.`);
  };
  const takeBack = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take this back?', body: 'The words go for both of you. Replies stay in the thread.', confirmLabel: 'Take it back', cancelLabel: 'Keep it', danger: true }))) return;
    await removeTopic(id);
    nav.go(checkPath(checkId), { replace: true });
  };
  const feeling = sayFeeling(topic.feel);
  return (
    <Calm>
      <Screen title="To talk through" subtitle={mine ? 'Your words' : `${partnerName}'s words`} tone="neutral">
        <div className="rc-fade"><Stack gap={5}>
          <RangeLine />
          <Card variant="flat" padded="lg">
            <dl className="flex flex-col gap-4 text-lg text-ink">
              {feeling && <div><dt className="text-base text-ink-2">I feel</dt><dd className="break-words">{feeling}</dd></div>}
              {topic.about && <div><dt className="text-base text-ink-2">about</dt><dd className="break-words whitespace-pre-wrap">{topic.about}</dd></div>}
              {topic.love && <div><dt className="text-base text-ink-2">I would love</dt><dd className="break-words whitespace-pre-wrap">{topic.love}</dd></div>}
            </dl>
          </Card>
          {!mine && (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-ink">Your job: take it in, then say back what you heard. <span className="text-ink-2">{LISTENER_LINES[1]}</span></p>
                <TextArea label="What I'm hearing is…" value={heard} onChange={setHeard} maxLength={500} minRows={3} />
                <Button disabled={!heard.trim()} loading={busy} onClick={() => void send(`What I'm hearing is: ${heard.trim()}`, 'Sent.').then((ok) => { if (ok) setHeard(''); })}>Send</Button>
              </div>
              <ResponseTray quiet target={ref} by={topic.by} />
              <div className="flex flex-col gap-1">
                <Button variant="secondary" block disabled={busy} onClick={() => void aloud().catch(report('asking to talk'))}>Let's talk about it out loud</Button>
                <Button variant="ghost" block aria-expanded={pausing} onClick={() => setPausing(!pausing)}>Need a breather</Button>
                {pausing && (
                  <div role="group" aria-label="When shall we come back to it?" className="rc-fade flex flex-col items-center gap-2 py-2">
                    <p className="text-ink-2">When shall we come back to it?</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {PAUSES.map((p) => <Chip key={p.word} disabled={busy} onClick={() => void send(`I've read this and I want to give it proper thought. Can we come back to it ${p.word}?`, `${partnerName} knows when.`).then((ok) => { if (ok) setPausing(false); })}>{p.label}</Chip>)}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ThreadButton target={ref} />
            {mine && <Button variant="ghost" size="sm" onClick={() => void takeBack().catch(report('taking a topic back'))}>Take this back</Button>}
          </div>
          <p className="text-sm text-ink-2">This fades on {formatDate(topic.at + FADE_MS, now)}. Replies stay in the thread until you remove them.</p>
          <BiggerThanAnApp />
        </Stack></div>
      </Screen>
    </Calm>
  );
}
