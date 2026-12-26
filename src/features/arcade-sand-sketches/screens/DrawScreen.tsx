import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Droplets, Eraser, FlipHorizontal2, Lightbulb, Redo2, Shuffle, Trash2, Undo2 } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { day } from '@/core/services';
import { Badge, Button, Card, IconButton, PartnerGate, Screen, confirmDialog, cx } from '@/core/ui';
import { SEA_TOKENS, SeaTokenIcon } from '@/kits/arcade-board-kit';
import { COPY } from '../content/copy';
import { PROMPTS, promptOfTheDay } from '../content/prompts';
import type { DraftDoc } from '../data/model';
import { EMPTY_DRAFT, draftInks, inksToMask, packInks, saveDraft, useDebouncedSave, useDraft, usePeople } from '../data/store';
import { InkBoard } from '../editor/InkBoard';
import { RepairSheet } from '../editor/RepairSheet';
import { GIFT_SIZE, UNDO_MAX, VALIDATE_DEBOUNCE_MS } from '../logic/constants';
import type { Given } from '../logic/solver';
import { validatePicture, type Validation } from '../logic/validate';
import { INKS, inkFill } from '../render/palette';
import { Blank } from '../ui/Frame';

export function DrawScreen() {
  const { draft, loading } = useDraft();
  return loading ? <Blank /> : <Editor saved={draft ?? EMPTY_DRAFT} />;
}

interface Picture { inks: Uint8Array; givens: Given[] }

export function fairWords(v: Validation): string {
  if (v.kind === 'thin') return COPY.thin;
  if (v.kind === 'full') return COPY.full;
  return v.kind === 'fair' ? COPY.fair(v.grade) : COPY.stuck(v.unknown.length);
}

function Editor({ saved }: { saved: DraftDoc }) {
  const nav = useNav();
  const me = useMe();
  const { partnerName } = usePeople();
  const [picture, setPicture] = useState<Picture>(() => ({ inks: draftInks(saved), givens: saved.givens }));
  const [past, setPast] = useState<Picture[]>([]);
  const [future, setFuture] = useState<Picture[]>([]);
  const [ink, setInk] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [prompt, setPrompt] = useState(saved.prompt);
  const [idea, setIdea] = useState<number | null>(null);
  const [fixing, setFixing] = useState(false);
  const [checked, setChecked] = useState<Validation>(() => validatePicture(inksToMask(picture.inks), GIFT_SIZE, picture.givens));
  const { inks, givens } = picture;

  const { save, flush } = useDebouncedSave<DraftDoc>(useCallback((d) => saveDraft(me.id, d), [me.id]));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    save({ ...saved, inks: packInks(inks), givens, prompt });
  }, [inks, givens, prompt, save, saved]);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(validatePicture(inksToMask(inks), GIFT_SIZE, givens)), VALIDATE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [inks, givens]);

  const now = useRef(picture);
  now.current = picture;
  const put = (next: Picture): void => { now.current = next; setPicture(next); };
  const keep = (): void => { setPast((p) => [...p, now.current].slice(-UNDO_MAX)); setFuture([]); };
  /** What the sand looked like when the finger came down; a stroke that changed nothing leaves no undo step. */
  const before = useRef(picture);
  const paint = (grains: number[]): void => {
    const next = Uint8Array.from(now.current.inks);
    for (const i of grains) {
      next[i] = ink;
      if (mirror) next[i - (i % GIFT_SIZE) + (GIFT_SIZE - 1 - (i % GIFT_SIZE))] = ink;
    }
    if (next.some((v, i) => v !== now.current.inks[i])) put({ inks: next, givens: [] });
  };
  const travel = (from: Picture[], setFrom: (p: Picture[]) => void, setTo: (f: (p: Picture[]) => Picture[]) => void): void => {
    const target = from.at(-1);
    if (!target) return;
    const old = now.current;
    setFrom(from.slice(0, -1));
    setTo((list) => [...list, old]);
    put(target);
    sfx.play('tap', { volume: 0.6 });
  };
  const clear = async (): Promise<void> => {
    if (!await confirmDialog({ title: COPY.smoothTitle, body: COPY.smoothBody, confirmLabel: 'Clear it' })) return;
    keep();
    put({ inks: new Uint8Array(GIFT_SIZE * GIFT_SIZE), givens: [] });
  };
  const words = fairWords(checked);
  const fair = checked.kind === 'fair';
  const empty = !inks.some(Boolean);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const seam = {
      draw: (art: string[]): void => {
        keep();
        put({ inks: Uint8Array.from([...art.join('')].map((ch) => (ch === '.' ? 0 : Number(ch) || 1))), givens: [] });
      },
    };
    window.__ss = seam;
    return () => { if (window.__ss === seam) delete window.__ss; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen
      title={`Draw one for ${partnerName}`} subtitle="Ten by ten grains of sand"
      footer={(
        <PartnerGate compact title="Two paws needed" body="Your drawing keeps as a draft until your partner has joined.">
          <Button block size="lg" disabled={!fair} onClick={() => { flush(); nav.go('/draw/wrap'); }}>Wrap it</Button>
        </PartnerGate>
      )}
    >
      <div className="flex flex-col gap-3 pb-3 pt-3">
        <InkBoard
          size={GIFT_SIZE} inks={inks} givens={givens} unknown={checked.kind === 'stuck' ? checked.unknown : undefined} label="Your drawing"
          onStart={() => { before.current = now.current; }} onPaint={paint}
          onEnd={() => { const old = before.current; if (old.inks !== now.current.inks) { setPast((p) => [...p, old].slice(-UNDO_MAX)); setFuture([]); } }}
        />
        <div className="flex min-h-11 items-center justify-center gap-2 text-center" role="status" data-testid="ss-fair" data-kind={checked.kind}>
          {fair ? <Badge tone="good" icon={<Check size={14} />}>{words}</Badge> : (
            <span className={cx('text-sm font-bold', checked.kind === 'stuck' ? 'text-cove' : 'text-ink-2')}>
              {checked.kind === 'stuck' && <Droplets size={16} className="mr-1 inline" aria-hidden="true" />}{words}
            </span>
          )}
          {checked.kind === 'stuck' && <Button className="flex-none whitespace-nowrap" size="sm" variant="secondary" onClick={() => setFixing(true)}>See fixes</Button>}
        </div>
        <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Ink">
          {INKS.map((id, k) => (
            <button
              key={id} type="button" role="radio" aria-checked={ink === k + 1} aria-label={SEA_TOKENS[id].name} onClick={() => setInk(k + 1)}
              className={cx('flex h-12 items-center justify-center rounded-control transition-transform ease-squish active:scale-90', ink === k + 1 && 'outline-3 outline-offset-2 outline-ink')}
              style={{ backgroundColor: inkFill(k + 1) }}
            >
              <SeaTokenIcon id={id} size={26} />
            </button>
          ))}
          <button
            type="button" role="radio" aria-checked={ink === 0} aria-label="Eraser" onClick={() => setInk(0)}
            className={cx('flex h-12 items-center justify-center rounded-control bg-surface-2 active:scale-90', ink === 0 && 'outline-3 outline-offset-2 outline-ink')}
          >
            <Eraser size={22} />
          </button>
        </div>
        <div className="flex items-center justify-between gap-1">
          <IconButton label="Undo" icon={Undo2} variant="soft" disabled={!past.length} onClick={() => travel(past, setPast, setFuture)} />
          <IconButton label="Redo" icon={Redo2} variant="soft" disabled={!future.length} onClick={() => travel(future, setFuture, setPast)} />
          <Button variant={mirror ? 'primary' : 'secondary'} icon={FlipHorizontal2} aria-pressed={mirror} onClick={() => setMirror((m) => !m)}>Mirror</Button>
          <Button variant="ghost" icon={Trash2} disabled={empty} onClick={() => void clear()}>Clear</Button>
        </div>
        {idea === null ? (
          <Button variant="ghost" icon={Lightbulb} onClick={() => setIdea(promptOfTheDay(day.today()))}>{prompt ? `Idea: ${prompt}` : 'Need an idea?'}</Button>
        ) : (
          <Card variant="flat" tone="shell" padded="sm">
            <p className="text-balance text-center font-display text-lg" data-testid="ss-idea">{PROMPTS[idea]}</p>
            <div className="mt-2 flex justify-center gap-2">
              <Button size="sm" variant="ghost" icon={Shuffle} onClick={() => setIdea((idea + 1) % PROMPTS.length)}>Another</Button>
              <Button size="sm" variant="secondary" onClick={() => { setPrompt(PROMPTS[idea]); setIdea(null); }}>Use this</Button>
              <Button size="sm" variant="ghost" onClick={() => { setPrompt(undefined); setIdea(null); }}>No idea needed</Button>
            </div>
          </Card>
        )}
      </div>
      <RepairSheet
        open={fixing} inks={inks} ink={ink || 1} partnerName={partnerName} onClose={() => setFixing(false)}
        onInks={(next) => { keep(); put({ inks: next, givens: [] }); }} onGivens={(cells) => { keep(); put({ inks: now.current.inks, givens: cells }); }}
      />
    </Screen>
  );
}
