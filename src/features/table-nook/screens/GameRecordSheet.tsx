// One game's whole history between the two of us.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Avatar, Button, Card, Section, Sheet } from '@/core/ui';
import { useHub } from '../data/useHub';
import { lobbyLink } from '../links';
import { emptyRecord, inOrder } from '../logic/records';
import { FormDots } from '../parts/FormDots';
import { MemberMark } from '../parts/Marks';
import { FinishedRow } from '../parts/MatchRowView';

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-line py-2.5 first:border-t-0">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}

const LAST = 10;

export function GameRecordSheet({ game, onClose }: { game: string; onClose(): void }) {
  const hub = useHub();
  const nav = useNav();
  const { pair } = hub;
  if (!pair) return null;
  const title = hub.titleOf(game);
  const g = hub.records.get(game) ?? emptyRecord(game, [pair[0].id, pair[1].id]);
  const last = inOrder(hub.results.filter((r) => r.game === game)).reverse().slice(0, LAST);
  const started = Object.values(g.byStarter).reduce((n, s) => n + s.played, 0);
  const joined = (parts: (string | false)[]): string => parts.filter(Boolean).join(' · ');

  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={<Button block onClick={() => nav.open(game, lobbyLink())}>Open {title}</Button>}
    >
      <div className="flex flex-col gap-5 [&>.oh-section]:mt-0" data-testid="game-record">
        <div className="flex items-center justify-center gap-4">
          {pair.map((m, i) => (
            <div key={m.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" style={{ order: i * 2 }}>
              <Avatar member={m} size={60} mood="happy" decorative />
              <span className="flex max-w-full items-center gap-1.5 text-sm font-bold">
                <MemberMark pair={pair} member={m} size={13} />
                <span className="truncate">{m.name}</span>
              </span>
            </div>
          ))}
          <p className="shrink-0 text-center" style={{ order: 1 }}>
            <span className="block font-display text-4xl leading-none font-semibold tabular-nums" data-testid="big-score">
              {g.wins[pair[0].id] ?? 0} – {g.wins[pair[1].id] ?? 0}
            </span>
            {g.draws > 0 && <span className="mt-1 block text-sm text-ink-2">{g.draws} drawn</span>}
          </p>
        </div>

        <dl>
          {g.form.length > 0 && <Line label="Recent form"><FormDots pair={pair} form={g.form} size={13} /></Line>}
          {g.played >= 2 && started > 0 &&
            pair.map((m, i) => {
              const s = g.byStarter[m.id];
              const other = pair[i === 0 ? 1 : 0];
              return s && s.played > 0 ? (
                <Line key={m.id} label={`When ${m.name} starts`}>
                  {joined([`${m.name}\u00a0${s.starter}`, `${other.name}\u00a0${s.other}`, s.draws > 0 && `${s.draws}\u00a0drawn`])}
                </Line>
              ) : null;
            })}
          {g.headStart.played > 0 && (
            <Line label="With a Head Start">
              {joined([`${g.headStart.played} played`, ...pair.map((m) => (g.headStart.wins[m.id] ?? 0) > 0 && `${m.name} ${g.headStart.wins[m.id]}`), g.headStart.draws > 0 && `${g.headStart.draws} drawn`])}
            </Line>
          )}
          {g.team.played > 0 && <Line label="Us vs the Tide">{g.team.won} won of {g.team.played}</Line>}
          {g.together > 0 && <Line label="Finished together">{g.together === 1 ? 'Once' : `${g.together} times`}</Line>}
        </dl>

        {last.length > 0 ? (
          <Section title="Last results">
            <Card as="ul" padded={false}>{last.map((r) => <FinishedRow key={r.matchId} result={r} />)}</Card>
          </Section>
        ) : (
          <p className="text-center text-ink-2">Nothing finished yet. It starts with one move.</p>
        )}
      </div>
    </Sheet>
  );
}
