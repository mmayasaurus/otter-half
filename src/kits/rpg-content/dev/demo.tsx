// The words and offers of the Adventure as a phone gets them: the real loader, the real chunks, the generated sentences.
import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, EmptyState, Screen, Section, Select, Skeleton, Stack, UiRoot } from '@/core/ui';
import type { CallingDef, CallingId, ContentIndex, FamilyDef, Id, LooseEndDef, SkillDef } from '@/kits/rpg-engine';
import {
  altText, behaviorRules, defaultLoadout, explainSkill, fingerprint, loadCore, loadingLine, manifest, offerKnacks, spliceName, useContent,
} from '../index';

const choices = (defs: { id: Id; name: string }[]) => defs.map((d) => ({ value: d.id, label: d.name }));

function LooseEnd({ c }: { c: ContentIndex }): ReactNode {
  const all = c.all('looseEnd') as LooseEndDef[];
  const [id, setId] = useState<Id>(all[0]!.id);
  const e = all.find((x) => x.id === id) ?? all[0]!;
  const does = behaviorRules(c.get<FamilyDef>('family', e.family)!.behavior);
  return (
    <Section title="A Loose End">
      <Card>
        <Stack gap={3}>
          <Select label="Which one" options={choices(all)} value={e.id} onChange={setId} />
          <p className="text-ink-2">{altText(c, 'looseEnd', e.id)}</p>
          <ol aria-label="Rule card" className="list-decimal space-y-1 pl-5">
            {e.ai.map((_, i) => <li key={i}>{c.line(`card-${e.id}-${i}`)}</li>)}
          </ol>
          <p className="text-sm text-ink-2">{`${does.rule} ${does.answer}`}</p>
        </Stack>
      </Card>
    </Section>
  );
}

function Pair({ c }: { c: ContentIndex }): ReactNode {
  const callings = c.all('calling') as CallingDef[];
  const [one, setOne] = useState<CallingId>('weatherhand');
  const [two, setTwo] = useState<CallingId>('kelpwright');
  const knacks = [1, 2, 3].map((tier) => offerKnacks(c, one, two, tier as 1 | 2 | 3, 'bench'));
  return (
    <Section title="A pair">
      <Card>
        <Stack gap={3}>
          <Select label="Opens" options={choices(callings)} value={one} onChange={(v) => setOne(v as CallingId)} />
          <Select label="Finishes" options={choices(callings)} value={two} onChange={(v) => setTwo(v as CallingId)} />
          <p className="font-display text-xl" data-testid="splice">{spliceName(c, one, two)}</p>
          <ul aria-label="Knacks on offer" className="space-y-1 text-sm">
            {knacks.map((offer, i) => <li key={i}>{`Tier ${i + 1}: ${offer.map((k) => c.get<{ id: Id; name: string }>('knack', k)?.name).join(', ')}`}</li>)}
          </ul>
        </Stack>
      </Card>
      <ul aria-label="First moves" className="mt-3 space-y-3">
        {defaultLoadout(c, one, 1).map((id) => (
          <li key={id}>
            <Card padded="sm">
              <p className="font-bold">{c.get<SkillDef>('skill', id)?.name}</p>
              {explainSkill(c, id).map((s) => <p key={s} className="text-sm text-ink-2">{s}</p>)}
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function App(): ReactNode {
  const [chapter, setChapter] = useState('');
  const { index, status, reason, missing, retry } = useContent(chapter ? [chapter] : undefined);
  const [print, setPrint] = useState('');
  useEffect(() => { if (index) void loadCore().then((core) => setPrint(fingerprint(core, 'all'))); }, [index]);
  return (
    <Screen title="Content bench" subtitle="What the Adventure is made of" back={false} tone="adventure">
      <Select
        label="Chapter" value={chapter} onChange={setChapter}
        options={[{ value: '', label: 'The core alone' }, ...manifest.chapters.map((x) => ({ value: x.id, label: x.title, disabled: !x.available }))]}
      />
      <p className="mt-2 text-sm text-ink-2" data-testid="status" data-status={status} data-reason={reason ?? ''} data-print={print}>
        {status === 'ready' ? `Ready. ${index!.all('looseEnd').length} Loose Ends.` : status === 'loading' ? loadingLine(chapter) : `Missing: ${missing?.join(', ') || 'the core'}.`}
      </p>
      {status === 'loading' && <Skeleton variant="text" lines={4} className="mt-6" />}
      {status === 'missing' && (
        <EmptyState
          icon="🧵" title={reason === 'offline' ? 'The words have not arrived' : 'Not in this build'}
          body={reason === 'offline' ? 'This phone is offline. Try again when it is back.' : undefined} action={<Button onClick={retry}>Try again</Button>}
        />
      )}
      {index && <><LooseEnd c={index} /><Pair c={index} /></>}
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><UiRoot /><App /></StrictMode>);
