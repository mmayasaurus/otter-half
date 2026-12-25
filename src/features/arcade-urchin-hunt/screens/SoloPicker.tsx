// /solo: three sizes, my best time in each, and the pool I left half open.
import { useState } from 'react';
import { useDoc, useMe } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, Screen, Sheet, Stack, formatDuration } from '@/core/ui';
import { SIZE_BLURBS } from '../content/copy';
import { RECORDS, soloRecordId, type RecordDoc } from '../data/docs';
import { useSoloSave } from '../data/useSoloSave';
import { POOL_SIZES, SIZE_NAMES, SPECS, type PoolSize } from '../logic/spec';
import { SizeArt } from '../ui/SizeArt';

function SizeCard({ size }: { size: PoolSize }) {
  const nav = useNav();
  const me = useMe();
  const { data } = useDoc<RecordDoc>(RECORDS, soloRecordId(me.id, size));
  const { save, drop } = useSoloSave(`free-${size}`);
  const [asking, setAsking] = useState(false);
  const spec = SPECS[size];
  const play = (): void => nav.go(`/solo/${size}`);
  return (
    <>
      <Card onClick={() => (save ? setAsking(true) : play())} data-testid={`uh-size-${size}`}>
        <div className="flex items-center gap-4">
          <SizeArt size={size} />
          <div className="min-w-0 flex-1 text-left">
            <p className="flex flex-wrap items-center gap-2 font-display text-xl">{SIZE_NAMES[size]}{save && <Badge tone="accent">Continue</Badge>}</p>
            <p className="text-sm text-ink-2">{spec.cols} × {spec.rows} · {spec.urchins} urchins</p>
            <p className="text-sm text-ink-2">{SIZE_BLURBS[size]}</p>
          </div>
          <div className="flex-none text-right">
            <p className="text-xs font-bold text-ink-2">Best</p>
            <p className="font-display text-lg nums">{typeof data?.ms === 'number' ? formatDuration(data.ms, 'clock', 'floor') : '—'}</p>
          </div>
        </div>
      </Card>
      <Sheet open={asking} onClose={() => setAsking(false)} title={`Continue your ${SIZE_NAMES[size]}?`} description="It is just as you left it, clock and all.">
        <Stack gap={2}>
          <Button block size="lg" onClick={() => { setAsking(false); play(); }}>Continue</Button>
          <Button block variant="secondary" onClick={() => { setAsking(false); drop(); play(); }}>Start fresh</Button>
        </Stack>
      </Sheet>
    </>
  );
}

export function SoloPicker() {
  const nav = useNav();
  return (
    <Screen title="Solo pool" subtitle="A quiet pool of your own" back={() => nav.go('/', { replace: true })} tone="play">
      <Stack gap={3}>
        {POOL_SIZES.map((size) => <SizeCard key={size} size={size} />)}
        <p className="px-2 text-center text-sm text-ink-2">Every pool can be finished by reasoning alone. No guesses, promise.</p>
      </Stack>
    </Screen>
  );
}
