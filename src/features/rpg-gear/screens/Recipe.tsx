import { useMemo, useState } from 'react';
import { Gift, Hammer } from 'lucide-react';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { newId } from '@/core/sdk';
import { Button, Card, Dialog, EmptyState, toast } from '@/core/ui';
import { mintItem } from '@/kits/rpg-engine';
import { MaterialIcon } from '@/kits/rpg-art';
import { rpg, useCodex } from '@/kits/rpg-save';
import { ItemCard, useRpgUiPrefs } from '@/kits/rpg-ui';
import { firstTry, useChanges } from '../actions';
import { COPY, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { orderedCounts, traitChance, viewItem, workbenchRecipes } from '../logic/adapt';
import type { ItemView, RecipeView } from '../logic/adapt';
import { affordable, craftSeed, isKnown } from '../logic/craft';
import { CostChips, Heading } from '../parts/bits';
import { Frame } from '../parts/Frame';
import { GiftSheet } from '../parts/GiftSheet';
import { NeedsBench } from '../parts/MendSheet';
import { announcement, Unwrapped } from '../parts/UnwrapDialog';
import { Unwrap } from '../parts/Unwrap';
import { useAllFlags } from '../parts/useAllFlags';
import { wearIt } from '../parts/useWear';

/** The new thing under its cloth, then the usual choices. */
function MadeDialog({ uid, onClose, onGift }: { uid: string | null; onClose(): void; onGift(v: ItemView): void }) {
  const g = useGear();
  const { quickReveals } = useRpgUiPrefs();
  const { busy, run } = useChanges();
  const [pulled, setPulled] = useState(false);
  const [wornNow, setWornNow] = useState<ItemView>();
  const [was, setWas] = useState(uid);
  if (uid !== was) { setWas(uid); if (uid) { setPulled(false); setWornNow(undefined); } }
  useHold(uid !== null);
  // the answer can be here a moment before the item is
  const item = g.mine.items.find((i) => i.uid === (uid ?? was));
  const v = item && viewItem(item, g.c);
  const begin = (): void => {
    if (!v) return;
    const now = v.slot ? g.mine.worn[v.slot] : undefined;
    setWornNow(now && viewItem(now, g.c));
    g.markSeen([v.item.uid]);
  };
  const wear = async (): Promise<void> => { if (v && await wearIt(v, run)) onClose(); };
  return (
    <Dialog
      open={uid !== null && v !== undefined} onClose={onClose} title={COPY.madeTitle} tone="adventure" dismissible={busy === null}
      actions={pulled && v && (
        <>
          <Button variant="ghost" icon={Gift} disabled={busy !== null || !g.online} onClick={() => onGift(v)}>{COPY.wrap}</Button>
          <Button variant="secondary" disabled={busy !== null} onClick={onClose}>{COPY.intoBag}</Button>
          <Button loading={busy === 'wear'} disabled={!g.online} onClick={() => void wear()}>{COPY.wearIt}</Button>
        </>
      )}
    >
      {v && !pulled && uid && (
        <Unwrap key={uid} view={v} paper={{ look: 'cloth' }} tag={COPY.madeUnder} action={COPY.pullCloth} auto={quickReveals} onStart={begin} onOpened={() => setPulled(true)} />
      )}
      {v && pulled && <Unwrapped view={v} worn={wornNow} spoken={announcement(v, g)} />}
    </Dialog>
  );
}

function Page({ recipe: r }: { recipe: RecipeView }) {
  const g = useGear();
  const nav = useNav();
  const { busy, run } = useChanges();
  const made = useCodex('recipe');
  // one key until it works: a second try after a lost answer gets the first result and pays nothing more
  const [key, setKey] = useState(newId);
  const [shakes, setShakes] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [gift, setGift] = useState<{ v: ItemView; open: boolean }>();
  const { me, level, c, seed } = g;
  const preview = useMemo(() => {
    const { traitId: _surprise, ...plain } = craftSeed(r, { level, seed, key: 'preview', me, c });
    return viewItem(mintItem(plain, { uid: 'preview', ownerId: me, foundBy: me, foundAt: 0 }), c);
  }, [r, level, seed, me, c]);
  const chance = traitChance(r.rarity, c);
  const low = r.stationLevel > g.workbench;

  const make = async (): Promise<void> => {
    const short = (): void => { setShakes((n) => n + 1); sfx.play('fail'); toast(COPY.notEnough, { key: 'rpg-gear.short' }); };
    if (!affordable(r.cost, g.mine.stock)) { short(); return; }
    const got = await run('make', () => rpg.exchange({ key, cost: r.cost, bundle: { items: [craftSeed(r, { level, seed, key, me, c })] }, to: 'me' }));
    if (got === undefined) return;
    if (got === null) { short(); return; }
    setKey(newId());
    sfx.play('place');
    haptics.medium();
    firstTry();
    setResult(got.items[me]?.[0] ?? null);
    // only the stamp hangs on this; the thing itself is in the bag
    void run('note', () => rpg.discover('recipe', r.id));
  };

  return (
    <Frame
      title={COPY.recipeTitle}
      footer={low ? <NeedsBench level={r.stationLevel} /> : <Button block icon={Hammer} loading={busy === 'make'} disabled={!g.online || busy !== null} onClick={() => void make()}>{COPY.makeIt}</Button>}
    >
      <div className="flex flex-col gap-5 pb-4" data-testid="recipe">
        <div className="flex flex-col gap-1.5">
          <ItemCard item={preview.item} base={preview.base} statValue={preview.stat} ownerLine={say(COPY.atYourLevel, { n: level })} />
          {made[r.id] && <p><span className="gear-stampmark">{COPY.made}</span></p>}
        </div>
        <section className="flex flex-col gap-2.5">
          <Heading>{COPY.goesIn}</Heading>
          <CostChips key={shakes} cost={r.cost} stock={g.mine.stock} c={c} shaking={shakes > 0} />
          <Card padded={false}>
            <ul>
              {orderedCounts(r.cost, c).map(({ view }) => (
                <li key={view.id} className="flex items-start gap-3 px-3 py-2.5 not-first:border-t not-first:border-line">
                  <MaterialIcon id={view.id} size={32} />
                  <p className="min-w-0 flex-1 text-sm leading-snug"><strong className="block text-base">{view.name}</strong><span className="text-ink-2">{view.desc}</span></p>
                </li>
              ))}
            </ul>
          </Card>
        </section>
        <section className="flex flex-col gap-2">
          <Heading>{COPY.possibleTraits}</Heading>
          <p className="px-1 leading-snug">{!r.traits.length || chance <= 0 ? COPY.oddsNone : chance >= 100 ? COPY.oddsAll : COPY.oddsThird}</p>
          {chance > 0 && r.traits.map((t) => (
            <p key={t.name} className="rounded-control bg-surface-2 px-3.5 py-2.5 text-sm leading-snug"><strong className="block">{t.name}</strong><span className="text-ink-2">{t.desc}</span></p>
          ))}
        </section>
      </div>
      <MadeDialog uid={result} onClose={() => { setResult(null); nav.go('/bench', { replace: true }); }} onGift={(v) => { setResult(null); setGift({ v, open: true }); }} />
      {gift && <GiftSheet key={gift.v.item.uid} open={gift.open} item={gift.v.item} onClose={() => setGift({ ...gift, open: false })} />}
    </Frame>
  );
}

export default function Recipe({ recipeId }: { recipeId: string }) {
  const g = useGear();
  const nav = useNav();
  const flags = useAllFlags();
  const recipe = useMemo(() => workbenchRecipes(g.c).find((r) => r.id === recipeId), [g.c, recipeId]);
  if (recipe && isKnown(recipe, flags)) return <Page recipe={recipe} />;
  return (
    <Frame title={COPY.recipeTitle} back="/bench">
      <EmptyState icon="📜" title={recipe ? COPY.silhouette : COPY.recipeGone} action={<Button onClick={() => nav.go('/bench', { replace: true })}>{COPY.recipeBack}</Button>} />
    </Frame>
  );
}
