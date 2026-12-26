// Matches as cards: whose move, what the score is, what somebody asked. Never how long it has been.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Moon, PawPrint } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Avatar, AvatarPair, Badge, Button, Card, ListRow, Menu, TimeAgo, confirmDialog, formatDate, toast } from '@/core/ui';
import { TideMark } from '@/kits/table-shell-kit';
import { TABLE_CATALOG, shelveMatch, unshelveMatch } from '@/kits/table-core-kit';
import type { ResultRecord } from '@/kits/table-core-kit';
import { BOARD_KEPT_DAYS, DAY_MS } from '../config';
import { CONFIRM, COPY, TOAST, clip } from '../content/copy';
import { runOnMatch } from '../data/source';
import { useHub } from '../data/useHub';
import type { Hub } from '../data/useHub';
import { lobbyLink, matchLink } from '../links';
import type { MatchRow } from '../logic/matches';
import { outcomeLine } from '../logic/records';

/** A row keeps its place in the reader's eye while it travels between the sections. */
function Travels({ id, children }: { id: string; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.li
      layout={still ? false : 'position'}
      layoutId={still ? undefined : `match-${id}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: still ? 0.15 : 0.32, layout: { duration: 0.38, ease: [0.3, 0.9, 0.3, 1] } }}
      data-match={id}
    >
      {children}
    </motion.li>
  );
}

function GameIcon({ icon, team = false }: { icon: string; team?: boolean }) {
  return (
    <span className="relative inline-flex">
      <span className="oh-row__icon" aria-hidden="true">{icon}</span>
      {team && <span className="absolute -right-1.5 -bottom-1.5"><TideMark size={20} /></span>}
    </span>
  );
}

function askText(hub: Hub, row: MatchRow): string | null {
  if (!row.ask) return null;
  const mine = row.ask.by === hub.me.id;
  const name = hub.names[row.ask.by] ?? 'Your partner';
  if (row.ask.kind === 'draw') return mine ? 'Draw suggested' : `${name} suggests a draw`;
  return mine ? 'Oops asked' : `${name} asked for an Oops`;
}

function rulesText(row: MatchRow): string | null {
  if (row.rulesName) return clip(row.rulesName, 24);
  const preset = TABLE_CATALOG.find((e) => e.id === row.game)?.presets.find((p) => p.id === row.presetId);
  return preset && preset.kind !== 'classic' ? preset.title : null;
}

/** What is not on the first line wraps below its edge and stays out of sight: whole chips or none. */
const ONE_LINE = 'flex h-6 flex-wrap items-center gap-x-1.5 gap-y-2 overflow-hidden whitespace-nowrap';

export function ActiveRow({ row }: { row: MatchRow }) {
  const hub = useHub();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const title = hub.titleOf(row.game);
  const ask = askText(hub, row);
  const rules = rulesText(row);
  const open = (): void => nav.open(row.game, matchLink(row.matchId));

  const shelve = async (): Promise<void> => {
    if (!(await confirmDialog(CONFIRM.shelve))) return;
    setBusy(true);
    const { ok, changed } = await runOnMatch(() => shelveMatch(row.game, row.matchId));
    setBusy(false);
    if (!ok || !changed) return;
    sfx.play('slide');
    toast(TOAST.shelved);
  };

  const mine = row.waitingOn.includes(hub.me.id);
  const who =
    row.mode === 'team' ? <AvatarPair size={28} /> : row.waitingOn.length === 2 ? <AvatarPair size={28} /> : mine ? (
      <span className="grid size-8 place-items-center rounded-pill bg-accent text-accent-ink"><PawPrint size={18} role="img" aria-label="Your move" /></span>
    ) : <Avatar member={hub.partner} size={32} />;

  return (
    <Travels id={row.matchId}>
      <Card padded={false} className="flex items-center" aria-busy={busy || undefined}>
        <ListRow
          className="min-w-0 flex-1 !pr-2"
          onClick={open}
          leading={<GameIcon icon={hub.iconOf(row.game)} team={row.mode === 'team'} />}
          title={
            <span className="inline-flex max-w-full items-center gap-1.5">
              <span className="truncate">{title}</span>
              {row.tags.night && <Moon size={14} role="img" aria-label="Tonight's Table" className="shrink-0" />}
              {row.tags.twist && <span className="shrink-0 text-xs font-extrabold text-tone">Twist</span>}
            </span>
          }
          subtitle={
            <>
              {ask && <span className="mb-0.5 block"><Badge tone="accent" className="max-w-full truncate">{ask}</Badge></span>}
              <span className={ONE_LINE}>
                <span>{row.summary}</span>
                {rules && <Badge>{rules}</Badge>}
                {row.stake && <Badge variant="outline">{clip(row.stake, 24)}</Badge>}
              </span>
            </>
          }
          trailing={who}
        />
        <span className="shrink-0 pr-1">
          <Menu
            label={`More for ${title}`}
            items={[
              { label: 'Open', onSelect: open },
              { label: 'Put it on the Back Shelf', onSelect: () => void shelve(), disabled: !hub.online || busy, hint: hub.online ? undefined : COPY.needsConnection },
            ]}
          />
        </span>
      </Card>
    </Travels>
  );
}

export function ShelvedRow({ row }: { row: MatchRow }) {
  const hub = useHub();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const title = hub.titleOf(row.game);

  const bringBack = async (): Promise<void> => {
    setBusy(true);
    const { ok, changed } = await runOnMatch(() => unshelveMatch(row.game, row.matchId));
    setBusy(false);
    if (!ok || !changed) return;
    sfx.play('place');
    toast(TOAST.back);
  };

  return (
    <Travels id={row.matchId}>
      <Card variant="inset" padded={false} className="flex flex-wrap items-center">
        <ListRow
          className="min-w-44 flex-1 !pr-2"
          clamp={false}
          onClick={() => nav.open(row.game, matchLink(row.matchId))}
          leading={<GameIcon icon={hub.iconOf(row.game)} team={row.mode === 'team'} />}
          title={title}
          subtitle={`${row.summary} · started ${formatDate(row.startedAt)}`}
          chevron={false}
        />
        <span className="ml-auto flex flex-col items-end py-2 pr-3 pl-3">
          <Button variant="secondary" size="sm" loading={busy} disabled={!hub.online} onClick={() => void bringBack()} aria-label={`Bring back ${title}`}>
            Bring it back
          </Button>
          {!hub.online && <span className="mt-1 text-xs text-ink-2">{COPY.needsConnection}</span>}
        </span>
      </Card>
    </Travels>
  );
}

export function FinishedRow({ result }: { result: ResultRecord }) {
  const hub = useHub();
  const nav = useNav();
  const here = hub.installed.has(result.game);
  // a real-time game never had a board to go back to, and core clears old boards away
  const hasBoard = !result.live && now() - result.finishedAt < BOARD_KEPT_DAYS * DAY_MS;
  const feat = result.featLines?.[0];
  return (
    <li data-finished={result.matchId}>
      <ListRow
        clamp={false}
        onClick={here ? () => nav.open(result.game, hasBoard ? matchLink(result.matchId) : lobbyLink()) : undefined}
        leading={<GameIcon icon={hub.iconOf(result.game)} team={result.mode === 'team'} />}
        title={hub.titleOf(result.game)}
        subtitle={
          <>
            {outcomeLine(result, hub.names)}
            {feat && <span className="mt-1 block"><Badge tone="shell">{feat}</Badge></span>}
          </>
        }
        trailing={<TimeAgo ts={result.finishedAt} className="text-xs whitespace-nowrap text-ink-2" />}
      />
    </li>
  );
}
