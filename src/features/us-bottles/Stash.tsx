// /stash — ideas for letters that wait for a moment, and the crate they fill.
import { useMemo, useState, type ReactElement } from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, Chip, ListRow, Menu, OtterAvatar, Screen, Section, Sheet, Switch, TextField, toast } from '@/core/ui';
import { BottleArt } from './Bottle';
import { crateCaption, PROBLEMS } from './copy';
import { IDEA_GROUPS } from './ideas';
import { cleanCondition, condOk, crateCount, stashOf, writtenIdeas, type Idea } from './logic';
import { LIMITS, metaOf, routes, type Bottle } from './model';
import { addIdea, removeIdea } from './store';
import { useIdeas } from './useIdeas';
import { useSent, type Us } from './useNotes';

function Crate({ letters, us }: { letters: Bottle[]; us: Us }): ReactElement {
  const slots = letters.slice(0, 6).reverse();
  return (
    <div className="flex items-end justify-center" aria-hidden="true">
      <span className="z-10 -mr-3 -mb-1"><OtterAvatar look={us.me.otter} size={76} mood={letters.length ? 'happy' : 'calm'} /></span>
      <div className="relative h-28 w-60">
        <svg viewBox="0 0 240 112" className="absolute inset-0"><path d="M8 40h224v66a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4Z" fill="#7d5830" /></svg>
        <div className="absolute inset-x-4 bottom-3 flex justify-between">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const e = slots[i];
            return <span key={i} className="flex h-20 w-8 items-end justify-center">{e
              ? <BottleArt id={e.id} size={42} sticker={metaOf(e).st} className="ub-paper--in" />
              : <span className="mb-1 h-14 w-7 rounded-t-pill border-2 border-dashed border-white/30" />}</span>;
          })}
        </div>
        <svg viewBox="0 0 240 112" className="absolute inset-0">
          <path d="M2 62h236v20H2zM2 88h236v20H2z" fill="#bd8d58" stroke="#7d5830" strokeWidth="2" />
          <path d="M14 70q50-5 96 1t116-2M14 97q60 5 110-1t100 1" stroke="#9a6d3d" strokeWidth="2" fill="none" />
          <g fill="#6a4a28"><circle cx="12" cy="72" r="2" /><circle cx="228" cy="72" r="2" /><circle cx="12" cy="98" r="2" /><circle cx="228" cy="98" r="2" /></g>
        </svg>
      </div>
    </div>
  );
}

function IdeaLine({ idea, done, menu, note }: { idea: Idea; done: boolean; menu?: () => void; note?: string }): ReactElement {
  const nav = useNav();
  return (
    <div className="flex items-center border-b border-line last:border-b-0" data-idea={idea.id}>
      <div className="min-w-0 flex-1">
        <ListRow clamp={false} title={`Open when ${idea.text}`} subtitle={note} onClick={() => nav.go(routes.idea(idea.id))}
          trailing={<span className="flex items-center gap-1">{done && <span className="grid size-6 place-items-center rounded-pill bg-good-soft text-good"><Check size={15} strokeWidth={3} aria-hidden="true" /><span className="sr-only">You've written this one</span></span>}<ChevronRight size={18} aria-hidden="true" className="text-ink-3" /></span>} />
      </div>
      {menu && <Menu label={`More for “${idea.text}”`} items={[{ label: 'Remove', danger: true, onSelect: menu }]} />}
    </div>
  );
}

function AddIdea({ open, onClose, us }: { open: boolean; onClose(): void; us: Us }): ReactElement {
  const [text, setText] = useState('');
  const [starter, setStarter] = useState('');
  const [wish, setWish] = useState(false);
  const [tried, setTried] = useState(false);
  const good = condOk(cleanCondition(text));
  const save = async (): Promise<void> => {
    if (!good) {
      setTried(true);
      return;
    }
    await addIdea({ text, starter, wish });
    sfx.play('pop');
    haptics.light();
    toast('Added for you both.');
    setText('');
    setStarter('');
    setWish(false);
    setTried(false);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Add an idea" footer={<Button block onClick={() => void save()}>Save</Button>}>
      <div className="flex flex-col gap-4 pb-2">
        <TextField label="Open when…" placeholder="the kettle breaks" value={text} maxLength={LIMITS.ideaText + 12} onChange={setText}
          error={(tried || cleanCondition(text).length > LIMITS.ideaText) && !good ? PROBLEMS.cond : undefined} />
        <TextField label="A gentle way to start" optional value={starter} maxLength={LIMITS.ideaStarter} showCount onChange={setStarter} />
        <Switch label="This is one I'd love to open myself" description={`${us.Name} sees it under “Ideas from ${us.me.name}”.`} value={wish} onChange={setWish} />
      </div>
    </Sheet>
  );
}

export function Stash({ us }: { us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const sent = useSent();
  const { couple } = useIdeas(us.me.id);
  const [adding, setAdding] = useState(false);
  const letters = useMemo(() => stashOf(sent), [sent]);
  const written = useMemo(() => writtenIdeas(sent), [sent]);
  const count = crateCount(sent);
  const add = (): void => {
    if (couple.live >= LIMITS.ideas) toast('Your ideas shelf is full. Remove one to make room.', { tone: 'warn' });
    else setAdding(true);
  };
  return (
    <Screen title="Open-when stash" subtitle="Letters for moments you can't be there for.">
      <div className="flex flex-col gap-6" data-still={still ? '' : undefined}>
        <Card className="flex flex-col gap-3" data-crate={count}>
          <Crate letters={letters} us={us} />
          <h2 className="sr-only">My crate</h2>
          <p className="text-center font-display text-lg text-balance">{crateCaption(count, us.Name)}</p>
          {letters.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {letters.map((e) => <Chip key={e.id} size="sm" onClick={() => nav.go(routes.note(e.id))}>…{e.rule.type === 'reader-choice' ? e.rule.label : e.label}</Chip>)}
            </div>
          )}
        </Card>
        {couple.wishes.length > 0 && (
          <Section title={`Ideas from ${us.name}`}>
            <Card padded={false}>{couple.wishes.map((i) => <IdeaLine key={i.id} idea={i} done={written.has(i.id)} />)}</Card>
          </Section>
        )}
        <Section title={couple.own.length ? 'Your own ideas' : undefined}>
          <Card padded={false}>
            {couple.own.map((i) => (
              <IdeaLine key={i.id} idea={i} done={written.has(i.id)} note={i.wish ? 'One you would love to open' : undefined} menu={i.by === us.me.id ? () => void removeIdea(i.id) : undefined} />
            ))}
            <ListRow title="Add an idea" leading={<span className="grid size-10 place-items-center rounded-control bg-surface-2"><Plus size={20} aria-hidden="true" /></span>} chevron={false} onClick={add} />
          </Card>
        </Section>
        {IDEA_GROUPS.map((g) => (
          <Section key={g.id} title={g.title} description={g.note}>
            <Card padded={false}>{g.ideas.map((i) => <IdeaLine key={i.id} idea={i} done={written.has(i.id)} />)}</Card>
          </Section>
        ))}
      </div>
      <AddIdea open={adding} onClose={() => setAdding(false)} us={us} />
    </Screen>
  );
}
