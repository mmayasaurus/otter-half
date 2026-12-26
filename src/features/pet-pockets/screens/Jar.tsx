// The comfort jar: draw a kind word, or fill it for someone (spec 3.6). Quiet on purpose: no confetti.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { sfx, haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, IconButton, PartnerGate, Screen, Section, TabPanel, Tabs, TextArea, cx, toast } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { Otter, useMyOtter } from '@/kits/pet-otter-kit';
import { addLine, draw, editLine, removeLine } from '../act/jar';
import type { DrawnLine } from '../act/jar';
import { pin } from '../act/keep';
import { JAR_PROMPTS } from '../content/jar';
import { S } from '../content/strings';
import { usePockets } from '../context';
import { useJarLines, useMeDoc } from '../data';
import { JAR_LINE_MAX } from '../limits';
import { EMPTY_JAR, canAddLine, drawsLeft, jarLevel } from '../logic/jar';
import { cleanText, textLength } from '../logic/text';
import type { JarLineDoc } from '../types';
import { JarArt } from '../ui/JarArt';

const quiet = (e: unknown): void => console.warn('pet-pockets: comfort jar', e);
const clip = (text: string): string => (textLength(text) > JAR_LINE_MAX ? [...text].slice(0, JAR_LINE_MAX).join('') : text);

export function Jar(): ReactNode {
  const nav = useNav();
  const tab = nav.query.get('tab') === 'fill' ? 'fill' : 'draw';
  return (
    <Screen title={S.jar.title}
      headerExtra={<Tabs idPrefix="pk-jar" fit label={S.jar.title} value={tab} onChange={(t) => nav.go(`/jar?tab=${t}`, { replace: true })}
        tabs={[{ value: 'draw', label: S.jar.draw }, { value: 'fill', label: S.jar.fill }] as const} />}>
      <TabPanel idPrefix="pk-jar" value={tab}>
        {tab === 'draw' ? <Draw /> : <PartnerGate body={S.jar.gate}>{(partner) => <Fill partner={partner} />}</PartnerGate>}
      </TabPanel>
    </Screen>
  );
}

const RISE_MS = 700;

function Draw(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const today = useToday();
  const reduced = useReducedMotion();
  const otterName = useMyOtter()?.name ?? S.myOtter;
  const gentle = useWarmth().gentleDay;
  const state = useMeDoc().data?.jar ?? EMPTY_JAR;
  const [line, setLine] = useState<DrawnLine | null>(null);
  const [tipping, setTipping] = useState(false);
  const [pinned, setPinned] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const reach = async (): Promise<void> => {
    if (tipping) return;
    setTipping(true);
    sfx.play('slide');
    haptics.light();
    try {
      const [got] = await Promise.all([draw(me.id, partner?.id ?? null), new Promise((r) => { setTimeout(r, reduced ? 0 : RISE_MS); })]);
      if (!alive.current || !got) return;
      setPinned(false);
      setLine(got);
      sfx.play('flip', { volume: 0.5 });
    } finally {
      if (alive.current) setTipping(false);
    }
  };

  if (line) {
    return (
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <Otter memberId={me.id} pose="sit" face="tender" size={96} />
        <figure data-testid="kind-word" className="pk-float-up bg-speckle m-0 w-full rounded-card border border-line bg-surface px-6 py-7 shadow-pop">
          <blockquote className="m-0 font-display text-2xl leading-snug [overflow-wrap:anywhere] select-text">{line.text}</blockquote>
          <figcaption className="mt-4 text-sm text-ink-2">{line.source === 'partner' ? S.jar.fromPartner(partner?.name ?? S.aPartner) : S.jar.fromOtter(otterName)}</figcaption>
        </figure>
        <div className="flex w-full gap-2">
          <Button className="flex-1" variant="secondary" disabled={pinned} onClick={() => { haptics.light(); setPinned(true); pin(line.keptId, true).catch(quiet); }}>{pinned ? S.jar.pinned : S.jar.pin}</Button>
          <Button className="flex-1" onClick={() => setLine(null)}>{S.jar.done}</Button>
        </div>
        {gentle && getFeature('pet-calm') && <Button variant="ghost" onClick={() => nav.open('pet-calm', '/?shelf=lee')}>{S.jar.lee}</Button>}
      </div>
    );
  }
  const left = drawsLeft(state, today);
  return (
    <div className="flex flex-col items-center gap-5 pt-4 text-center">
      <JarArt tipping={tipping} glowing={tipping} size={230} label={S.jar.art} />
      {left > 0 ? (
        <>
          <p className="max-w-[30ch] text-ink-2">{S.jar.lead}</p>
          <Button block size="lg" aria-disabled={tipping} onClick={() => { reach().catch(quiet); }}>{S.jar.ask}</Button>
        </>
      ) : (
        <>
          <p className="max-w-[34ch] text-ink-2">{S.jar.three}</p>
          <Button variant="secondary" onClick={() => nav.go('/kept?tab=words')}>{S.jar.toKept}</Button>
        </>
      )}
    </div>
  );
}

function Fill({ partner }: { partner: Member }): ReactNode {
  const me = useMe();
  const { online } = useConnection();
  const { afterSend } = usePockets();
  const all = useJarLines();
  const mine = useMemo(() => all.filter((l) => l.data.by === me.id).sort((a, b) => b.data.at - a.data.at || (a.id < b.id ? 1 : -1)), [all, me.id]);
  const [text, setText] = useState('');
  const [prompt, setPrompt] = useState(() => mine.length % JAR_PROMPTS.length);
  const [drop, setDrop] = useState(0);
  const level = jarLevel(mine.length);
  const left = JAR_LINE_MAX - textLength(text);

  const add = (): void => {
    if (!addLine(me.id, text)) return;
    setText('');
    setPrompt((p) => (p + 1) % JAR_PROMPTS.length);
    setDrop((n) => n + 1);
    sfx.play('pop');
    haptics.light();
    toast(online ? S.jar.dropped : `${S.jar.dropped} ${S.offlineLine}`, { key: 'pet-pockets.jar' });
    afterSend('jar');
  };
  const remove = (id: string): void => {
    const undo = removeLine(id);
    toast(S.jar.tookOut, { duration: 5_000, action: { label: S.jar.undo, onClick: undo } });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card tone="cove"><p>{S.jar.explain(partner.name)}</p></Card>
      <div className="flex justify-center"><JarArt key={drop} level={level} dropping={drop > 0} glowing={drop > 0} size={170} label={S.jar.artFill[level]} /></div>
      {canAddLine(mine.length) ? (
        <div>
          <TextArea label={S.jar.field(partner.name)} placeholder={JAR_PROMPTS[prompt]} value={text} onChange={(t) => setText(clip(t))} minRows={3} />
          <div className="mt-1 flex items-center justify-between gap-2">
            <Button size="sm" variant="ghost" onClick={() => setPrompt((p) => (p + 1) % JAR_PROMPTS.length)}>{S.jar.another}</Button>
            <span className={cx('nums text-sm', left <= 20 ? 'font-bold text-warn' : 'text-ink-2')} aria-hidden="true">{JAR_LINE_MAX - left} / {JAR_LINE_MAX}</span>
          </div>
          <p className="sr-only" role="status">{left === 20 || left === 0 ? S.slip.left(String(left)) : ''}</p>
          <Button className="mt-2" block size="lg" disabled={!cleanText(text, JAR_LINE_MAX).ok} onClick={add}>{S.jar.drop}</Button>
        </div>
      ) : <Card variant="inset"><p className="text-center">{S.jar.full}</p></Card>}
      {mine.length > 0 && (
        <Section title={S.jar.mine}>
          <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="my-lines">
            {mine.map((l) => <li key={l.id}><Line line={l} onRemove={() => remove(l.id)} /></li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Line({ line, onRemove }: { line: Doc<JarLineDoc>; onRemove(): void }): ReactNode {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null) {
    return (
      <Card padded="sm">
        <TextArea label={S.jar.edit} hideLabel autoFocus value={draft} onChange={(t) => setDraft(clip(t))} minRows={2} />
        <div className="mt-2 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>{S.jar.cancel}</Button>
          <Button size="sm" disabled={!cleanText(draft, JAR_LINE_MAX).ok} onClick={() => { if (draft !== line.data.text) editLine(line.id, draft); setDraft(null); }}>{S.jar.save}</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card padded="sm">
      <div className="flex items-start gap-1">
        <p className="min-w-0 flex-1 py-2 pl-1 [overflow-wrap:anywhere]">{line.data.text}</p>
        <IconButton label={S.jar.edit} icon={Pencil} onClick={() => setDraft(line.data.text)} />
        <IconButton label={S.jar.takeOut} icon={Trash2} onClick={onRemove} />
      </div>
    </Card>
  );
}
