import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Button, Card, OtterAvatar, Section, cx } from '@/core/ui';
import { formatScore, useAvailableGames, useBests, useCoopRecord, useRivalry } from '@/kits/arcade-kit';
import type { ArcadeGameMeta, BestEntry, VariantMeta } from '@/kits/arcade-kit';
import { ComfortWaves } from '../art/Clam';
import { COOP_RECORDS } from '../content/coopRecords';
import type { CoopRecordLabel } from '../content/coopRecords';
import { useAllRivalry } from '../hooks/useAllRivalry';
import { useOpenGame } from '../hooks/useDip';
import { GameTile, QuietNote } from './common';

const heats = (n: number): string => `${n} dead ${n === 1 ? 'heat' : 'heats'}`;
const coops = (n: number): string => `${n} co-op ${n === 1 ? 'win' : 'wins'}`;

function BestCell({ label, best, variant, holder, veiled }: {
  label: string; best?: BestEntry; variant: VariantMeta; holder?: Member;
  /** A shell I have not opened yet may hold this number. */
  veiled?: boolean;
}) {
  return (
    <div className="min-w-0 flex-[1_1_5.5rem] rounded-control bg-surface-2 px-2.5 py-2">
      <dt className="truncate text-sm text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-ink">
        {veiled ? <span className="text-ink-2">Under the shell</span> : best ? (
          <>
            <span className="block break-words font-bold leading-tight tabular-nums">{formatScore(variant.score, best.score)}</span>
            <span className="mt-1 flex items-center gap-1.5 text-ink-2">
              <ComfortWaves level={best.comfort} />
              {holder && <OtterAvatar look={holder.otter} size={24} animated={false} title={`Held by ${holder.name}`} />}
            </span>
          </>
        ) : <span className="text-ink-2">not yet</span>}
      </dd>
    </div>
  );
}

function VariantBests({ game, variant, veiled }: { game: ArcadeGameMeta; variant: VariantMeta; veiled: boolean }) {
  const me = useMe();
  const partner = usePartner();
  const { mine, partner: theirs, raft } = useBests(game.id, variant.id);
  const holder = raft && (raft.memberId === me.id ? me : partner ?? undefined);
  return (
    <div>
      <h4 className="mb-1.5 text-sm font-bold text-ink">{variant.title}</h4>
      <dl className="flex flex-wrap gap-2">
        <BestCell label="Mine" best={mine} variant={variant} />
        {partner && <BestCell label={partner.name} best={theirs} variant={variant} veiled={veiled} />}
        {partner && <BestCell label="Raft best" best={raft} variant={variant} holder={holder} veiled={veiled} />}
      </dl>
    </div>
  );
}

function JointRecord({ game, record }: { game: ArcadeGameMeta; record: CoopRecordLabel }) {
  const value = useCoopRecord(game.id, record.key);
  if (value === undefined) return null;
  const text = record.suffix ? `${value}${record.suffix}` : formatScore({ unit: record.unit, better: 'higher' }, value, { compact: record.unit === 'points' });
  return <li>{record.label}: <span className="font-bold text-ink">{text}</span></li>;
}

function GameRecordRow({ game, open, veiled, onToggle }: { game: ArcadeGameMeta; open: boolean; veiled: boolean; onToggle: () => void }) {
  const partner = usePartner();
  const { myWins, partnerWins, ties, coopWins } = useRivalry(game.id);
  const { lobby } = useOpenGame();
  const panel = useId();
  const scored = game.variants;
  const joint = COOP_RECORDS[game.id] ?? [];
  return (
    <li className="border-t border-line first:border-t-0">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left">
          <GameTile icon={game.icon} size={38} />
          <span className="min-w-0 flex-1 font-bold leading-tight text-ink">{game.title}</span>
          {partner && myWins + partnerWins > 0 && (
            <span className="max-w-[45%] truncate rounded-pill bg-tone-soft px-2.5 py-1 text-sm text-ink">you {myWins} · {partner.name} {partnerWins}</span>
          )}
          <ChevronDown className={cx('size-5 flex-none text-ink-2 transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </h3>
      {open && (
        <div id={panel} className="flex flex-col gap-3 px-3 pb-4 pt-1" data-testid={`records-${game.id}`}>
          {scored.map((v) => <VariantBests key={v.id} game={game} variant={v} veiled={veiled && v.daily === true} />)}
          {partner && (
            <ul className="flex flex-col gap-1 text-sm text-ink-2">
              <li>Duels: you {myWins} · {partner.name} {partnerWins} · {heats(ties)}</li>
              <li>Co-op wins: {coopWins}</li>
              {joint.map((r) => <JointRecord key={r.key} game={game} record={r} />)}
            </ul>
          )}
          <Button variant="secondary" size="sm" className="self-start" onClick={() => lobby(game.id)}>Play<span className="sr-only"> {game.title}</span></Button>
        </div>
      )}
    </li>
  );
}

/** `veiled` names the games with a shell I have not opened yet; the reveal gets to tell first. */
export function RecordsWall({ veiled }: { veiled: ReadonlySet<string> }) {
  const partner = usePartner();
  const { games } = useAvailableGames();
  const { myWins, partnerWins, ties, coopWins } = useAllRivalry();
  const [open, setOpen] = useState<string>();
  const any = myWins + partnerWins + ties + coopWins > 0;
  return (
    <Section
      title="Records wall" data-testid="records-wall"
      description={partner && any ? `All-time: you ${myWins} · ${partner.name} ${partnerWins} · ${heats(ties)} · ${coops(coopWins)}`
        : partner ? 'No duels yet. Records appear here as you play.' : 'Your own bests for now. Duels and shared records start when your partner joins the Raft.'}
    >
      {games.length === 0 ? <QuietNote>Every arcade game on this phone gets a row here.</QuietNote> : (
        <Card padded={false}>
          <ul>
            {games.map((g) => (
              <GameRecordRow key={g.id} game={g} open={open === g.id} veiled={veiled.has(g.id)} onToggle={() => setOpen((id) => (id === g.id ? undefined : g.id))} />
            ))}
          </ul>
        </Card>
      )}
    </Section>
  );
}
