// The wall of starred answers (spec 3.7).
import { useState } from 'react';
import { Check, Megaphone, StarOff } from 'lucide-react';
import { sfx } from '@/core/fx';
import type { Doc } from '@/core/sdk';
import { usePartner } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, IconButton, Screen, Skeleton, formatDay, toast } from '@/core/ui';
import { LetterTile, OwnerBadge, useOwnerStyle } from '@/kits/word-play-kit';
import { t } from '../data/strings';
import { postKeeper, removeStar, useStars } from '../store';
import type { StarDoc } from '../types';

const PAGE = 30;

function Keeper({ star }: { star: Doc<StarDoc> }) {
  const styleOf = useOwnerStyle();
  const partner = usePartner();
  const [busy, setBusy] = useState(false);
  const { answer, catText, letter, author, at, posted } = star.data;
  const post = async () => {
    if (busy) return;
    setBusy(true);
    await postKeeper(star);
    sfx.play('success');
    toast(t('keeper.posted'), { icon: '⭐' });
    setBusy(false);
  };
  return (
    <Card as="article">
      <div className="flex items-start gap-3">
        <LetterTile letter={letter} size="sm" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl leading-tight font-bold wrap-anywhere text-ink">{answer}</h2>
          <p className="mt-0.5 text-ink-2">{catText}</p>
        </div>
        <IconButton label={`Take ${answer} off the wall`} icon={StarOff} onClick={() => removeStar(star.id)} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm text-ink-2"><OwnerBadge owner={author} size="xs" />{styleOf(author).name} · {formatDay(at)}</span>
        {posted ? <Badge icon={Check} tone="good">{t('keeper.posted')}</Badge>
          : partner && <Button size="sm" variant="secondary" icon={Megaphone} loading={busy} onClick={() => void post()}>{t('btn.post')}</Button>}
      </div>
    </Card>
  );
}

export function Keepers() {
  const { stars, loading } = useStars();
  const [limit, setLimit] = useState(PAGE);
  return (
    <Screen title="Keepers" subtitle="Too good to throw back">
      <div className="mx-auto flex max-w-lg flex-col gap-3">
        {loading ? <Skeleton lines={5} /> : stars.length === 0
          ? <EmptyState icon="⭐" title={t('empty.keepers.title')} body={t('empty.keepers.body')} />
          : stars.slice(0, limit).map((star) => <Keeper key={star.id} star={star} />)}
        {stars.length > limit && <Button variant="ghost" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}
      </div>
    </Screen>
  );
}
