// The gift card as my partner will see it, with every part of it editable (spec 3.10, 3.11).
import type { ReactElement } from 'react';
import { Card, Switch, TextArea, TextField, formatDate } from '@/core/ui';
import { THOUGHT_MAX, TITLE_MAX } from '../constants';
import { THOUGHT_PROMPTS } from '../content/prompts';
import { COPY } from '../copy';
import { usePick } from '../hooks';
import type { LocalDay } from '../types';
import { PhotoField, type PhotoChoice } from './common';

export type GiftFields = { title: string; thought: string; withOcc: boolean };
export function GiftForm({ value, onChange, occasion, day, photo, onPhoto, failed }: {
  value: GiftFields;
  onChange(patch: Partial<GiftFields>): void;
  occasion: { title: string; emoji?: string } | null;
  day: LocalDay;
  photo: PhotoChoice;
  onPhoto(p: PhotoChoice): void;
  failed: boolean;
}): ReactElement {
  const prompt = usePick(THOUGHT_PROMPTS);
  return (
    <Card tone="accent" className="flex flex-col gap-4" data-preview>
      <TextField label="What it was" value={value.title} maxLength={TITLE_MAX} onChange={(title) => onChange({ title })} />
      <p className="nums -mt-2 text-sm font-bold text-ink-2">{value.withOcc && occasion ? `${occasion.emoji ?? ''} ${occasion.title} · ` : ''}{formatDate(day)}</p>
      <TextArea label="The thought behind it" optional value={value.thought} maxLength={THOUGHT_MAX} minRows={3} placeholder={prompt} onChange={(thought) => onChange({ thought })} />
      {occasion && <Switch label={`Say it was for ${occasion.title}`} value={value.withOcc} onChange={(withOcc) => onChange({ withOcc })} />}
      <PhotoField label="Add a photo" value={photo} onChange={onPhoto} error={failed ? COPY.photo.failed : undefined} />
    </Card>
  );
}
