import { go, link } from '@/core/nav';
import { useDoc, useMe } from '@/core/sdk';
import { Badge, Button } from '@/core/ui';
import type { SeenDoc } from './derive';
import { useRecap } from './Home';
import { useHub } from './input';
import { SEEN } from './seen';
import { say } from './strings';

/** Reads only: it never moves the recap along and never does the thing itself, it opens the hub. */
export default function WidgetBody() {
  const hub = useHub();
  const { data: seen } = useDoc<SeenDoc>(SEEN, useMe().id);
  const { view } = useRecap(hub, seen?.recapAt ?? Number.MAX_SAFE_INTEGER, seen?.level ?? hub.party.level);
  if (!hub.campaign) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Badge tone="shell"><span className="nums whitespace-nowrap">{say('home.level', { n: hub.party.level })}</span></Badge>
        <span className="line-clamp-2 min-w-0 flex-1 leading-tight font-semibold">{hub.chapter.subtitle}</span>
      </div>
      {view?.lines[0] && <p className="line-clamp-2 text-sm leading-snug text-ink-2">{view.lines[0]}</p>}
      <Button block variant="secondary" onClick={() => go(link('rpg-hub'))}><span className="line-clamp-2 leading-tight text-balance whitespace-normal">{hub.resolved.primary.label}</span></Button>
    </div>
  );
}
