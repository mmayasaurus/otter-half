// The main screen: one column, and a block with nothing in it is not there.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { link, useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { Button, Card, ListRow, Section, Skeleton } from '@/core/ui';
import { islandFill } from '@/kits/rpg-art-world';
import { hash32, rollInt, rollKey } from '@/kits/rpg-engine';
import type { Id, SceneDef } from '@/kits/rpg-engine';
import { rpgLinks, useRun, useYarn } from '@/kits/rpg-save';
import type { QuestDoc } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { available, currentIndex, isVisitId } from './errands';
import { advanced } from './evidence';
import { Jobs, Strip } from './Jobs';
import { DAY_LINES, EVENING_LINES, FLAG_DAY_LINES, FLAG_LINES, REGION_FLAG_LINES } from './lines';
import { Margin } from './Margin';
import { jobOf, openScenesOf } from './normalize';
import { PairForm } from './PairForm';
import { Banner, ChalkPanel, Giver, Pennant, RopeDots, TINT, enter, usePace } from './parts';
import { useAct, useSlate } from './context';
import type { Slate as SlateData } from './context';
import { T, say, sayText } from './strings';
import { parseVisitId } from './tending';

const STAMP_LINE_MS = 4000;
const ASKING = 3;
/** The column has its own gaps. */
const FLUSH = { marginTop: 0 };

/** One line for the date, the same on both phones. */
export function lineOfDay({ flags, campaign, today }: Pick<SlateData, 'flags' | 'campaign' | 'today'>): string {
  const set = flags.length ? FLAG_DAY_LINES : campaign.linesTied.includes('ch9') ? EVENING_LINES : DAY_LINES;
  return set[rollInt(campaign.seed, rollKey('slate', today, 0, 'party', 'pick'), set.length)]!;
}

function Flag({ quest, order }: { quest: QuestDoc; order: number }): ReactNode {
  const { index, regionName, desk, online, plays } = useSlate();
  const nav = useNav();
  const run = useRun(quest.runId ?? '');
  const { busy, act } = useAct();
  const { regionId, sceneId } = parseVisitId(quest.questId)!;
  const region = regionName(regionId);
  const title = index?.get<SceneDef>('scene', sceneId)?.title;
  if (!title) return null;
  const open = run?.status === 'open';
  const own = REGION_FLAG_LINES[regionId];
  // the island speaks for the first flag, anybody may speak for the second
  const line = own && order === 0 ? own : FLAG_LINES[hash32(quest.questId) % FLAG_LINES.length]!;
  const visit = (): void => {
    void act('visit', async () => {
      const id = open ? run.id : await desk.rpg.openRun({ kind: 'scene', defId: sceneId, origin: { questId: quest.questId }, returnTo: link('rpg-quests') });
      enter(nav, id, 'scene');
    });
  };
  return (
    <Card data-testid="flag" padded="md">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Pennant color={islandFill(regionId)} size={44} />
        <div className="min-w-32 flex-1">
          <p className="text-sm font-semibold text-adventure">{region}</p>
          <h3 className="font-display text-lg leading-tight font-semibold wrap-break-word">{title}</h3>
        </div>
        {plays('scene') && (
          <Button variant="secondary" loading={busy !== null} disabled={!online} aria-label={say(open ? T.goBackInName : T.visitName, { region, title })} onClick={visit}>{say(open ? T.goBackIn : T.visit)}</Button>
        )}
      </div>
      <p className="mt-2 text-sm leading-snug text-ink-2">{sayText(line, { region })} {say(plays('scene') ? T.aboutAMinute : T.unpacking)}</p>
    </Card>
  );
}
function Flags(): ReactNode {
  const { flags, index } = useSlate();
  const pace = usePace();
  const known = flags.filter((q) => index?.has('scene', parseVisitId(q.questId)?.sceneId ?? ''));
  return (
    <AnimatePresence initial={false}>
      {known.length > 0 && (
        <motion.div key="flags" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <Section title={say(T.flagsTitle)}>
            <ul className="flex flex-col gap-3">
              <AnimatePresence initial={false}>
                {known.map((q, i) => (
                  // a visited flag folds in two and slides under the slate
                  <motion.li key={q.questId} exit={pace === 'normal' ? { scaleY: 0.1, y: 60, opacity: 0, height: 0 } : { opacity: 0 }} transition={{ duration: pace === 'normal' ? 0.5 : 0.15 }}>
                    <Flag quest={q} order={i} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </Section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Going(): ReactNode {
  const { quests, errands, packs, index } = useSlate();
  const nav = useNav();
  const active = [...quests.values()].filter((q) => q.state === 'active' && !isVisitId(q.questId)).sort((a, b) => a.startedAt - b.startedAt);
  if (!active.length) return null;
  if (packs === 'loading' && !index) return <Section title={say(T.goingTitle)} style={FLUSH}><Skeleton variant="card" height={72} /></Section>;
  return (
    <Section title={say(T.goingTitle)} style={FLUSH}>
      <Card padded={false}>
        {active.map((quest) => {
          const errand = errands.find((e) => e.id === quest.questId);
          if (!errand) {
            const line = packs === 'ready' ? T.rewritten : packs === 'loading' ? null : T.outOfRange;
            return line ? <ListRow key={quest.questId} clamp={false} leading={<Giver id={undefined} size={44} />} title={say(line)} /> : <div key={quest.questId} className="p-3"><Skeleton height={44} /></div>;
          }
          const n = errand.steps.length;
          const i = currentIndex(errand, quest);
          const done = i < 0 ? n : i;
          return (
            <ListRow
              key={quest.questId} clamp={false} chevron leading={<Giver id={errand.giver} size={44} />} title={errand.title}
              subtitle={<><span className="block">{i < 0 ? say(T.allSteps) : errand.steps[i]!.text}</span><span className="nums mt-1 flex items-center gap-2 font-semibold"><RopeDots done={done} n={n} />{say(T.stepOf, { i: Math.min(n, done + 1), n })}</span></>}
              onClick={() => nav.go(`/e/${encodeURIComponent(errand.id)}`)}
            />
          );
        })}
      </Card>
    </Section>
  );
}

function Asking(): ReactNode {
  const { errands, quests, flagsOf, packs, retry } = useSlate();
  const nav = useNav();
  const [all, setAll] = useState(false);
  const open = available(errands, quests, flagsOf);
  const shown = all ? open : open.slice(0, ASKING);
  const lost = packs === 'missing';
  if (!open.length && packs === 'ready') return null;
  return (
    <Section title={say(T.askingTitle)} style={FLUSH}>
      {open.length > 0 && (
        <Card padded={false}>
          {shown.map((e) => (
            <ListRow key={e.id} clamp={false} chevron leading={<Giver id={e.giver} size={44} />} title={e.title} subtitle={e.blurb} onClick={() => nav.go(`/e/${encodeURIComponent(e.id)}`)} />
          ))}
        </Card>
      )}
      {open.length > shown.length && <Button block variant="ghost" iconRight={ChevronDown} onClick={() => setAll(true)}>{say(T.moreAsking, { n: open.length - shown.length })}</Button>}
      {packs === 'loading' && <Skeleton variant="card" height={72} />}
      {lost && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2">
          <p className="min-w-40 flex-1 text-sm text-ink-2">{say(T.outOfRange)}</p>
          <Button size="sm" variant="secondary" onClick={retry}>{say(T.tryAgain)}</Button>
        </div>
      )}
    </Section>
  );
}

function PartnerSide(): ReactNode {
  const { partnerBoard, partnerId, nameOf, index } = useSlate();
  const [open, setOpen] = usePref('rpg-quests.partnerOpen', false);
  const titles = (partnerBoard?.jobs ?? []).flatMap((s) => { const job = jobOf(index, s.jobId); return job ? [{ seq: s.seq, title: job.title }] : []; });
  if (!partnerId || !titles.length) return null;
  return (
    <section>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center justify-between gap-2 px-1 text-start font-display text-lg font-semibold">
        <span className="min-w-0 wrap-break-word">{say(T.partnerSide, { partner: nameOf(partnerId) })}</span>
        <ChevronDown size={20} aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ChalkPanel>
          <ul className="px-4 py-2">{titles.map((t) => <li key={t.seq} className="py-1.5 font-display leading-tight">{t.title}</li>)}</ul>
        </ChalkPanel>
      )}
    </section>
  );
}

function Foot(): ReactNode {
  const { campaign, index, flagsOf, party, meId, desk, online, plays } = useSlate();
  const nav = useNav();
  const { busy, act } = useAct();
  const finale = useYarn({ chapterId: 'ch9', limit: 1000 });
  // the last knot was tied, and only by the other paw
  const late = (sceneId: Id): boolean => {
    const at = finale.filter((e) => e.data['defId'] === sceneId && advanced(e));
    return party.me !== undefined && at.length > 0 && !at.some((e) => e.by === meId || e.by === 'both');
  };
  const open = index && plays('scene') ? openScenesOf(index).filter((s) => campaign.linesTied.includes(s.chapterId)
    && (s.kind === 'later' ? flagsOf(s.chapterId)['sys-unsaid'] !== 1 : late(s.sceneId))) : [];
  const go = (sceneId: Id): void => {
    void act(sceneId, async () => enter(nav, await desk.rpg.openRun({ kind: 'scene', defId: sceneId, origin: { free: true }, returnTo: link('rpg-quests'), key: sceneId }), 'scene'));
  };
  return (
    <Card padded={false}>
      <ListRow leading="🗂️" title={say(T.folder)} chevron onClick={() => nav.go('/folder')} />
      {open.map((s) => <ListRow key={s.sceneId} clamp={false} leading="🕯️" title={s.title} subtitle={say(T.alwaysOpen)} chevron disabled={!online || busy !== null} onClick={() => go(s.sceneId)} />)}
    </Card>
  );
}

export function Slate({ margin }: { margin: boolean }): ReactNode {
  const slate = useSlate();
  const nav = useNav();
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onLine = useCallback((line: string): void => {
    clearTimeout(timer.current);
    setSaid(line);
    timer.current = setTimeout(() => setSaid(null), STAMP_LINE_MS);
  }, []);
  return (
    <>
      <RpgScreen
        title={say(T.title)} subtitle={said ?? lineOfDay(slate)} back={rpgLinks.hub()} regionId="pebble-harbor" tint={TINT}
        party={slate.view} {...(slate.names ? { names: slate.names } : {})} banner={<Banner />}
      >
        <div className="flex flex-col gap-5 pb-4">
          <Strip />
          <Flags />
          <Jobs onLine={onLine} />
          <PairForm />
          <Going />
          <Asking />
          <PartnerSide />
          <Foot />
        </div>
      </RpgScreen>
      <Margin open={margin} onClose={nav.back} />
    </>
  );
}
