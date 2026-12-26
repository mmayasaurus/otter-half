// /card/:promptId — one card by name: from the hearts, or from a line on the talk-later list (spec section 3.7).
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { EyeOff } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { DealNotice, allowedForMe, listPacks, loadPrompt, useReady } from '@/kits/us-prompt-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { COPY } from './copy';
import { SingleCard } from './RandomCard';
import { Gone } from './SessionScreen';
import { report, useHearts } from './store';

type Found = Prompt | 'loading' | 'missing' | 'offline';

export function CardView({ promptId }: { promptId: string }): ReactElement {
  const nav = useNav();
  const kept = useHearts().find((h) => h.promptId === promptId)?.prompt;
  const [loaded, setLoaded] = useState<Found>('loading');
  useReady([]);                                                // the dials and switches, which say whether I may look
  useEffect(() => {
    let live = true;
    loadPrompt(promptId).then((p) => live && setLoaded(p ?? 'missing'), (e: unknown) => {
      if (!live) return;
      report('fetching a card')(e);
      setLoaded('offline');
    });
    return () => {
      live = false;
    };
  }, [promptId]);
  const found: Found = kept ?? loaded;

  if (found === 'missing') return <Gone title={COPY.drifted} body={COPY.driftedBody} />;
  if (found === 'loading' || found === 'offline') {
    return <Screen title="One card"><DealNotice deal={{ status: 'loading', ...(found === 'offline' ? { offline: true as const } : {}) }} /></Screen>;
  }
  if (!allowedForMe(found)) {
    return (
      <Screen title="One card">
        <EmptyState icon={EyeOff} title={COPY.switchedOff} action={<Button onClick={nav.back}>Back</Button>} />
      </Screen>
    );
  }
  const deck = listPacks('deck').find((p) => p.id === found.pack);
  return <SingleCard title={deck?.title ?? 'One card'} card={found} seed={promptId} />;
}
