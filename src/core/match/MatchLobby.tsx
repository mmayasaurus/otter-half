// A game's lobby: matches waiting for me first, a new game against the partner or the otter, our record, history.
import { useState, type ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { go, useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { useStats } from '@/core/services';
import { haptics, sfx } from '@/core/fx';
import { Badge, Button, Card, EmptyState, IconButton, ListRow, OtterAvatar, Screen, Section, SegmentedControl, Sheet, Skeleton, TimeAgo, cx } from '@/core/ui';
import { moveLabel } from './board';
import type { AiLevel, Game } from './game';
import { AI_LEVEL_LABELS, AI_NAMES, aiLook, opponentOf, useMatches } from './hooks';
import { matchPath, type FirstPlayer, type MatchView } from './logic';

export interface ConfigPickerProps<C> {
  value: C;
  onChange: (next: C) => void;
  vs: 'partner' | 'ai';
}

export interface MatchLobbyProps<S, M, C> {
  game: Game<S, M, C>;
  /** One warm line under the title and in the empty state. */
  tagline?: string;
  /** How to play — opens in a sheet from the header. */
  rules?: ReactNode;
  /** Options of the game, shown in the new-game sheet. Controlled: render `value`, call `onChange`. */
  configPicker?: (props: ConfigPickerProps<C>) => ReactNode;
  /** false hides "Who starts?" (games where it makes no difference). Default true. */
  chooseFirst?: boolean;
  /** Opens a match. Default: `<basePath>/m/<id>` inside this feature. */
  onOpen?: (matchId: string) => void;
  /** Replaces the kit's new-game sheet: called when "New game" is tapped. */
  onNewGame?: () => void;
  /** Extra content between the running games and the record. */
  children?: ReactNode;
  onBack?: () => void;
}

function outcomeBadge(view: MatchView, coop: boolean): ReactNode {
  if (view.outcome === 'win') return <Badge tone="good">{coop ? 'Done it' : 'Won'}</Badge>;
  if (view.outcome === 'draw') return <Badge tone="neutral">Tie</Badge>;
  return <Badge tone="neutral">{coop ? 'Got away' : 'Lost'}</Badge>;
}

/** The lobby screen of a game (it renders its own `Screen`). */
export function MatchLobby<S, M, C>({
  game,
  tagline,
  rules,
  configPicker,
  chooseFirst = true,
  onOpen,
  onNewGame,
  children,
  onBack,
}: MatchLobbyProps<S, M, C>) {
  const nav = useNav();
  const me = useMe();
  const { active, finished, loading, create, creating, error, clearError, partner } = useMatches(game);
  const { me: mine, h2h } = useStats(game.feature);

  const hasAi = game.aiLevels.length > 0;
  const [sheet, setSheet] = useState<'new' | 'rules' | null>(null);
  const [wanted, setWanted] = useState<'partner' | 'ai' | null>(null);
  const [level, setLevel] = useState<AiLevel>(() => game.aiLevels[Math.min(1, game.aiLevels.length - 1)] ?? 'medium');
  const [first, setFirst] = useState<FirstPlayer>('me');
  const [config, setConfig] = useState<C>((game.defaultConfig ?? {}) as C);

  const vs = wanted ?? (partner || !hasAi ? 'partner' : 'ai');
  const open = onOpen ?? ((id: string) => nav.go(`${game.basePath}${matchPath(id)}`));
  const partnerName = partner?.name ?? 'Your partner';

  const newGame = () => {
    haptics.tap();
    clearError();
    if (onNewGame) onNewGame();
    else setSheet('new');
  };
  const start = async () => {
    const id = await create({ vs, first, config, aiLevel: vs === 'ai' ? level : undefined });
    if (!id) {
      haptics.error();
      return;
    }
    sfx.play('whoosh');
    setSheet(null);
    open(id);
  };

  const mineNow = active.filter((v) => v.myTurn);
  const theirs = active.filter((v) => !v.myTurn);

  const row = (view: MatchView<S, M, C>) => {
    const other = opponentOf(view, me, partner);
    const line = game.summary?.(view.data.state) || moveLabel(view.data);
    const done = view.data.status !== 'active';
    return (
      <li key={view.id} data-match={view.id} data-my-turn={view.myTurn ? 'true' : 'false'}>
        <ListRow
          leading={<OtterAvatar look={other.look} size={44} mood={view.myTurn ? 'happy' : 'calm'} />}
          title={other.kind === 'ai' ? other.name : `With ${other.name}`}
          subtitle={
            <>
              {line} · <TimeAgo ts={done ? (view.data.finishedAt ?? view.data.updatedAt) : view.data.updatedAt} />
            </>
          }
          trailing={done ? outcomeBadge(view, game.coop) : view.myTurn ? <Badge tone="accent">Your turn</Badge> : <Badge tone="neutral">{other.kind === 'ai' ? 'Thinking' : 'Their turn'}</Badge>}
          onClick={() => open(view.id)}
          clamp={false}
        />
      </li>
    );
  };
  const list = (views: MatchView<S, M, C>[]) => (
    <Card padded={false}>
      <ul className="divide-y divide-line">{views.map(row)}</ul>
    </Card>
  );

  const together = mine.vs.partner;
  const played = game.coop ? together.plays : h2h.plays;
  const empty = !loading && active.length === 0 && finished.length === 0;

  return (
    <Screen
      title={game.name}
      subtitle={tagline}
      back={onBack ?? true}
      actions={
        rules != null ? (
          <IconButton label="How to play" onClick={() => setSheet('rules')}>
            <CircleHelp aria-hidden="true" />
          </IconButton>
        ) : undefined
      }
      footer={
        <Button block size="lg" onClick={newGame}>
          New game
        </Button>
      }
    >
      <div>
        {loading && (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading games">
            <Skeleton className="h-16 w-full rounded-card" />
            <Skeleton className="h-16 w-full rounded-card" />
          </div>
        )}
        {empty && (
          <EmptyState
            icon={game.icon}
            title="The board is all yours"
            body={
              partner
                ? `Make a move now and ${partner.name} can answer whenever they like.`
                : hasAi
                  ? 'Warm up against the otter while your partner finds their way to the Raft.'
                  : 'This one takes two. It opens up as soon as your partner is aboard.'
            }
          />
        )}
        {mineNow.length > 0 && <Section title="Your turn">{list(mineNow)}</Section>}
        {theirs.length > 0 && <Section title="Waiting">{list(theirs)}</Section>}
        {children}
        {played > 0 && partner && (
          <Section title={game.coop ? 'Together' : 'You two'}>
            <Card>
              <div className="flex items-center justify-between gap-2" data-testid="head-to-head">
                <span className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
                  <OtterAvatar look={me.otter} size={52} mood="happy" />
                  <span className="max-w-full truncate text-sm text-ink-2">You</span>
                </span>
                <span className="flex flex-col items-center">
                  {game.coop ? (
                    <>
                      <span className="font-display text-3xl font-semibold text-ink">{mine.modes['coop-win']?.plays ?? 0}</span>
                      <span className="text-sm text-ink-2">of {together.plays} finished</span>
                    </>
                  ) : (
                    <>
                      <span className="font-display text-3xl font-semibold text-ink" aria-label={`You ${h2h.me}, ${partnerName} ${h2h.partner}`}>
                        {h2h.me} – {h2h.partner}
                      </span>
                      <span className="text-sm text-ink-2">
                        {h2h.draws === 0 ? (h2h.plays === 1 ? '1 game' : `${h2h.plays} games`) : h2h.draws === 1 ? '1 tie' : `${h2h.draws} ties`}
                      </span>
                    </>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
                  <OtterAvatar look={partner.otter} size={52} mood="happy" />
                  <span className="max-w-full truncate text-sm text-ink-2">{partner.name}</span>
                </span>
              </div>
            </Card>
          </Section>
        )}
        {finished.length > 0 && <Section title="Past games">{list(finished)}</Section>}
      </div>

      <Sheet
        open={sheet === 'new'}
        onClose={() => setSheet(null)}
        title="New game"
        footer={
          <Button block size="lg" loading={creating} disabled={vs === 'partner' && !partner} onClick={() => void start()}>
            Start
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <div role="radiogroup" aria-label="Who are you playing?" className="flex gap-3">
            <OpponentOption
              selected={vs === 'partner'}
              onSelect={() => setWanted('partner')}
              title={partnerName}
              detail={partner ? 'Move when you like' : 'Not aboard yet'}
              art={partner ? <OtterAvatar look={partner.otter} size={64} mood="happy" /> : <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-dashed border-line-strong text-2xl text-ink-3">+</span>}
            />
            {hasAi && (
              <OpponentOption
                selected={vs === 'ai'}
                onSelect={() => setWanted('ai')}
                title={AI_NAMES[level]}
                detail="Always up for it"
                art={<OtterAvatar look={aiLook(level)} size={64} mood="happy" />}
              />
            )}
          </div>
          {vs === 'partner' && !partner && (
            <div className="flex flex-col items-center gap-2 text-center text-ink-2">
              <p>Playing each other starts once your partner has joined.</p>
              <Button variant="secondary" onClick={() => go('/invite')}>
                Invite your partner
              </Button>
            </div>
          )}
          {vs === 'ai' && game.aiLevels.length > 1 && (
            <Choice title="How clever?">
              <SegmentedControl<AiLevel>
                label="How clever?"
                value={level}
                onChange={setLevel}
                options={game.aiLevels.map((l) => ({ value: l, label: AI_LEVEL_LABELS[l] }))}
              />
            </Choice>
          )}
          {configPicker?.({ value: config, onChange: setConfig, vs })}
          {chooseFirst && (vs === 'ai' || partner) && (
            <Choice title="Who starts?">
              <SegmentedControl<FirstPlayer>
                label="Who starts?"
                value={first}
                onChange={setFirst}
                options={[
                  { value: 'me', label: 'Me' },
                  { value: 'partner', label: vs === 'ai' ? 'The otter' : partnerName },
                  { value: 'random', label: 'Surprise' },
                ]}
              />
            </Choice>
          )}
          {error && (
            <p role="alert" className="rounded-card bg-warn-soft px-4 py-2.5 text-sm text-ink">
              {error}
            </p>
          )}
        </div>
      </Sheet>
      <Sheet open={sheet === 'rules'} onClose={() => setSheet(null)} title="How to play">
        <div className="text-ink-2">{rules}</div>
      </Sheet>
    </Screen>
  );
}

function Choice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-semibold text-ink" aria-hidden="true">
        {title}
      </p>
      {children}
    </div>
  );
}

function OpponentOption({ selected, onSelect, title, detail, art }: { selected: boolean; onSelect: () => void; title: string; detail: string; art: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => {
        haptics.tap();
        onSelect();
      }}
      className={cx(
        'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-card p-3 text-center outline-none transition-colors focus-visible:ring-4 focus-visible:ring-primary/50',
        selected ? 'bg-primary-soft ring-[3px] ring-primary' : 'bg-surface-2 ring-1 ring-line',
      )}
    >
      {art}
      <span className="max-w-full truncate font-display text-base font-semibold text-ink">{title}</span>
      <span className="text-sm text-ink-2">{detail}</span>
    </button>
  );
}
