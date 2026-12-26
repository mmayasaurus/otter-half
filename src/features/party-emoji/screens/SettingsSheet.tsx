import { usePartner } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Section, Sheet, Switch } from '@/core/ui';
import { ComfortPanel } from '@/kits/party-deck-kit';
import { BUDGET, KEY, MIN_EMOJI, TITLE, TRIES } from '../config';

export type SheetId = 'how' | 'comfort' | 'settings';

const HOW: readonly { art: string; text: string }[] = [
  { art: '🤫➡️😱', text: `Pick a phrase and spell it with ${MIN_EMOJI} to ${BUDGET[3]} emoji. Harder phrases are worth more, and a few emoji are off the table.` },
  { art: '💭➖➖', text: `The other one gets the blanks and ${['no', 'one', 'two', 'three'][TRIES]} tries. Words that are in there stay. After a miss a spare may pop out.` },
  { art: '🐚🐚🐚', text: 'A solved glyph adds points and one more to your run, for the two of you together. A miss costs nothing but the run.' },
];

/** "How it works", Comfort and the settings (spec 3.1, 9). */
export function InfoSheets({ open, onClose }: { open: SheetId | null; onClose(): void }) {
  const partner = usePartner();
  const [big, setBig] = useMySetting<boolean>(KEY.bigGlyphs, false);
  const [names, setNames] = useMySetting<boolean>(KEY.nameThem, false);
  return (
    <>
      <Sheet open={open === 'how'} onClose={onClose} title="How it works">
        <ol className="flex flex-col gap-4 pb-2">
          {HOW.map((h) => (
            <li key={h.art} className="flex items-center gap-4">
              <span aria-hidden="true" className="flex w-24 flex-none justify-center rounded-card bg-surface-2 py-3 text-2xl">{h.art}</span>
              <p className="min-w-0 font-semibold text-ink">{h.text}</p>
            </li>
          ))}
        </ol>
        <p className="pb-3 text-sm font-semibold text-ink-2">Emoji look a little different on every phone. "Name them" gives you both the same words, and using it costs nothing.</p>
      </Sheet>
      <Sheet open={open === 'comfort'} onClose={onClose} title="Comfort" size="full"><ComfortPanel /></Sheet>
      <Sheet open={open === 'settings'} onClose={onClose} title={`${TITLE} settings`} size="full">
        <div className="flex flex-col gap-3 pb-4">
          <Section title="Reading glyphs">
            <div className="flex flex-col gap-3">
              <Switch label="Bigger emoji" value={big} onChange={(v) => void setBig(v)} description="When guessing and on every result." />
              <Switch label="Always name the emoji" value={names} onChange={(v) => void setNames(v)} description={`Writes the same words under a glyph that ${partner?.name ?? 'your partner'} can see.`} />
            </div>
          </Section>
          <ComfortPanel />
        </div>
      </Sheet>
    </>
  );
}
