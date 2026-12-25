// What each call means between the two of us (spec 3.7). Shared; the last one to write wins.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { useMe } from '@/core/sdk';
import { Card, Chip, IconButton, Screen, TextField } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { OTTER_CALLS, Otter, OtterReaction } from '@/kits/pet-otter-kit';
import { saveMeaning } from '../act/chirp';
import { MEANING_IDEAS } from '../content/meanings';
import { S } from '../content/strings';
import { useMeanings } from '../data';
import { MEANING_MAX } from '../limits';
import { defaultLabel, isCall } from '../logic/chirps';
import { textLength } from '../logic/text';
import type { OtterCall } from '../types';
import { CallGlyph } from '../ui/CallGlyph';
import { useQuery } from '../ui/useQuery';

export function MeaningsScreen(): ReactNode {
  const me = useMe();
  const meanings = useMeanings();
  const asked = useQuery().get('call');
  const [cove] = useCoveSettings();
  const [playing, setPlaying] = useState<{ call: OtterCall; n: number } | null>(null);
  return (
    <Screen title={S.meanings.title}>
      <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 flex items-center gap-3 border-b border-line bg-bg px-4 py-2">
        <span className="shrink-0">
          {playing
            ? <OtterReaction key={playing.n} memberId={me.id} call={playing.call} size={76} silent={cove.quietCalls} onDone={() => setPlaying(null)} />
            : <Otter memberId={me.id} pose="float" size={76} />}
        </span>
        <p className="text-sm text-ink-2">{S.meanings.lead}</p>
      </div>
      <div className="flex flex-col gap-3">
        {OTTER_CALLS.map(({ id }) => (
          <MeaningRow key={id} call={id} saved={meanings.get(id)?.text ?? ''} asked={isCall(asked) && asked === id} meId={me.id}
            onPlay={() => setPlaying((p) => ({ call: id, n: (p?.n ?? 0) + 1 }))} />
        ))}
        <p className="py-2 text-center text-sm text-ink-2">{S.meanings.foot}</p>
      </div>
    </Screen>
  );
}

function MeaningRow({ call, saved, asked, meId, onPlay }: { call: OtterCall; saved: string; asked: boolean; meId: string; onPlay(): void }): ReactNode {
  const row = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;
  const latest = useRef<string | null>(null);
  latest.current = draft;
  useEffect(() => {
    if (!asked) return;
    row.current?.scrollIntoView({ block: 'center' });
    row.current?.querySelector('input')?.focus({ preventScroll: true });
  }, [asked]);
  const save = (text: string): void => {
    saveMeaning(call, text, meId).catch((e: unknown) => console.warn('pet-pockets: meaning', e));
    setDraft(null);
  };
  // Leaving with the back gesture never blurs the field, so what was typed is saved here.
  useEffect(() => () => {
    if (latest.current !== null) saveMeaning(call, latest.current, meId).catch((e: unknown) => console.warn('pet-pockets: meaning', e));
  }, [call, meId]);
  return (
    <Card padded="sm">
      <div ref={row} data-row={call}>
        <div className="flex items-center gap-2 pl-1">
          <span className="text-tone"><CallGlyph call={call} /></span>
          <h2 className="flex-1 text-lg capitalize">{call}</h2>
          <IconButton label={S.meanings.play(call)} icon={Volume2} onClick={onPlay} />
        </div>
        <TextField label={S.meanings.field(call)} hideLabel placeholder={defaultLabel(call)} value={value} enterKeyHint="done"
          hint={textLength(value) >= MEANING_MAX ? S.meanings.full : undefined}
          onChange={(t) => setDraft([...t].slice(0, MEANING_MAX).join(''))} onBlur={() => { if (draft !== null) save(draft); }}
          onSubmit={(t) => { save(t); row.current?.querySelector('input')?.blur(); }} />
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={S.meanings.ideas(call)}>
          {MEANING_IDEAS[call].map((idea) => <Chip key={idea} size="sm" selected={saved === idea} onClick={() => save(idea)}>{idea}</Chip>)}
        </div>
      </div>
    </Card>
  );
}
