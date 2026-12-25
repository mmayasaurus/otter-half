// The smallest real feature: a counter both phones add to, and a tiny shared list.
import { useState, type FormEvent } from 'react';
import { db, useCollection, useDoc, useMembers } from '@/core/sdk';
import { Button, Card, EmptyState, ListRow, Screen, Section, TextField } from '@/core/ui';
import { NOTE_MAX, cleanNote, pileLine } from './logic';

// Collections are always named <module-id>.<name>.
const PILE = 'meta-harness-demo.pile';
const NOTES = 'meta-harness-demo.notes';

interface Pile {
  count: number;
}
interface Note {
  text: string;
}

export default function App() {
  const { data: pile } = useDoc<Pile>(PILE, 'shared');
  const { docs: notes, loading } = useCollection<Note>(NOTES);
  const members = useMembers(); // me first; only me until the partner has joined
  const [draft, setDraft] = useState('');
  const count = pile?.count ?? 0;
  const note = cleanNote(draft);

  const addPebble = () => {
    // An atomic increment: when both partners tap at the same moment, both taps count.
    void db.inc(PILE, 'shared', 'count', 1);
  };
  const addNote = (event: FormEvent) => {
    event.preventDefault();
    if (!note) return;
    void db.add<Note>(NOTES, { text: note }); // one small document per item, never one big array
    setDraft('');
  };

  return (
    <Screen
      title="Pebble Pile"
      subtitle="The smallest real feature"
      footer={
        <Button block onClick={addPebble}>
          Add a pebble
        </Button>
      }
    >
      <Card className="text-center">
        <output aria-label="Pebbles" className="block font-display text-6xl font-semibold text-ink">
          {count}
        </output>
        <p className="mt-1 text-ink-2">{pileLine(count)}</p>
      </Card>

      <Section title="Pebble notes" className="mt-6">
        <form onSubmit={addNote} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <TextField label="Note" value={draft} onChange={setDraft} maxLength={NOTE_MAX} placeholder="Flat, grey, very skimmable" />
          </div>
          <Button type="submit" variant="secondary" disabled={!note}>
            Add
          </Button>
        </form>
        {notes.length > 0 ? (
          <Card padded={false} className="mt-3">
            <ul aria-label="Notes">
              {notes.map((doc) => {
                const author = members.find((m) => m.id === doc.createdBy);
                return (
                  <li key={doc.id}>
                    <ListRow leading="🪨" title={doc.data.text} subtitle={author ? `from ${author.name}` : undefined} clamp={false} />
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          !loading && <EmptyState icon="🪨" title="No notes yet" body="Leave one — it shows up on both phones." />
        )}
      </Section>
    </Screen>
  );
}
