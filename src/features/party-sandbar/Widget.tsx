// The home card (spec 3.7). Home is glanceable, so it never names a game that has something waiting.
import { useNav } from '@/core/nav';
import { dailySeed, rng } from '@/core/gamekit';
import { useMySetting, useToday } from '@/core/services';
import { PartyProviders, useAvailableGames } from '@/kits/party-play-kit';
import { HERE } from './links';
import { quickDips } from './model/games';
import { countWord } from './model/stack';
import { SandbarStoreProvider, useStack } from './store/store';
import { WIDGET } from './strings';

function Line() {
  const nav = useNav();
  const today = useToday();
  const { total } = useStack();
  const games = useAvailableGames();
  const [counts] = useMySetting<boolean>('party-sandbar.widgetCounts', true);
  const waiting = counts && total > 0;
  // Which dip comes first can depend on Tonight; the card settles for the everyday order.
  const dip = today ? quickDips(games, 'apart', rng(dailySeed('party-sandbar.dips')))[0] : undefined;
  const text = waiting ? WIDGET.waiting(countWord(total), total) : dip ? WIDGET.dip(dip.quick.label) : WIDGET.open;
  return (
    <button type="button" onClick={() => nav.open(HERE)} className="flex min-h-11 w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">{waiting ? '🫧' : dip ? dip.glyph : '🏖️'}</span>
      <span className="min-w-0 flex-1 font-bold leading-snug text-ink">{text}</span>
    </button>
  );
}

export default function Widget() {
  return <PartyProviders moduleId={HERE}><SandbarStoreProvider><Line /></SandbarStoreProvider></PartyProviders>;
}
