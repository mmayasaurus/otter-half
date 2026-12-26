import { memo, type JSX } from 'react';
import { Button, Card } from '@/core/ui';
import { FUR_PALETTES, HeroFigure, HeroPortrait, KIN, normalizeLook, pairContrast, suggestTrimSwap, TRIM_SWATCHES, withKin, withPalette } from '@/kits/rpg-art';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { say, WIZARD } from '../content/copy';
import { Tick, Tiles, onRadioKeys, tabStop } from './Tiles';

const titled = (id: Id): string => {
  const w = id.split('-').at(-1) ?? id;
  return w[0]!.toUpperCase() + w.slice(1);
};
const Head = memo(HeroPortrait);
const Whole = memo(HeroFigure);

interface PartProps { look: HeroLook; onLook(look: HeroLook): void }

const ROWS = [['ears', 'ears', 'Ears'], ['tail', 'tails', 'Tail'], ['face', 'faces', 'Face'], ['markings', 'markings', 'Markings']] as const;

export function KinRow({ look, onLook }: PartProps): JSX.Element {
  const kin = KIN.filter((k) => k.available);
  const now = kin.find((k) => k.id === look.kin);
  return (
    <div>
      <Tiles
        label="Kin" value={now?.id} onPick={(id) => { if (id !== look.kin) onLook(withKin(look, id)); }}
        items={kin.map((k) => ({ value: k.id, label: titled(k.name), node: <Head look={withKin(look, k.id)} size={64} /> }))}
      />
      {now && <p className="mt-1 text-sm text-ink-2">{now.blurb}</p>}
    </div>
  );
}

export function PartRows({ look, onLook }: PartProps): JSX.Element {
  const kin = KIN.find((k) => k.id === look.kin) ?? KIN[0]!;
  return (
    <>
      {ROWS.map(([field, list, title]) => (kin[list].length < 2 ? null : (
        <div key={field}>
          <h3 className="mb-0.5 font-display text-base font-semibold">{title}</h3>
          <Tiles
            label={title} value={look[field]} onPick={(id) => { if (id !== look[field]) onLook({ ...look, [field]: id }); }}
            items={kin[list].map((id) => {
              const worn = { ...look, [field]: id };
              return { value: id, label: titled(id), node: field === 'tail' ? <Whole look={worn} size={60} facing="left" animate={false} /> : <Head look={worn} size={56} /> };
            })}
          />
        </div>
      )))}
    </>
  );
}

export function ColorRows({ look, onLook }: PartProps): JSX.Element {
  const fur = FUR_PALETTES.find((f) => f.main === look.palette.main && f.id === look.fur)?.id;
  const trims = TRIM_SWATCHES.map((t) => t.toUpperCase());
  const trim = look.palette.trim.toUpperCase();
  return (
    <>
      <div>
        <h3 className="mb-0.5 font-display text-base font-semibold">Colors</h3>
        <Tiles
          label="Colors" value={fur} onPick={(id) => onLook(withPalette(look, id))}
          items={FUR_PALETTES.map((f) => ({ value: f.id, label: f.name, node: <Head look={withPalette(look, f.id)} size={56} /> }))}
        />
      </div>
      <div>
        <h3 className="mb-1 font-display text-base font-semibold">Trim</h3>
        <div role="radiogroup" aria-label="Trim" onKeyDown={onRadioKeys} className="grid max-w-md grid-cols-8 justify-items-center">
          {trims.map((t, i) => (
            <button
              key={t} type="button" role="radio" aria-checked={t === trim} aria-label={`Trim: ${TRIM_NAMES[i] ?? i + 1}`} tabIndex={tabStop(t === trim, !trims.includes(trim), i)}
              onClick={() => onLook(normalizeLook({ ...look, palette: { ...look.palette, trim: t } }))}
              className="relative grid size-11 place-items-center transition-transform active:scale-90"
            >
              <span className="size-8 rounded-full border-2 border-surface shadow-card outline-2 outline-line-strong data-on:outline-[3px] data-on:outline-primary" data-on={t === trim || undefined} style={{ background: t }} />
              {t === trim && <Tick className="absolute top-0 right-0 size-4" />}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
const TRIM_NAMES = ['Harbor teal', 'Brick', 'Marigold', 'Plum', 'Bottle green', 'Brass', 'Mulberry', 'Sailcloth'];

/** Shown to whoever is editing, while two Tenders are hard to tell apart. */
export function TrimOffer({ look, theirs, kept, onLook, onKeep }: PartProps & { theirs: HeroLook | undefined; kept: boolean; onKeep(): void }): JSX.Element | null {
  if (!theirs || kept || pairContrast(look, theirs).ok) return null;
  const swap = suggestTrimSwap(look, theirs);
  return (
    <Card tone="shell" padded="sm" role="status">
      <div className="flex items-center gap-3">
        <Head look={look} size={44} />
        <p className="min-w-0 flex-1 text-sm">{say(WIZARD.trimOffer)}</p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {swap && <Button size="sm" onClick={() => onLook(swap)}>{say(WIZARD.trimSwap)}</Button>}
        <Button size="sm" variant="ghost" onClick={onKeep}>{say(WIZARD.trimKeep)}</Button>
      </div>
    </Card>
  );
}
