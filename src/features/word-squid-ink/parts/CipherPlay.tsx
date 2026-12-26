// Playing a cipher (spec 3.4). It is given a board and callbacks, so notes and solo lines share it.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useQuietScreen } from '@/core/keepsakes';
import { Button, IconButton, Screen, cx } from '@/core/ui';
import type { CipherPuzzle } from '@/kits/word-puzzle-kit';
import { LetterKeyboard, useHowTo } from '@/kits/word-play-kit';
import { cipherWords, completeWords, readAll } from '../cells';
import { cipherBoard, cipherLetters, ideaPatch, ideaWord, inverse, lettersByFrequency, nextUnsolved, pushUndo } from '../cipher';
import type { MapPatch } from '../cipher';
import { t } from '../copy';
import { MODULE_ID } from '../rules';
import { HelpSheet, HowTo, OfflineChip, PlayMenu, useMoment } from './common';
import type { LetGo, OtterHelp } from './common';
import { InkNote } from './InkNote';
import { LetterStrip } from './LetterStrip';
import { WordIdeas } from './WordIdeas';

export interface CipherPlayProps {
  title: string;
  subtitle?: string;
  puzzle: CipherPuzzle;
  /** my guesses, cipher letter -> plain letter */
  map: Readonly<Record<string, string>>;
  locked: Readonly<Record<string, string>>;
  hint?: string;
  /** null: nobody here knows the key */
  otter: OtterHelp | null;
  otterNote?: string;
  letGo: LetGo;
  ideas: boolean;
  onIdeas: () => void;
  onPatch: (patch: MapPatch) => void;
  extra?: ReactNode;
  arriving?: boolean;
}

export function CipherPlay({ title, subtitle, puzzle, map, locked, hint, otter, otterNote, letGo, ideas, onIdeas, onPatch, extra, arriving }: CipherPlayProps) {
  useQuietScreen();
  const { cipherText } = puzzle;
  const board = useMemo(() => cipherBoard(puzzle, map, locked), [puzzle, map, locked]);
  const { guess, conflicts, full, solved } = board;
  const words = useMemo(() => cipherWords(cipherText, guess), [cipherText, guess]);
  const complete = useMemo(() => completeWords(words, conflicts), [words, conflicts]);
  const letters = useMemo(() => lettersByFrequency(cipherText), [cipherText]);
  const settled = useMemo(() => new Set(Object.keys(locked)), [locked]);
  const inUse = useMemo(() => Object.values(guess), [guess]);
  const [calm] = useState<ReadonlySet<string>>(() => new Set(Object.entries(guess).map(([c, p]) => c + p)));
  const [quiet] = useState(complete);

  const [picked, setPicked] = useState<{ c: string | null; word: number | null }>(() => ({ c: nextUnsolved(cipherText, guess, null), word: null }));
  const [undo, setUndo] = useState<MapPatch[]>([]);
  const [ideaFor, setIdeaFor] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [line, say] = useMoment();
  const howTo = useHowTo(`${MODULE_ID}.cipher`);
  const paper = useRef<HTMLDivElement>(null);
  const selected = picked.c;
  const over = solved;

  // The word to ask about: the one that was tapped, else the first one the letter is in that ideas can help with.
  const askable = useMemo(() => {
    const raw = words.map((w) => w.cells.map((c) => c.cipher ?? c.text).join(''));
    if (selected === null) return null;
    const tapped = picked.word === null ? null : raw[picked.word];
    if (tapped?.includes(selected)) return ideaWord(tapped);
    return raw.filter((w) => w.includes(selected)).map(ideaWord).find((w) => w !== null) ?? null;
  }, [words, picked.word, selected]);

  useEffect(() => {
    if (selected === null) return;
    const box = paper.current;
    const inWord = picked.word === null ? null : box?.querySelector<HTMLElement>(`[data-c="${selected}"][data-w="${picked.word}"]`);
    const el = inWord ?? box?.querySelector<HTMLElement>(`[data-c="${selected}"]`);
    if (!box || !el) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top < b.top) box.scrollBy({ top: r.top - b.top - 12, behavior: 'smooth' });
    else if (r.bottom > b.bottom) box.scrollBy({ top: r.bottom - b.bottom + 12, behavior: 'smooth' });
  }, [selected, picked.word]);

  const before = useRef(complete);
  useEffect(() => {
    const fresh = [...complete].some((id) => !before.current.has(id));
    before.current = complete;
    if (fresh && !solved) sfx.tone(523, 0.16, { volume: 0.25, delay: 0.12 });
  }, [complete, solved]);

  const apply = (patch: MapPatch) => {
    if (Object.keys(patch).length === 0) return;
    setUndo((stack) => pushUndo(stack, inverse(map, patch)));
    onPatch(patch);
  };
  const press = (p: string) => {
    if (selected === null) return say(t('pickLetter'));
    if (locked[selected]) {
      sfx.play('tap', { volume: 0.4, pitch: 0.7 });
      return say(t('settled'));
    }
    if (inUse.includes(p) && Object.values(locked).includes(p)) return say(t('taken', { l: p.toUpperCase() }));
    sfx.play('place');
    haptics.tap();
    apply({ [selected]: p });
    setPicked({ c: nextUnsolved(cipherText, { ...guess, [selected]: p }, selected), word: null });
  };
  const clear = () => {
    if (selected === null || !guess[selected]) return;
    if (locked[selected]) return say(t('settled'));
    sfx.play('slide', { volume: 0.5 });
    apply({ [selected]: null });
  };
  const back = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    sfx.play('slide', { volume: 0.5 });
    onPatch(last);
    setUndo(undo.slice(0, -1));
  };
  const step = (by: 1 | -1) => {
    const order = cipherLetters(cipherText);
    const at = selected === null ? 0 : order.indexOf(selected) + by;
    setPicked({ c: order[(at + order.length) % order.length], word: null });
  };
  const applyIdea = (word: string, idea: string) => {
    const patch = Object.fromEntries(Object.entries(ideaPatch(word, idea, guess)).filter(([c]) => !locked[c]));
    sfx.play('place');
    haptics.light();
    apply(patch);
    setPicked({ c: nextUnsolved(cipherText, { ...guess, ...patch } as Record<string, string>, selected), word: null });
    setIdeaFor(null);
  };

  const busy = help || howTo.open || ideaFor !== null;
  const keys = useRef({ step, back, busy });
  useEffect(() => {
    keys.current = { step, back, busy };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keys.current.busy || e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') keys.current.back();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') keys.current.step(1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') keys.current.step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const status = conflicts.size > 0
    ? t('standing', { l: [...conflicts].sort()[0].toUpperCase() })
    : full && !solved ? t('fullWrong') : null;
  return (
    <Screen
      title={title} subtitle={subtitle} scroll={false} padded={false}
      actions={
        <>
          <OfflineChip />
          <IconButton label={t('undo')} icon={Undo2} disabled={undo.length === 0} onClick={back} />
          <PlayMenu onHelp={() => setHelp(true)} onHowTo={howTo.show} letGo={letGo} />
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div ref={paper} className="sq-paper relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {extra && <div className="mb-3">{extra}</div>}
          <InkNote
            words={words} layout="cipher" label={t('note')} calm={calm} selected={over ? null : selected} conflicts={conflicts} locked={settled}
            complete={new Set([...complete].filter((id) => !quiet.has(id)))}
            onPick={(c, word) => { sfx.play('tap', { volume: 0.4 }); setPicked({ c, word }); }}
          />
          {hint && <p className="mt-4 text-sm font-bold text-ink-2">{t('hintLine', { h: hint })}</p>}
          {arriving && <span className="sq-blot pointer-events-none absolute inset-6 rounded-[45%_55%_60%_40%/55%_45%_55%_45%] bg-ink" aria-hidden="true" />}
          {solved && <span className="sq-drain absolute inset-0 bg-gradient-to-b from-transparent to-pearl-soft" aria-hidden="true" />}
        </div>
        <div className="flex-none border-t border-line bg-surface">
          <div className="flex min-h-11 items-center gap-2 px-3 pt-1">
            <p role="status" className={cx('min-w-0 flex-1 text-sm leading-5', status ? 'font-bold text-ink' : 'text-ink-2')}>
              {line ?? status ?? (selected && (locked[selected] ? t('settled') : `${selected.toUpperCase()} → ${(guess[selected] ?? '?').toUpperCase()}`))}
            </p>
            {ideas && (
              <Button
                size="sm" variant="ghost" icon={Lightbulb} disabled={!askable || over}
                onClick={() => { onIdeas(); setIdeaFor(askable); }}
              >
                {t('ideas')}
              </Button>
            )}
          </div>
          <LetterStrip letters={letters} guess={guess} locked={settled} conflicts={conflicts} selected={over ? null : selected} onPick={(c) => { sfx.play('tap', { volume: 0.4 }); setPicked({ c, word: null }); }} />
        </div>
        <LetterKeyboard
          onKey={press} onBackspace={clear} onEnter={() => setPicked({ c: nextUnsolved(cipherText, guess, selected), word: null })}
          enterLabel={t('next')} dimmed={inUse} disabled={over} captureHardware={!busy}
        />
      </div>
      <HelpSheet open={help} onClose={() => setHelp(false)} otter={otter} note={otterNote} onRead={() => readAll(words, 'cipher')} />
      <HowTo seal="cipher" open={howTo.open} onClose={howTo.hide} />
      <WordIdeas word={ideaFor} guess={guess} onClose={() => setIdeaFor(null)} onUse={(idea) => ideaFor && applyIdea(ideaFor, idea)} />
    </Screen>
  );
}
