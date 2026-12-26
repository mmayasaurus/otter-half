// Lost and Settled: a cabinet of the small lost things, and what they taught (spec 3.7, 4.8).
import { useEffect, useMemo, useState, type JSX } from 'react';
import { ChevronDown } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, cx, EmptyState, Sheet, Skeleton, toast } from '@/core/ui';
import { LooseEnd } from '@/kits/rpg-art-world';
import { altText, behaviorRules, explainOrder, hasChapter, useContent } from '@/kits/rpg-content';
import { hash32, type ContentIndex, type Id, type KeepDef, type LooseEndDef } from '@/kits/rpg-engine';
import { useCampaign, useCodex, useCounters, useStations } from '@/kits/rpg-save';
import { SignalNotice } from './Chapter';
import { day, Margin } from './bits';
import { FAMILY_MARGIN } from './content/margins';
import { SHAPE_FALLBACK, SHAPE_HINT, SILHOUETTE_TOASTS } from './content/rules';
import { say } from './content/strings';
import { cabinet, type Shelf, type Slot } from './logic/cabinet';
import { slotPath } from './logic/resolve';
import { chaptersSoFar, useBook, useHomes } from './sources';

const NONE: readonly string[] = [];
const ORDERS = 3;

/** The core, and the chapters reached so far only when somebody in the codex is not from the core. */
function useCabinet() {
  const codex = useCodex('looseEnd');
  const core = useContent();
  const { campaign } = useCampaign();
  const strangers = core.index !== null && Object.keys(codex).some((id) => !core.index!.has('looseEnd', id));
  const ids = useMemo(() => {
    if (!strangers || !campaign) return NONE;
    return [...new Set([...chaptersSoFar(campaign, null).map((c) => c.id), campaign.chapterId])].filter(hasChapter);
  }, [strangers, campaign]);
  const book = useBook(ids);
  const homes = useHomes(ids);
  const { index } = book;
  const view = useMemo(() => (index ? cabinet(index, codex) : null), [index, codex]);
  return { codex, book, homes, view };
}

export function Settled({ open }: { open?: { family: string; tier: number } | undefined }): JSX.Element {
  const nav = useNav();
  const { codex, book, homes, view } = useCabinet();
  const settled = useCounters()['rpg.settled'] ?? 0;
  const hearth = useStations().hearth?.level ?? 1;
  const [dust, setDust] = useState(false);
  const slot = open && view?.shelves.find((s) => s.family.id === open.family)?.slots.find((t) => t.tier === open.tier);
  const lost = open !== undefined && view !== null && !slot?.face;
  useEffect(() => { if (lost) nav.go('/settled', { replace: true }); }, [lost, nav]);

  if (Object.keys(codex).length === 0) return <EmptyState icon="🧦" title={say('settled.empty.title')} body={say('settled.empty.body')} />;
  const c = book.index;
  const dusty = view?.shelves.filter((s) => !s.met) ?? [];
  return (
    <div className="flex flex-col gap-4" data-testid="cabinet">
      <h2 className="sr-only">{say('tab.settled')}</h2>
      {settled > 0 && <p className="chron-said px-1 text-lg">{say('settled.count', { n: settled })}</p>}
      {book.offline && <SignalNotice retry={book.retry} />}
      {!c || !view ? !book.offline && <><Skeleton height={150} /><Skeleton height={150} /></> : (
        <>
          {view.shelves.filter((s) => s.met).map((s) => <Board key={s.family.id} shelf={s} c={c} margin={hearth >= 4} onOpen={(t) => nav.go(slotPath(s.family.id, t))} />)}
          {view.unknown.length > 0 && (
            <Card as="section" data-testid="unlabeled">
              <ul className="flex flex-col gap-2">
                {view.unknown.map((u) => (
                  <li key={u.id}><p className="font-bold">{say('settled.unlabelled')}</p><p className="text-sm text-ink-2">{say('settled.unlabelled.line', { day: day(u.firstAt), n: u.count })}</p></li>
                ))}
              </ul>
            </Card>
          )}
          {dusty.length > 0 && (
            <button type="button" className="chron-dust" aria-expanded={dust} onClick={() => { setDust((v) => !v); sfx.play('slide', { volume: 0.4 }); }}>
              <span className="min-w-0 flex-1">{say('settled.dust')}</span><ChevronDown size={20} aria-hidden="true" className={cx('shrink-0 transition-transform', !dust && '-rotate-90')} />
            </button>
          )}
          {dust && dusty.map((s) => <Board key={s.family.id} shelf={s} c={c} margin={false} onOpen={() => undefined} />)}
        </>
      )}
      <Sheet open={slot?.face !== undefined} onClose={nav.back} label={slot?.face?.name ?? say('tab.settled')}>
        {c && slot?.face && <Specimen slot={slot} face={slot.face} c={c} homes={homes} />}
      </Sheet>
    </div>
  );
}

const MITTEN = 'le-lone-mitten';
const SOCK = 'le-odd-sock';

function Board({ shelf, c, margin, onOpen }: { shelf: Shelf; c: ContentIndex; margin: boolean; onOpen(tier: number): void }): JSX.Element {
  const { family, slots, learned } = shelf;
  const rules = behaviorRules(shelf.behavior);
  const faces = slots.map((s) => s.face?.id);
  const pair = faces.includes(SOCK) && faces.includes(MITTEN); // they look at each other
  return (
    <Card as="section" padded="sm" data-shelf={family.id}>
      <h3 className="px-1 font-display text-lg font-semibold">{shelf.met ? family.name : say('settled.unknown', { shape: SHAPE_HINT[family.id] ?? SHAPE_FALLBACK })}</h3>
      <ul className="chron-slots">
        {slots.map((s) => (
          <li key={s.tier}>
            {s.face ? (
              <button type="button" className="chron-slot" data-slot={`${family.id}-${s.tier}`} onClick={() => onOpen(s.tier)}>
                <LooseEnd
                  defId={s.face.id} family={s.face.family} tier={s.tier} art={s.face.art} mood="settled" size={72} still decorative
                  facing={pair && s.face.id === SOCK ? 'right' : 'left'}
                />
                <span className="chron-slotname">{s.face.name}</span>
              </button>
            ) : (
              <button type="button" className="chron-slot chron-unmet" data-slot={`${family.id}-${s.tier}`} onClick={() => toast(SILHOUETTE_TOASTS[hash32(`${family.id}${s.tier}`) % SILHOUETTE_TOASTS.length]!, { key: 'yarn-slot' })}>
                <LooseEnd defId={`${family.id}-${s.tier}`} family={family.id} tier={s.tier} mood="settled" size={72} silhouette still decorative />
                <span className="chron-slotname text-ink-2">{say('settled.notmet')}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {learned > 0 && (
        <dl className="chron-rule" data-learned={learned}>
          <dt>{say('settled.habit')}</dt><dd>{rules.rule}</dd>
          <dt>{say('settled.answer')}</dt><dd className={cx(learned < 2 && 'italic text-ink-2')}>{learned < 2 ? say('settled.answer.later') : rules.answer}</dd>
        </dl>
      )}
      {margin && FAMILY_MARGIN[family.id] && <Margin className="mt-2">{FAMILY_MARGIN[family.id]!}</Margin>}
    </Card>
  );
}

function Specimen({ slot, face, c, homes }: { slot: Slot; face: LooseEndDef; c: ContentIndex; homes: Readonly<Record<Id, Id>> }): JSX.Element {
  const [tug, setTug] = useState(0);
  const codexLine = c.line(`codex-${face.id}`);
  const keep = c.get<KeepDef>('keep', face.becomes);
  const region = (id: Id): string | undefined => (homes[id] && c.has('region', homes[id]) ? c.region(homes[id]).name : undefined);
  const habits = face.ai.slice(0, ORDERS).map((o) => explainOrder(c, o, 'looseEnd'));
  return (
    <div className="flex flex-col gap-4 pb-4" data-testid="specimen">
      <div className="flex flex-col items-center gap-1 text-center">
        <button type="button" className="rounded-card" aria-label={say('settled.wobble', { name: face.name })} onClick={() => { setTug((n) => n + 1); sfx.play('pop', { volume: 0.5 }); haptics.light(); }}>
          <LooseEnd defId={face.id} family={face.family} tier={slot.tier} art={face.art} name={face.name} title={altText(c, 'looseEnd', face.id)} mood="settled" size={120} tug={tug} />
        </button>
        <h2 className="font-display text-2xl leading-tight font-semibold">{face.name}</h2>
        {codexLine && <p className="chron-said max-w-[20rem] leading-snug">{codexLine}</p>}
        <p className="text-sm font-semibold text-ink-2">{say('settled.first', { day: day(slot.firstAt) })} · {say('settled.times', { n: slot.count })}</p>
        {keep && <p className="text-sm">{say('settled.became', { keep: keep.name })}</p>}
      </div>
      {habits.length > 0 && (
        <section>
          <h3 className="font-bold">{say('settled.does')}</h3>
          <ul className="mt-1 flex flex-col gap-1.5">{habits.map((h) => <li key={h} className="rounded-control bg-surface-2 px-3 py-2 text-sm leading-snug">{h}</li>)}</ul>
        </section>
      )}
      {slot.cousins.length > 0 && (
        <section data-testid="cousins">
          <h3 className="font-bold">{say('settled.cousins')}</h3>
          <ul className="mt-1 flex flex-col gap-1">
            {slot.cousins.map(({ def }) => (
              <li key={def.id} className="flex items-center gap-3">
                <LooseEnd defId={def.id} family={def.family} tier={slot.tier} art={def.art} mood="settled" size={56} still decorative />
                <span><span className="block font-semibold">{def.name}</span>{region(def.id) && <span className="block text-sm text-ink-2">{region(def.id)}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
