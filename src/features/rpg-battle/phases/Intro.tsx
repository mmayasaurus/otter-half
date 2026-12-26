import { useState, type JSX } from 'react';
import { Button, Card } from '@/core/ui';
import { LooseEnd, SnarlFigure } from '@/kits/rpg-art-world';
import type { ContentIndex, LooseEndDef, SnarlDef, Tempo } from '@/kits/rpg-engine';
import { CastCards } from '../parts/CastCards';
import type { SkyFact } from '../parts/InfoSheets';
import type { CastRow } from '../logic/packExtras';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface IntroProps {
  c: ContentIndex; line: string; rows: readonly CastRow[]; isNew(id: string): boolean; facts: readonly SkyFact[]; tempo: Tempo; partnerName: string; canFray: boolean;
  onReady(): void; onFray(): void;
}
/** Meet them, read the one rule that matters, start. */
export function Intro({ c, line, rows, isNew, facts, tempo, partnerName, canFray, onReady, onFray }: IntroProps): JSX.Element {
  const known = rows.every((r) => !isNew(r.defId));
  const [open, setOpen] = useState(!known);
  return (
    <PhaseBody label={say(T.menuWho)}>
      <p className="px-1 text-center font-display text-[1.0625rem] leading-snug text-balance">{line}</p>
      {!open && (
        <Card variant="flat" padded="sm">
          <div className="flex items-center gap-2">
            {rows.map((r) => {
              const def = c.get<LooseEndDef>('looseEnd', r.defId);
              return def ? <LooseEnd key={r.defId} defId={r.defId} family={def.family} tier={def.tier} art={def.art} name={r.name} mood="tangled" size={44} still />
                : <SnarlFigure key={r.defId} snarlId={c.get<SnarlDef>('snarl', r.defId)?.art ?? r.defId} phase={0} knots={[]} size={64} still name={r.name} />;
            })}
            <span className="min-w-0 flex-1 text-sm leading-snug font-semibold">{say(T.allKnown)}</span>
          </div>
          <Button block variant="ghost" size="sm" onClick={() => setOpen(true)}>{say(T.showCards)}</Button>
        </Card>
      )}
      {open && <CastCards rows={rows} c={c} isNew={isNew} />}
      {open && facts.map((f) => (
        <Card key={f.name} variant="outline" padded="sm"><p className="text-xs font-bold text-ink-2">{say(T.here)}</p><p className="font-display leading-tight font-semibold">{f.name}</p><p className="text-sm leading-snug">{f.text}</p></Card>
      ))}
      <PhaseFooter>
        {tempo === 'relay' ? (
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
              {canFray && <Button block variant="primary" onClick={onFray}>{say(T.withFray)}</Button>}
              <Button block variant="primary" onClick={onReady}>{say(T.ahead, { partner: partnerName })}</Button>
            </div>
            {canFray && <p className="text-center text-xs text-ink-2">{say(T.elsewhereNote)}</p>}
          </div>
        ) : <Button block size="lg" onClick={onReady}>{say(T.ready)}</Button>}
      </PhaseFooter>
    </PhaseBody>
  );
}
