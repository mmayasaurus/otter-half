// A tin of our own: both drop things in until its day, then it opens into one gallery.
import { useEffect, useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Avatar, Button, Card, ListRow, Menu, OtterAvatar, Screen, Section, confirmDialog, toast, type MenuItem } from '@/core/ui';
import { sealErrorMessage, useEnvelopes } from '@/kits/us-seal-kit';
import { customView } from './capsule';
import { openCustom, raise, sink, takeOut } from './capsuleStore';
import { LetterPhoto } from './LetterView';
import { LiftLid } from './LiftLid';
import { hasInk, snippet } from './logic';
import { LIMITS, NOTES, metaOf, routes, type Bottle, type BottleBody, type CapsuleRow } from './model';
import { PaperSheet, dayWord, onDay } from './Paper';
import { quietly } from './store';
import { dayDiff } from './time';
import { TinArt } from './TinArt';
import type { Us } from './useNotes';

function useDrops(id: string): { mine: Bottle[]; closed: Bottle[]; all: Bottle[] } {
  const sent = useEnvelopes<BottleBody>(NOTES, { box: 'sent' });
  const inbox = useEnvelopes<BottleBody>(NOTES, { box: 'inbox' });
  const opened = useEnvelopes<BottleBody>(NOTES, { box: 'opened' });
  return useMemo(() => {
    const here = (list: Bottle[]): Bottle[] => list.filter((e) => metaOf(e).cap === id);
    const mine = here(sent).filter((e) => e.mine);
    const theirs = here(opened).filter((e) => !e.mine);
    return { mine, closed: here(inbox).filter((e) => !e.mine), all: [...new Map([...mine, ...theirs].map((e) => [e.id, e])).values()].sort((a, b) => a.createdAt - b.createdAt) };
  }, [sent, inbox, opened, id]);
}

export function CustomCapsule({ c, us }: { c: CapsuleRow; us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const { mine, closed, all } = useDrops(c.id);
  const state = customView(c, us.today, us.me.id);
  // Something they dropped in offline can arrive after the lid is off.
  useEffect(() => {
    if (state === 'opened' && closed.length) quietly(openCustom(c, closed.map((e) => e.id)));
  }, [state, closed, c]);

  const remove = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: 'Sink this capsule?', body: 'Everything inside goes with it. You can bring it back from settings for 30 days.', confirmLabel: 'Sink it', cancelLabel: 'Leave it', danger: true,
    });
    if (!sure) return;
    await sink(c.id);
    toast('Sunk.', { duration: 8000, action: { label: 'Undo', onClick: () => quietly(raise(c.id)) } });
    nav.go(routes.capsules, { replace: true });
  };
  const takeItOut = async (e: Bottle): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take this out?', body: 'It is deleted, not saved as a draft.', confirmLabel: 'Take it out', cancelLabel: 'Leave it in', danger: true }))) return;
    try {
      await takeOut(e.id);
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    }
  };
  const items: MenuItem[] = [{ label: 'Sink this capsule', danger: true, onSelect: () => void remove() }];
  const menu = <Menu label="Capsule options" items={items} />;

  if (state === 'ready') return <LiftLid title={c.title} badge={c.emoji ?? '⏳'} days={0} line="It's time." actions={menu} onLift={() => openCustom(c, closed.map((e) => e.id))} />;
  if (state === 'opened') {
    return (
      <Screen title={c.title} subtitle={`Opened ${dayWord(c.opened[us.me.id])}`} actions={menu}>
        {all.length === 0 ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center"><TinArt size={180} badge={c.emoji ?? '⏳'} open /><p className="font-display text-xl text-balance">Nothing went in this one. The tin is still nice.</p></div>
        ) : (
          <ul className="flex flex-col gap-5" data-gallery>
            {all.map((e) => {
              const by = e.mine ? us.me : us.partner;
              const name = e.mine ? us.me.name : us.Name;
              return (
                <li key={e.id} data-drop={e.mine ? 'mine' : 'theirs'}>
                  <div className="mb-2 flex items-center gap-2">{by && <Avatar member={by} size={30} />}<span className="font-bold">{name}</span><span className="text-sm text-ink-2">{dayWord(e.createdAt)}</span></div>
                  <PaperSheet paper="sand" style={{ padding: '16px 18px' }}>
                    {hasInk(e.body?.text) && <p className="ub-paper__text">{e.body?.text}</p>}
                    {e.body?.photo && <LetterPhoto photo={e.body.photo} from={name} />}
                  </PaperSheet>
                </li>
              );
            })}
          </ul>
        )}
      </Screen>
    );
  }
  const full = mine.length >= LIMITS.drops;
  return (
    <Screen title={c.title} subtitle={`Opens ${onDay(c.openDay)}`} actions={menu} footer={(
      <Button block size="lg" disabled={full} onClick={() => nav.go(routes.drop(c.id))}>{full ? 'Your side is full' : 'Drop something in'}</Button>
    )}>
      <div className="flex flex-col gap-5" data-still={still ? '' : undefined}>
        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <TinArt size={180} days={dayDiff(us.today, c.openDay)} peek={closed.length && us.partner ? <OtterAvatar look={us.partner.otter} size={86} mood="happy" /> : undefined} />
          <p className="font-display text-xl">{c.emoji} Sealed until {dayWord(c.openDay)}</p>
          {closed.length > 0 && <p className="font-bold">{us.Name} has tucked something in.</p>}
        </div>
        {mine.length > 0 ? (
          <Section title="What you've put in">
            <Card padded={false}>
              {mine.map((e) => (
                <div key={e.id} className="flex items-center border-b border-line pr-2 last:border-b-0" data-my-drop>
                  <div className="min-w-0 flex-1"><ListRow title={snippet(e.body, 40)} subtitle={dayWord(e.createdAt)} leading="📜" /></div>
                  <Button size="sm" variant="ghost" onClick={() => void takeItOut(e)}>Take it out</Button>
                </div>
              ))}
            </Card>
          </Section>
        ) : <p className="text-center text-ink-2">Notes, photos, tiny proof that today happened. Neither of you sees the other's until the day.</p>}
      </div>
    </Screen>
  );
}
