// The front room of a game (spec 4.3): whose go it is where, practice, rules, and what has been played.
import { useMemo, useState, type ReactElement } from 'react';
import { Archive, BookOpen, ChevronDown, CircleHelp, ScrollText, SlidersHorizontal } from 'lucide-react';
import { now, useSession } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useNav } from '@/core/nav';
import { Avatar, AvatarPair, Badge, Button, Card, EmptyState, IconButton, ListRow, Menu, Screen, Section, SegmentedControl, Skeleton, TimeAgo, confirmDialog, cx, formatRelative } from '@/core/ui';
import { headToHead, ruleChips, useOurRules, useResults, useSoloSession, useTableMatches } from '@/kits/table-core-kit';
import type { BotChooser, BotLevel, MatchSummary, ResultRecord, TableError } from '@/kits/table-core-kit';
import { ComfortSheet } from './ComfortSheet';
import { OurRulesSheet } from './OurRulesSheet';
import { Boundary } from './PlaySurface';
import { RulesSheet } from './RulesSheet';
import { entryOf, modesOf, titleOf } from './catalog';
import { LOBBY, TIDE_LEVELS, clip, fill, savedBy } from './copy';
import { LAST, NO_CHOICES, defaultDraft, defaultLevel, offeredModes, rememberChoice, seatOfMember, toOptions } from './newMatch';
import { finishedLine, recordLine, teamLine } from './result';
import { EmptyTable } from './small/art';
import { TideMark } from './small/TideMark';
import type { AnyTableDef } from './types';
import { useTableRoute } from './useTableRoute';
import './shell.css';

/** The lobby only looks at the practice slot: a chooser that never answers keeps the Tide still. */
const idleBot: BotChooser<unknown, unknown> = () => new Promise(() => {});
export const IDLE = { bot: idleBot };
/** The game without its compulsory moves: nor is one of mine played while nobody looks at the board. */
export const useStillGame = <G extends AnyTableDef['game']>(game: G): G => useMemo(() => ({ ...game, forced: undefined }), [game]);

const FINISHED_SHOWN = 5;
const FORM_SHOWN = 5;

export interface TableLobbyProps {
  def: AnyTableDef;
  onOpenMatch?(matchId: string): void;
  onNew?(): void;
  /** The bot would not start this time. */
  tideOut?: boolean;
  /** `?rules=1` */
  rulesOpen?: boolean;
}

export function TableLobby({ def, onOpenMatch, onNew, tideOut, rulesOpen }: TableLobbyProps): ReactElement {
  const { id } = def.game;
  const { me, partner } = useSession();
  const nav = useNav();
  const route = useTableRoute();
  const { matches, loading } = useTableMatches({ game: id, status: 'active' });
  const results = useResults({ game: id });
  const ours = useOurRules(id, def.ruleSpecs);
  const [open, setOpen] = useState<'rules' | 'ours' | 'comfort' | null>(rulesOpen ? 'rules' : null);
  const [shelfOpen, setShelfOpen] = useState(false);
  const entry = entryOf(id);
  const title = titleOf(def);
  const openMatch = onOpenMatch ?? ((matchId: string) => route.go({ kind: 'match', matchId }));
  const start = onNew ?? (() => route.go({ kind: 'new' }));
  const close = (): void => setOpen(null);
  const offered = useMemo(() => offeredModes(modesOf(id), def.bot !== undefined, Boolean(partner)), [id, def.bot, partner]);
  const practice = offered.some((m) => m.mode === 'solo');

  const { mine, theirs, shelf } = useMemo(() => {
    const newest = (a: MatchSummary, b: MatchSummary): number => b.movedAt - a.movedAt;
    const asked = (m: MatchSummary): number => (m.ask && m.ask.by !== me?.id ? 1 : 0);
    const table = matches.filter((m) => !m.shelvedBy);
    // a question for me is something to answer, even while it is not my go
    return {
      mine: table.filter((m) => m.myTurn || asked(m)).sort((a, b) => asked(b) - asked(a) || newest(a, b)),
      theirs: table.filter((m) => !m.myTurn && !asked(m)).sort(newest),
      shelf: matches.filter((m) => m.shelvedBy).sort(newest),
    };
  }, [matches, me?.id]);
  const finished = results.slice(0, FINISHED_SHOWN);

  const nameOf = (who: string): string => (who === me?.id ? me.name : who === partner?.id ? partner.name : who === 'tide' ? 'The Tide' : 'Someone');
  const members = me && partner ? (seatOfMember(me, partner) === 0 ? [me, partner] : [partner, me]) : null;
  const score = members ? headToHead(results, [members[0]!.id, members[1]!.id]) : null;
  const record = score && members ? recordLine(score, Object.fromEntries(members.map((m) => [m.id, m.name]))) : '';
  const team = teamLine(results);
  const empty = !loading && matches.length === 0 && results.length === 0;
  const chips = ours.saved ? ruleChips(def.ruleSpecs, ours.rules) : [];
  const saver = ours.updatedBy === undefined ? null : ours.updatedBy === me?.id ? 'You' : ours.updatedBy === partner?.id ? partner.name : null;
  const savedLine = saver && ours.updatedAt !== undefined ? savedBy(saver, formatRelative(ours.updatedAt, now())) : undefined;
  const LobbyTop = def.lobbyTop;
  const row = (m: MatchSummary): ReactElement => (
    <MatchRow key={m.matchId} m={m} def={def} hidden={entry?.hidden ?? def.game.viewFor !== undefined} meId={me?.id} partnerName={partner?.name ?? 'your partner'} seat={me ? seatOfMember(me, partner ?? null) : 0} onOpen={() => openMatch(m.matchId)} />
  );

  return (
    <Screen
      title={title} back={route.back}
      actions={
        <>
          <IconButton label="How to play" icon={CircleHelp} onClick={() => setOpen('rules')} />
          <Menu label="More" items={[{ label: 'Our Rules', icon: ScrollText, onSelect: () => setOpen('ours') }, { label: 'Comfort', icon: SlidersHorizontal, onSelect: () => setOpen('comfort') }]} />
        </>
      }
      footer={mine.length > 0 ? (
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={start}>New game</Button>
          <Button className="flex-[1.4]" onClick={() => openMatch(mine[0]!.matchId)}>Play your go</Button>
        </div>
      ) : <Button block onClick={start}>New game</Button>}
    >
      <div className="flex flex-col gap-5 pb-4" data-lobby>
        {LobbyTop && <Boundary fallback={null}><LobbyTop /></Boundary>}
        {(record || team) && (
          <div className="flex flex-col gap-2" data-record>
            {record && <p className="font-display text-lg leading-snug">{record}</p>}
            {score && score.form.length > 0 && (
              <ul className="flex gap-1.5" aria-label="Latest games, newest first">
                {score.form.slice(0, FORM_SHOWN).map((who, i) => {
                  const member = members?.find((m) => m.id === who);
                  return (
                    <li key={i} className="flex size-7 items-center justify-center rounded-pill border-2 bg-surface text-xs font-bold" style={member ? { borderColor: member.color } : undefined}>
                      <span aria-hidden="true">{member ? member.name.charAt(0).toUpperCase() : '='}</span>
                      <span className="sr-only">{member ? `Went to ${member.name}` : 'Drawn'}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {team && <p className="text-sm text-ink-2">{team}</p>}
          </div>
        )}
        {loading && matches.length === 0 && <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={64} />)}</div>}
        {empty && (
          <Card variant="flat">
            <EmptyState
              icon={partner ? <TwoAtTheTable /> : <span><EmptyTable /></span>} title={LOBBY.emptyTitle}
              body={partner ? fill(LOBBY.emptyBody, { name: partner.name }) : practice ? LOBBY.emptyUnpaired : LOBBY.emptyUnpairedNoBot}
            />
          </Card>
        )}
        {mine.length > 0 && <Section title={LOBBY.yourGo}><Card padded={false}>{mine.map(row)}</Card></Section>}
        {theirs.length > 0 && <Section title={LOBBY.theirGo}><Card padded={false}>{theirs.map(row)}</Card></Section>}
        {practice && (tideOut
          ? <Card variant="flat" className="flex items-center gap-3"><TideMark size={44} /><p>{LOBBY.tideOut}</p></Card>
          : <PracticeCard def={def} onOpen={() => openMatch('practice')} />)}
        <Card padded={false}>
          <ListRow title="How to play" leading={<BookOpen aria-hidden="true" />} onClick={() => setOpen('rules')} />
          <ListRow
            title="Our Rules" leading={<ScrollText aria-hidden="true" />} onClick={() => setOpen('ours')} clamp={false}
            subtitle={ours.saved ? [ours.name, ...chips.slice(0, 3)].filter(Boolean).join(' · ') || 'Saved, just like the classic' : 'Set the table the way you two like it'}
          />
        </Card>
        {shelf.length > 0 && (
          <div className="flex flex-col gap-2">
            <Button
              variant="ghost" className="self-start" icon={Archive} aria-expanded={shelfOpen} onClick={() => setShelfOpen((v) => !v)}
              iconRight={<ChevronDown className={cx('transition-transform', shelfOpen && 'rotate-180')} />}
            >
              {shelf.length} on the Back Shelf
            </Button>
            {shelfOpen && <Card padded={false}>{shelf.map(row)}</Card>}
          </div>
        )}
        {finished.length > 0 && (
          <Section title={LOBBY.finished} action={<Button variant="ghost" size="sm" onClick={() => nav.open('table-nook', '/records')}>All records</Button>}>
            <Card padded={false}>
              {finished.map((r) => <FinishedRow key={r.matchId} r={r} nameOf={nameOf} partnerName={partner?.name ?? 'your partner'} onOpen={() => openMatch(r.matchId)} />)}
            </Card>
          </Section>
        )}
      </div>
      <RulesSheet
        pages={def.rulesPages} honourLine={entry?.hidden ?? def.game.viewFor !== undefined} tideLine={def.bot !== undefined} open={open === 'rules'} onClose={close}
        title={`How to play ${title}`} onOurRules={() => setOpen('ours')}
      />
      <OurRulesSheet
        specs={def.ruleSpecs} presets={def.presets} value={ours.rules} name={ours.name} partnerName={partner?.name} savedLine={savedLine} open={open === 'ours'} onClose={close}
        onChange={(r, name) => ours.save(r, name || undefined)}
      />
      <ComfortSheet {...def.comfort} open={open === 'comfort'} onClose={close} />
    </Screen>
  );
}

function TwoAtTheTable(): ReactElement {
  const { me, partner } = useSession();
  return (
    <span className="relative inline-block">
      <EmptyTable />
      <span className="absolute -bottom-1 -left-9"><Avatar member={me} size={44} mood="happy" decorative /></span>
      <span className="absolute -right-9 -bottom-1"><Avatar member={partner} size={44} mood="happy" decorative /></span>
    </span>
  );
}

function MatchRow(
  { m, def, hidden, meId, partnerName, seat, onOpen }:
  { m: MatchSummary; def: AnyTableDef; hidden: boolean; meId: string | undefined; partnerName: string; seat: 0 | 1; onOpen(): void },
): ReactElement {
  const { partner } = useSession();
  const asks = m.ask !== undefined && m.ask.by !== meId && !m.shelvedBy;
  const preset = def.presets.find((p) => p.id === m.presetId && p.kind !== 'classic')?.title;
  const mine = seat;
  const how = m.scores ? `${m.scores[mine]} – ${m.scores[mine === 0 ? 1 : 0]}`
    : hidden ? (m.commitNo < 2 ? 'Just begun' : 'Under way')
    : m.commitNo === 0 ? 'Just begun' : `${m.commitNo} ${m.commitNo === 1 ? 'move' : 'moves'} in`;
  const status = m.shelvedBy ? LOBBY.shelf : asks ? `${partnerName} has a question for you` : m.myTurn ? null : `${partnerName}'s go`;
  const rules = m.rulesName ?? preset;
  return (
    <ListRow
      clamp={false} onClick={onOpen} chevron={false}
      leading={m.mode === 'team' ? <span className="flex items-center -space-x-2"><AvatarPair size={30} /><TideMark size={28} /></span> : <Avatar member={partner} size={44} decorative />}
      title={<span className="flex flex-wrap items-center gap-x-2 gap-y-1">{m.mode === 'team' ? ['Us vs the Tide', m.botLevel && TIDE_LEVELS[m.botLevel].name].filter(Boolean).join(' · ') : `With ${partnerName}`}{m.myTurn && !m.shelvedBy && !asks && <Badge tone="play" variant="solid">{LOBBY.yourGo}</Badge>}</span>}
      subtitle={
        <span className="flex flex-col gap-0.5">
          {status && <span className={cx(asks && 'font-bold text-ink')}>{status}</span>}
          <span className="nums">{[how, rules].filter(Boolean).join(' · ')}</span>
          {m.stake && <span className="truncate">For: {clip(m.stake, 22)}</span>}
        </span>
      }
      trailing={<TimeAgo ts={m.movedAt} className="text-xs whitespace-nowrap text-ink-2" />}
    />
  );
}

function FinishedRow({ r, nameOf, partnerName, onOpen }: { r: ResultRecord; nameOf(who: string): string; partnerName: string; onOpen(): void }): ReactElement {
  const winner = r.outcome.kind === 'win' ? r.seats[r.outcome.winner] : null;
  const { me, partner } = useSession();
  const face = winner === 'tide' ? <TideMark size={36} /> : winner && r.mode === 'partner' ? <Avatar member={winner === me?.id ? me : partner} size={36} decorative /> : <AvatarPair size={28} />;
  return (
    <ListRow
      onClick={onOpen} chevron={false} leading={face} title={finishedLine(r, nameOf)} subtitle={r.mode === 'team' ? 'Us vs the Tide' : `With ${partnerName}`}
      trailing={<TimeAgo ts={r.finishedAt} className="text-xs whitespace-nowrap text-ink-2" />}
    />
  );
}

function PracticeCard({ def, onOpen }: { def: AnyTableDef; onOpen(): void }): ReactElement {
  const solo = useSoloSession(useStillGame(def.game), 'main', IDLE);
  const { me, partner } = useSession();
  const ours = useOurRules(def.game.id, def.ruleSpecs);
  const [last, setLast] = useMySetting(LAST, NO_CHOICES);
  const levels = def.bot?.levels ?? [];
  const [picked, setPicked] = useState<BotLevel | null>(null);
  const [fresh, setFresh] = useState(false);
  const [problem, setProblem] = useState('');
  const level = picked ?? defaultLevel(levels, last[def.game.id]?.level);
  const none = solo.empty || solo.phase === 'missing';
  const running = !none && solo.phase === 'active';
  const setup = none || fresh || (!running && solo.phase !== 'loading');

  const begin = (): void => {
    if (!me) return;
    const draft = { ...defaultDraft({ def, modes: [{ mode: 'solo' }], ours }), level };
    const options = toOptions({ draft, def, ours, mySeat: seatOfMember(me, partner ?? null) });
    try {
      solo.restart(options);
    } catch (err) {
      setProblem((err as TableError).message);
      return;
    }
    void setLast(rememberChoice(last, def.game.id, options));
    onOpen();
  };
  const startFresh = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Start fresh?', body: 'Your current practice game will be cleared.', confirmLabel: 'Start fresh' })) setFresh(true);
  };

  return (
    <Card className="flex flex-col gap-3" data-practice={running ? 'running' : 'none'}>
      <div className="flex items-center gap-3">
        <TideMark size={44} level={running ? solo.botLevel : undefined} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight">{LOBBY.practice}</h2>
          <p className="text-sm text-ink-2">
            {running && !fresh ? `${TIDE_LEVELS[solo.botLevel ?? 'swell'].name} · ${solo.commitNo === 0 ? 'just begun' : `${solo.commitNo} ${solo.commitNo === 1 ? 'move' : 'moves'} in`}` : LOBBY.practiceBody}
          </p>
        </div>
      </div>
      {setup ? (
        <>
          {levels.length > 1 && <SegmentedControl label="The Tide's level" value={level} onChange={setPicked} options={levels.map((l) => ({ value: l, label: TIDE_LEVELS[l].name }))} />}
          <p className="text-sm text-ink-2">{def.bot?.card?.(level).blurb ?? TIDE_LEVELS[level].blurb}</p>
          {problem && <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-sm">{problem}</p>}
          <Button variant="secondary" block onClick={begin}>Start</Button>
        </>
      ) : (
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={solo.phase === 'loading'} onClick={onOpen}>Carry on</Button>
          <Button variant="ghost" disabled={solo.phase === 'loading'} onClick={() => void startFresh()}>Start fresh</Button>
        </div>
      )}
    </Card>
  );
}
