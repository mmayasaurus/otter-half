// The Yarn so far (spec 4.7): a paper slip from Dabble about what the other end got up to.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { Button, Card } from '@/core/ui';
import { NpcPortrait } from '@/kits/rpg-art-world';
import { rpgLinks } from '@/kits/rpg-save';
import { rpgSfx } from '@/kits/rpg-ui';
import { useGoTo } from './actions';
import type { RecapView } from './recap';
import { ASIDES, S, pickVariant, say } from './strings';

const GLYPH = {
  best: <><rect x="3" y="3" width="14" height="14" rx="3" /><path d="M7 7h.01M13 7h.01M10 10h.01M7 13h.01M13 13h.01" strokeWidth="2.6" /></>,
  setback: <><circle cx="10" cy="10" r="7" /><path d="M7.5 8h.01M12 7.5h.01M9 12.5h.01M12.5 12h.01" strokeWidth="2.4" /><path d="M16.4 6.8a2.6 2.6 0 0 1-3.2-3.2" /></>,
  fray: <><path d="M3 15c4 0 3-7 7-7s3 3 5 3" /><path d="M15 11l3-1.6M15 11l3 .6M15 11l2 2.4" /></>,
  level: <path d="M10 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.800 8.300l5-.7z" />,
} as const;

function Row({ glyph, children }: { glyph: keyof typeof GLYPH; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm leading-snug font-semibold">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="flex-none text-adventure-ink" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{GLYPH[glyph]}</svg>
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </li>
  );
}

export function RecapCard({ view, hasYarn, hasGear, onClose }: { view: RecapView; hasYarn: boolean; hasGear: boolean; onClose(): void }) {
  const goTo = useGoTo();
  useEffect(() => { rpgSfx.reveal(); }, []);
  const { best, setback, fray, kitbag, level } = view;
  return (
    <Card as="section" role="region" aria-label={S['recap.title']} className="hub-unroll" data-testid="hub-recap">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <NpcPortrait npcId="dabble" expression="pleased" size={48} decorative />
          <h2 className="font-display text-xl leading-tight font-semibold">{S['recap.title']}</h2>
        </div>
        <div className="flex flex-col gap-1.5 leading-relaxed">{view.lines.map((line) => <p key={line} className="wrap-anywhere">{line}</p>)}</div>
        {(best ?? setback ?? fray ?? level) !== undefined && (
          <ul className="flex flex-col gap-2 border-t border-dashed border-line-strong pt-3">
            {best && <Row glyph="best">{best}</Row>}
            {setback && <Row glyph="setback">{setback}</Row>}
            {fray && <Row glyph="fray">{fray}</Row>}
            {level !== undefined && <Row glyph="level">{say('recap.level', { n: level })}</Row>}
          </ul>
        )}
        {kitbag && (hasGear
          ? <Button size="sm" variant="secondary" icon="🎒" onClick={() => goTo(rpgLinks.gear())}>{S['recap.kitbag']}</Button>
          : <p className="text-sm font-semibold">{S['recap.kitbag']}</p>)}
        <p className="text-sm leading-snug text-ink-2 italic">{pickVariant(ASIDES, String(view.cursor))}</p>
        <div className="flex flex-wrap gap-2">
          {hasYarn && <Button className="flex-1" variant="secondary" onClick={() => goTo(rpgLinks.yarn())}>{S['recap.read']}</Button>}
          <Button className="flex-1" variant="secondary" onClick={() => { haptics.light(); onClose(); }}>{S['recap.close']}</Button>
        </div>
      </div>
    </Card>
  );
}
