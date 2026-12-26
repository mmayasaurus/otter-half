// The doors along the harbor (spec 3.3). A door exists once its module does and the story has reached it.
import { Card } from '@/core/ui';
import { rpgLinks } from '@/kits/rpg-save';
import { useGoTo } from './actions';
import type { Tile } from './derive';
import { S } from './strings';
import type { TileId } from './strings';

const LINK: Record<TileId, () => string> = {
  'rpg-hero': () => rpgLinks.hero(), 'rpg-gear': () => rpgLinks.gear(), 'rpg-chronicle': () => rpgLinks.yarn(), 'rpg-lodge': () => rpgLinks.lodge(),
  'rpg-quests': rpgLinks.slate, 'rpg-fishing': rpgLinks.fishing, 'rpg-galley': rpgLinks.galley,
};

export function Tiles({ tiles, onKnown }: { tiles: Tile[]; onKnown(id: TileId): void }) {
  const goTo = useGoTo();
  if (tiles.length === 0) return null;
  return (
    <section aria-label={S['home.tiles']} className="flex flex-col gap-2.5">
      <h2 className="font-display text-lg leading-tight font-semibold">{S['home.tiles']}</h2>
      <div className="hub-tiles">
        {tiles.map((t) => (
          <div key={t.id} className={t.fresh ? 'hub-pop' : undefined}>
            <Card
              padded="sm" className="h-full min-h-18 w-full"
              onClick={() => { if (t.fresh) onKnown(t.id); goTo(LINK[t.id]()); }}
            >
              <span className="flex items-center gap-2.5">
                <span aria-hidden="true" className="text-2xl leading-none">{t.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-display text-base leading-tight font-semibold">
                    {t.title}
                    {(t.fresh || t.learn) && <span className="size-2.5 flex-none rounded-full bg-accent" data-testid={`dot-${t.id}`} />}
                    {t.fresh && <span className="oh-sr">, {S['tile.new']}</span>}
                    {t.learn && <span className="oh-sr">, {S['tile.learn']}</span>}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-ink-2">{t.tagline}</span>
                </span>
              </span>
            </Card>
          </div>
        ))}
      </div>
    </section>
  );
}
