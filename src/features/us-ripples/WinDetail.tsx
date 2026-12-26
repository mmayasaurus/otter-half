// One win: the partner gets curious first and celebrates second; the sharer tells the rest (spec 3.7).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { RefreshCw } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { useChannel, usePresence } from '@/core/sdk';
import { Button, Card, Chip, EmptyState, Menu, Screen, Sheet, Skeleton, TextArea, TextField, confirmDialog, cx, formatDay, toast } from '@/core/ui';
import { ThreadButton, WhoDot } from '@/kits/us-common-kit';
import { editWin, markSeen, noteKey, removeWin, replyToWin, tellTheRest } from './actions';
import { cheerScene } from './anims';
import { CHEERS, CHEER_BY_ID, CHIP_BY_ID, COPY, WIN_SIZES, fill } from './catalog';
import { ASK_MAX, COLL, LIVE_CHANNEL, MORE_MAX, WIN_MAX } from './constants';
import { useInboxSweep, useRaft, useRows, useSeen, useVisible } from './hooks';
import { winRef } from './refs';
import { pinnedSeenKeys, seenKey } from './ripples';
import { inTheWater } from './squeeze';
import { Duo, Water, useStage } from './Stage';
import { Trophy } from './Trophy';
import type { CheerKind, LiveMsg, Row, Win } from './types';
import { SizePicker } from './WinNew';
import { canEditWin, canReply, cleanAsk, cleanMore, defaultCheer, pickChips, toggleAsk, validWinText } from './wins';

export function WinDetail({ id }: { id: string }): ReactElement {
  const { rows, loading } = useRows<Win>(COLL.wins);
  const nav = useNav();
  const row = rows.find((r) => r.id === id);
  if (loading) return <Screen title="A win"><Skeleton className="h-64 w-full" /></Screen>;
  if (!row || row.data.deletedAt) {
    return (
      <Screen title="A win">
        <EmptyState icon="🏆" title={COPY.offShelf} body={COPY.offShelfBody} action={<Button onClick={() => nav.go('/wins', { replace: true })}>See the shelf</Button>} />
      </Screen>
    );
  }
  return <Detail key={id} row={row} wins={rows} />;
}

function Detail({ row, wins }: { row: Row<Win>; wins: Row<Win>[] }): ReactElement {
  const raft = useRaft();
  const { me, partner } = raft;
  const nav = useNav();
  const presence = usePresence();
  const visible = useVisible();
  const { seen, loading } = useSeen(me.id);
  const { playing, perform } = useStage();
  const win = row.data;
  const { reply, more } = win;
  const mine = win.by === me.id;
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState(0); // a fresh form each time, which stays put while the sheet slides out
  const [asks, setAsks] = useState<string[]>([]);
  const [ask, setAsk] = useState('');
  const [words, setWords] = useState('');
  const [cheer, setCheer] = useState<CheerKind>(defaultCheer(win.size));
  // A reply that lands while the edit sheet is open closes it: they celebrated the words they read.
  const settled = editing && !canEditWin(win, me.id);
  const partnerName = partner?.name ?? 'Your partner';
  useEffect(() => {
    if (!settled) return;
    setEditing(false);
    toast(fill(COPY.editLate, { name: partnerName }), { key: 'us-ripples.edit' });
  }, [settled, partnerName]);

  useInboxSweep([noteKey.win(row.id), noteKey.winReply(row.id), noteKey.winMore(row.id)]);

  // The partner's celebration plays once, the first time I am here after it was sent.
  const openedKey = seenKey.winOpened(row.id);
  const openedBefore = useRef<number | null>(null);
  const cheeredAt = useRef(0);
  useEffect(() => {
    if (loading || !visible) return;
    openedBefore.current ??= seen[openedKey] ?? 0;
    if (mine && reply && reply.at > openedBefore.current && cheeredAt.current !== reply.at) {
      if (cheeredAt.current === 0) perform(cheerScene(reply.cheer));
      cheeredAt.current = reply.at;
    }
  }, [loading, visible, seen, openedKey, mine, reply, perform]);
  const newest = Math.max(win.at, reply?.at ?? 0, more?.at ?? 0);
  const opened = seen[openedKey] ?? 0;
  const stamped = useRef(0); // once per change, however far apart the two clocks are
  useEffect(() => {
    if (loading || !visible || opened > newest || stamped.current === newest) return;
    stamped.current = newest;
    const pinned = pinnedSeenKeys(wins, me.id);
    markSeen(me.id, [seenKey.win(row.id), ...(reply && mine ? [seenKey.winReply(row.id)] : []), ...(more && !mine ? [seenKey.winMore(row.id)] : [])], { pinned });
    markSeen(me.id, [openedKey], { pinned, restamp: true });
  }, [loading, visible, opened, newest, wins, me.id, row.id, reply, more, mine, openedKey]);

  const send = useChannel<LiveMsg>(LIVE_CHANNEL, (msg) => {
    if (msg?.t !== 'cheer' || msg.winId !== row.id) return;
    cheeredAt.current = -1;
    perform(cheerScene(msg.cheer));
  });

  const asking = asks.length > 0 || cleanAsk(ask) !== '';
  const celebrateIt = (): void => {
    if (replyToWin(raft, row, { cheer, asks, ask, text: words }) && inTheWater(presence)) send({ t: 'cheer', winId: row.id, cheer });
    perform(cheerScene(cheer));
  };
  const remove = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take it off the shelf?', body: "It goes from both your phones, and from Driftwood.", confirmLabel: 'Remove from shelf', danger: true }))) return;
    removeWin(row);
    toast('Off the shelf.');
    nav.back();
  };

  const answering = canReply(win, me.id) && partner != null;
  const sizeName = WIN_SIZES.find((s) => s.id === win.size)?.name ?? '';
  const [left, right] = [me, partner];

  return (
    <Screen
      title="A win" padded={false}
      actions={mine && !win.deletedAt ? (
        <Menu label="More" items={[canEditWin(win, me.id) && { label: 'Edit', onSelect: () => { setEdits((n) => n + 1); setEditing(true); } }, { label: 'Remove from shelf', onSelect: () => void remove(), danger: true }]} />
      ) : undefined}
      footer={answering ? <Button block variant="accent" icon={CHEER_BY_ID[cheer].emoji} onClick={celebrateIt}>{asking ? 'Celebrate and ask' : 'Celebrate'}</Button> : undefined}
    >
      <Water className="flex h-32 items-end justify-center pb-2"><Duo left={left} right={right} playing={playing} size={76} gap={36} moods={['happy', reply ? 'happy' : 'calm']} /></Water>
      <div className="flex flex-col gap-6 px-4 pb-8 pt-4">
        <div className="flex items-start gap-3">
          <Trophy size={win.size} variant={win.trophy} px={72} />
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap font-display text-2xl font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{win.text}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-ink-2"><WhoDot who={win.by} label /><span>{sizeName}</span><span>{formatDay(win.day)}</span></p>
          </div>
        </div>

        {more ? (
          <div className="border-l-4 border-shell pl-3">
            <h2 className="text-sm font-bold text-ink-2">The rest of the story</h2>
            <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{more.text}</p>
          </div>
        ) : null}

        {answering ? (
          <>
            <Curiosity winId={row.id} asks={asks} onAsks={setAsks} ask={ask} onAsk={setAsk} title={`Ask ${partner.name} about it`} />
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-lg font-semibold text-ink">Celebrate it</h2>
              <div role="group" aria-label="Celebrate it" className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
                {CHEERS.map((c) => (
                  <button
                    key={c.id} type="button" aria-pressed={cheer === c.id} onClick={() => { setCheer(c.id); perform({ ...cheerScene(c.id), cues: [], buzz: 'light' }); }}
                    className={cx('flex min-h-20 flex-col items-start gap-0.5 rounded-control border-2 p-3 text-left active:scale-[0.97]', cheer === c.id ? 'border-tone bg-tone-soft' : 'border-transparent bg-surface shadow-card')}
                  >
                    <span className="font-bold text-ink"><span aria-hidden="true">{c.emoji} </span>{c.name}</span>
                    <span className="text-xs leading-snug text-ink-2">{c.does}</span>
                  </button>
                ))}
              </div>
            </div>
            <TextArea label="Say it your way" optional value={words} onChange={setWords} maxLength={WIN_MAX} minRows={2} />
          </>
        ) : null}

        {reply ? <Reply win={win} mine={mine} name={mine ? partner?.name ?? 'Your partner' : 'You'} /> : null}
        {reply && !mine && reply.asks.length === 0 && !reply.ask ? (
          <>
            <Curiosity winId={row.id} asks={asks} onAsks={setAsks} ask={ask} onAsk={setAsk} title={COPY.curious} />
            {asking ? <Button variant="secondary" onClick={() => replyToWin(raft, row, { cheer: reply.cheer, asks, ask })}>Ask</Button> : null}
          </>
        ) : null}
        {mine && !reply ? <p className="text-center text-ink-2">{partner ? COPY.shelfLaps : COPY.onTheShelfSolo}</p> : null}
        {mine && reply && !more ? <Rest onAdd={(text) => tellTheRest(raft, row, text)} /> : null}

        <div className="flex justify-end"><ThreadButton target={winRef(row.id, win.text)} /></div>
      </div>
      <EditSheet key={edits} open={editing} win={win} onClose={() => setEditing(false)} onSave={(text, size) => { if (editWin(me.id, row, text, size)) setEditing(false); }} />
    </Screen>
  );
}

function Curiosity({ winId, asks, onAsks, ask, onAsk, title }: { winId: string; asks: string[]; onAsks: (ids: string[]) => void; ask: string; onAsk: (text: string) => void; title: string }): ReactElement {
  const [roll, setRoll] = useState(0);
  const chips = useMemo(() => {
    const offered = pickChips(winId, roll, rng);
    const kept = asks.map((id) => CHIP_BY_ID[id]).filter((c) => c && !offered.some((o) => o.id === c.id));
    return [...kept, ...offered];
  }, [winId, roll, asks]);
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
        {chips.map((c) => <Chip key={c.id} selected={asks.includes(c.id)} onClick={() => onAsks(toggleAsk(asks, c.id))}>{c.text}</Chip>)}
      </div>
      <div><Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setRoll((r) => r + 1)}>Other questions</Button></div>
      <TextField label="Ask it your way" optional value={ask} onChange={onAsk} maxLength={ASK_MAX} />
    </div>
  );
}

function Reply({ win, mine, name }: { win: Win; mine: boolean; name: string }): ReactElement | null {
  const reply = win.reply;
  if (!reply) return null;
  const cheer = CHEER_BY_ID[reply.cheer];
  const questions = [...reply.asks.map((id) => CHIP_BY_ID[id]?.text), reply.ask].filter((q): q is string => Boolean(q));
  return (
    <Card tone="together" className="flex flex-col gap-3">
      <p className="font-display text-lg font-semibold leading-snug text-ink"><span aria-hidden="true">{cheer?.emoji} </span>{fill(cheer?.line ?? '{name} celebrated this.', { name })}</p>
      {reply.text ? <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{reply.text}</p> : null}
      {questions.length > 0 ? (
        <ul aria-label={mine ? `${name} would love to know` : 'You asked'} className="flex flex-col gap-1">
          {questions.map((q) => <li key={q} className="font-display text-lg italic text-ink">“{q}”</li>)}
        </ul>
      ) : null}
    </Card>
  );
}

function Rest({ onAdd }: { onAdd: (text: string) => void }): ReactElement {
  const [text, setText] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <TextArea label={COPY.tellTheRest} value={text} onChange={setText} maxLength={MORE_MAX} showCount minRows={3} />
      <Button variant="secondary" disabled={!cleanMore(text)} onClick={() => onAdd(text)}>{COPY.addToStory}</Button>
    </div>
  );
}

function EditSheet({ open, win, onClose, onSave }: { open: boolean; win: Win; onClose: () => void; onSave: (text: string, size: Win['size']) => void }): ReactElement {
  const [text, setText] = useState(win.text);
  const [size, setSize] = useState(win.size);
  return (
    <Sheet open={open} onClose={onClose} title="Edit your win" footer={<Button block disabled={!validWinText(text)} onClick={() => onSave(text, size)}>Save</Button>}>
      <div className="flex flex-col gap-4">
        <TextArea label="What went right?" value={text} onChange={setText} maxLength={WIN_MAX} showCount minRows={3} />
        <SizePicker value={size} onChange={setSize} />
      </div>
    </Sheet>
  );
}
