// Three cards on one screen (spec 3.7). Also changes a set that nobody has read yet: /tides/write?edit=<round>.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Button, Card, Chip, EmptyState, Screen, Section, Stack, TextArea, toast } from '@/core/ui';
import { STARTERS } from '../content/starters';
import { useDraft } from '../drafts';
import { canKeep, canSeal, nextOpening } from '../logic/rounds';
import { diffDays, isRound, weekdayOf } from '../logic/weeks';
import { useLaunch } from '../query';
import { editSet, saveSet, useOpenRound, useRecentPages } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { Round, SetRow, Tide } from '../types';
import { SORRY } from '../ui/ReplyTray';
import { Nothing, Waiting } from '../ui/Nothing';
import { markPressed } from '../ui/pressed';
import { opensAt, weekdayName } from '../ui/words';

const NONE: Tide[] = [{ text: '' }, { text: '' }, { text: '' }];
const anything = (t: Tide[]): boolean => t.some((x) => x.text.trim() || x.why?.trim());

function Cards({ who, round, row, onSaving }: { who: Who; round: Round; row?: SetRow; onSaving?(busy: boolean): void }): ReactNode {
  const nav = useNav();
  const today = useToday();
  const { carry, item } = useLaunch();
  const { partner } = who;
  const { pages } = useRecentPages();
  const { sets } = useOpenRound(who);
  const start = useMemo(() => (row?.set ? row.set.things.map((t) => ({ ...t })) : NONE), [row]);
  const [composer] = useState(row ? `set.${row.id}` : 'tides');
  const box = useDraft<Tide[]>(who.me.id, composer, start, (t) => !row && anything(t));
  const things = box.value;
  const [nudge, setNudge] = useState(-1);
  const [busy, setBusy] = useState(false);
  const change = (i: number, patch: Partial<Tide>): void => box.set((cur) => cur.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  const week = pages.filter((p) => p.kind === 'one' && p.lines?.[0] && diffDays(p.day, today) >= 0 && diffDays(p.day, today) < 7);
  const used = (text: string): boolean => things.some((t) => t.text === text);
  const empty = things.findIndex((t, i) => i < 2 && !t.text.trim());

  const save = async (mode: 'sealed' | 'own'): Promise<void> => {
    if (busy) return;
    setBusy(true);
    onSaving?.(true);
    try {
      if (row) {
        if (!(await editSet(row, things))) toast('They opened while you were writing. The first version is the one out there.');
        box.done();
        nav.back();
        return;
      }
      await saveSet(who, round, things, mode, item);
      box.done();
      markPressed(round);
      nav.go(carry(`/tides/${round}?saved=1`), { replace: true });
    } catch (error) {
      console.warn('[pet-journal] set', error);
      toast(SORRY, { tone: 'warn' });
      setBusy(false);
      onSaving?.(false);
    }
  };

  const titles = ['Something good', 'Something else, any size', partner ? `Something about ${partner.name}` : 'Someone who was good to you'];
  const leads = ['Small counts…', 'Soup is allowed…', nudge >= 0 ? STARTERS[nudge % STARTERS.length].replaceAll('{partner}', partner?.name ?? 'them') : 'They…'];
  const theirsOpen = sets.theirs.some((t) => t.round === round && t.open);
  const until = row?.mode === 'sealed' ? opensAt(row.at) : null;
  const sealable = canSeal(things);
  const footer = row ? <Button block size="lg" disabled={!(row.mode === 'own' ? canKeep(things) : sealable) || !box.ready} loading={busy} onClick={() => void save(row.mode)}>Save the changes</Button>
    : partner ? (
      <div className="grid gap-1.5">
        <p className="text-center text-sm text-ink-2">{theirsOpen ? `${partner.name} can read them straight away.` : `They open when both sets are in, or a day from now. ${partner.name} can read them then.`}</p>
        <Button block size="lg" disabled={!sealable || !box.ready} loading={busy} onClick={() => void save('sealed')}>Tuck them in</Button>
        <Button block variant="ghost" size="sm" disabled={!canKeep(things) || !box.ready || busy} onClick={() => void save('own')}>Keep this one just for me</Button>
      </div>
    ) : <Button block size="lg" disabled={!canKeep(things) || !box.ready} loading={busy} onClick={() => void save('own')}>Keep this one just for me</Button>;

  return (
    <Screen title={row ? 'Edit your three' : 'Three good tides'} subtitle={until ? `Tucked in until ${until}` : undefined} footer={footer}>
      <Stack gap={4}>
        {!row && week.length > 0 && (
          <Section className="mt-0" title="From your week">
            <div className="flex flex-wrap gap-2">
              {week.map((p) => p.lines && <Chip key={p.id} selected={used(p.lines[0])} disabled={!used(p.lines[0]) && empty < 0} onClick={() => { if (p.lines && !used(p.lines[0])) change(empty, { text: p.lines[0], ...(p.lines[1] ? { why: p.lines[1] } : {}) }); }}>{p.lines[0]}</Chip>)}
            </div>
          </Section>
        )}
        {things.map((t, i) => (
          <Card key={i} tone={i === 2 ? 'accent' : undefined}>
            <div className="grid gap-3">
              <h2 className="flex items-center justify-between gap-2 font-display text-lg font-semibold text-ink"><span className="min-w-0">{titles[i]}</span>{i === 2 && <span aria-hidden="true">🐾</span>}</h2>
              <TextArea label={titles[i]} hideLabel
                value={t.text} onChange={(text) => change(i, { text })} placeholder={leads[i]} minRows={1} maxRows={6} maxLength={LIMITS.tide} showCount={t.text.length > 170} autoComplete="off" />
              {(t.text.trim() || t.why) && <TextArea className="rn-rise" label="Because…" optional value={t.why ?? ''} onChange={(why) => change(i, { why })} minRows={1} maxRows={6} maxLength={LIMITS.tide} showCount={(t.why?.length ?? 0) > 170} autoComplete="off" />}
              {i === 2 && !t.text && <Button variant="ghost" size="sm" className="-ml-2 justify-self-start" onClick={() => setNudge((n) => n + 1)}>{nudge < 0 ? 'Need a nudge?' : 'Another nudge'}</Button>}
              {i === 2 && !t.text && nudge >= 0 && <Chip className="justify-self-start" onClick={() => change(2, { text: `${leads[2].replace(/…$/, '')} ` })}>{leads[2]}</Chip>}
            </div>
          </Card>
        ))}
      </Stack>
    </Screen>
  );
}

export default function TidesWrite({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const today = useToday();
  const { carry } = useLaunch();
  const edit = nav.query.get('edit');
  const { pick, sets, tide, loading } = useOpenRound(who);
  // The round is decided once and stays the same while I write past midnight. A set of mine that turns up later (this
  // phone was still catching up, or I wrote it on another device) ends that; the one I am saving right now does not.
  const [fixed, setFixed] = useState<Round | null>(null);
  const [saving, setSaving] = useState(false);
  if (fixed && !saving && sets.mine.some((m) => m.round === fixed)) setFixed(null);
  else if (!fixed && !edit && !loading && pick) setFixed(pick.round);
  if (loading) return <Waiting title="Three good tides" />;
  if (edit) {
    const row = isRound(edit) ? sets.mine.find((m) => m.round === edit) : undefined;
    return row?.set ? <Cards who={who} round={row.round} row={row} /> : <Nothing title="Nothing in the reeds for that week." body="" />;
  }
  const round = fixed ?? pick?.round;
  if (round) return <Cards who={who} round={round} onSaving={setSaving} />;
  const next = nextOpening({ today, T: tide.T, mine: sets.mine.map((m) => m.round) });
  return (
    <Screen title="Three good tides">
      <EmptyState icon="🌾" title={tide.off ? 'No day for now' : `Next one opens ${weekdayName(weekdayOf(next))}.`} body="One good tide fits any day, though."
        action={<Button onClick={() => nav.go(carry('/one'), { replace: true })}>One good tide</Button>} />
    </Screen>
  );
}
