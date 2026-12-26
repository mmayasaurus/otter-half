// Which otter somebody pointed at, drawn as that otter with the name underneath: the same words on both phones.
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { OtterMood, Who as Person } from '@/kits/party-stage-kit';
import type { Who } from '../logic/types';
import { nameOfPick } from '../logic/who';
import { ShellGlyph } from './glyphs';

export function WhoPick(p: { who: Who; people: readonly [Person, Person]; mood?: (id: string) => OtterMood }) {
  const shown = p.who === 'both' ? p.people : p.people.filter((x) => x.id === p.who);
  return (
    <div className="flex flex-col items-center gap-1.5 pt-1 text-center">
      <span aria-hidden="true" className="flex h-13 items-center justify-center">
        {shown.length > 0
          ? shown.map((x, i) => <span key={x.id} className={i > 0 ? '-ml-2.5' : ''}><PartnerOtter who={x} size={48} silent mood={p.mood?.(x.id)} /></span>)
          : <ShellGlyph full={false} size={44} className="text-ink-3" />}
      </span>
      <p className="max-w-full font-display text-[1.25rem] font-semibold leading-tight [overflow-wrap:anywhere]">{nameOfPick(p.who, p.people)}</p>
    </div>
  );
}
