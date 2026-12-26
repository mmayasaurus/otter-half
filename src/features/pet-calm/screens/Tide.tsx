// Let the tide take it. The words live in this component's state and nowhere else: not in a document, a
// preference, the address, a draft or a log. Do not add a way to bring them back.
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, TextArea, toast } from '@/core/ui';
import { useQuery } from '../bridge';
import { DONE_LINES, RELEASE_LINES, TIDE_COPY, VENT_PROMPTS } from '../content/lines';
import { COUNT_AFTER } from '../logic/care';
import { doneTarget } from '../logic/params';
import { useRunClock, useRunner } from '../store';
import { SafetyLine } from '../ui/LeeShelf';
import { WaterLine } from '../ui/WaterLine';

const MAX = 2000;
const NEARLY = 1900;
const SINK_MS = 1600;
const FADE_MS = 300;
const LINE_MS = 2500;
const AWAY_MS = 120_000;
const DRIFT_LINES = 8;

const pick = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)];

/** The written block, cut into lines for the way down. Purely for show. */
function toLines(text: string): string[] {
  return text.split('\n').flatMap((part) => part.match(/.{1,38}(\s|$)|.{1,38}/g) ?? []).map((l) => l.trim()).filter(Boolean).slice(0, DRIFT_LINES);
}

export function Tide() {
  const nav = useNav();
  const query = { ...useQuery(), lee: '1' };
  const reduced = useReducedMotion();
  const runner = useRunner(query);
  const promiseId = useId();
  const [text, setText] = useState('');
  const [prompt] = useState(() => pick(VENT_PROMPTS));
  const [sinking, setSinking] = useState<string[] | null>(null);
  const [wave, setWave] = useState(0);
  const [line, setLine] = useState('');
  const hadText = useRef(false);
  const gone = useRef(false);
  const words = useRef(text);
  words.current = text;

  const { start } = useRunClock({
    countAfterSec: COUNT_AFTER.tide,
    onFinish: (summary) => {
      const counted = runner.finish({ tool: 'tide', ref: 'tide', summary, extra: { hadText: hadText.current } }, { variant: {}, stay: true });
      if (counted) toast(pick(DONE_LINES.tide), { tone: 'cove', icon: '🌙' });
    },
  });
  useEffect(() => start(), [start]);

  useEffect(() => {
    if (!sinking) return;
    const t = setTimeout(() => setSinking(null), reduced ? FADE_MS : SINK_MS + DRIFT_LINES * 60);
    return () => clearTimeout(t);
  }, [sinking, reduced]);
  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => setLine(''), LINE_MS);
    return () => clearTimeout(t);
  }, [line]);

  // Left lying around for two minutes: gone when I look again.
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt > AWAY_MS) {
        if (words.current !== '') setLine(TIDE_COPY.away);
        setText('');
      }
      hiddenAt = null;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const letGo = () => {
    haptics.light();
    sfx.play('splash', { volume: 0.25 });
    setWave((n) => n + 1);
    if (text.trim() === '') return;
    hadText.current = true;
    setSinking(toLines(text));
    setText('');
    setLine(pick(RELEASE_LINES));
  };
  const leave = () => {
    const target = doneTarget(query, () => false);
    if (gone.current) return;
    gone.current = true; // Back is not instant, and a second tap would step over the shelf
    if (target.to === 'inside') nav.go(target.path, { replace: true });
    else nav.back();
  };

  return (
    <Screen
      title={TIDE_COPY.title}
      back={leave}
      footer={
        <div className="flex flex-col gap-1">
          <Button block size="lg" onClick={letGo}>{TIDE_COPY.letGo}</Button>
          <Button block variant="ghost" onClick={leave}>{TIDE_COPY.back}</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-4" data-still={reduced ? 'true' : undefined}>
        <p id={promiseId} className="text-base leading-snug text-ink-2">{TIDE_COPY.promise}</p>
        <div className="relative">
          <TextArea
            label={TIDE_COPY.field}
            value={text}
            onChange={setText}
            minRows={6}
            maxRows={12}
            maxLength={MAX}
            placeholder={prompt}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={promiseId}
            hint={text.length >= NEARLY ? TIDE_COPY.nearlyFull : undefined}
          />
          {sinking && (
            <div aria-hidden="true" data-sinking className="pointer-events-none absolute inset-x-4 top-10 z-10 text-base leading-relaxed text-ink">
              {sinking.map((row, i) => (
                <p
                  key={i}
                  className={reduced ? 'pcl-gone' : 'pcl-sink'}
                  style={{ '--pcl-i': i, '--pcl-tilt': `${i % 2 === 0 ? 2.5 : -2}deg`, '--pcl-fall': `${13 - i * 1.4}rem` } as CSSProperties}
                >
                  {row}
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="relative -mx-4 overflow-hidden">
          <WaterLine height={64} />
          {wave > 0 && !reduced && (
            <span key={wave} aria-hidden="true" onAnimationEnd={() => setWave(0)} className="pcl-wave absolute inset-y-0 left-0 w-2/3">
              <svg viewBox="0 0 200 64" preserveAspectRatio="none" className="h-full w-full">
                <path d="M0 64C40 60 60 8 104 8c30 0 34 26 58 30-14 4-26 0-34-6 4 18 26 30 72 32Z" fill="var(--oh-cove)" opacity="0.55" />
              </svg>
            </span>
          )}
        </div>
        <p role="status" className="min-h-6 text-center font-display text-lg leading-tight text-ink">{line}</p>
        <SafetyLine />
      </div>
    </Screen>
  );
}
