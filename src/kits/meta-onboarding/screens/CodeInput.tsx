// The code field: one real input, with the cells drawn underneath it. Understands the shape of whichever server
// is behind it (six symbols, or eight today).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ClipboardPaste } from 'lucide-react';
import { Button } from '@/core/ui';
import { cleanCode, findCode, hasStray, isWhole } from '../codes';
import { useEnv } from '../ports';
import { t } from '../strings';

const HINT_MS = 4000;

export function CodeInput({ value, onChange, onWhole, disabled, pulsing, locked }: {
  value: string; onChange(code: string): void; onWhole(code: string): void; disabled?: boolean; pulsing?: boolean; locked?: boolean;
}): ReactElement {
  const { identity, device } = useEnv();
  const shape = identity.codeShape;
  const [hint, setHint] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text: string | null) => {
    clearTimeout(timer.current);
    setHint(text);
    if (text) timer.current = setTimeout(() => setHint(null), HINT_MS);
  };
  const take = (raw: string) => {
    // A whole message or a link can be pasted straight into the field.
    const found = raw.length > shape.length + 2 ? findCode(shape, raw) : null;
    const next = found ?? cleanCode(shape, raw);
    show(!found && hasStray(shape, raw) ? shape.hint : null);
    onChange(next);
    if (next !== value && isWhole(shape, next)) onWhole(next);
  };
  const paste = async () => {
    const text = await device.paste();
    if (text === null) return show(t('join.paste.refused'));
    const found = findCode(shape, text);
    if (!found) return show(t('join.paste.none'));
    show(null);
    onChange(found);
    onWhole(found);
  };
  const half = Math.ceil(shape.length / 2);
  const small = shape.length > 6;
  return (
    <div>
      <div className="relative mx-auto w-fit">
        <div className={`flex justify-center gap-4 ${pulsing ? 'animate-pulse' : ''}`} aria-hidden="true">
          {[0, 1].map((g) => (
            <span key={g} className="flex gap-1.5">
              {Array.from({ length: half }, (_, i) => {
                const at = g * half + i;
                const symbol = value[at];
                const next = focused && !locked && at === Math.min(value.length, shape.length - 1);
                return (
                  <span
                    key={i}
                    className={`grid place-items-center rounded-[10px] border-2 font-extrabold ${small ? 'h-[3.1rem] w-[2.1rem] text-[1.6rem]' : 'h-[3.7rem] w-[2.7rem] text-[2.1rem]'} ${symbol ? 'border-[#1d3f40] bg-[#1d3f40]' : next ? 'border-primary bg-surface' : 'border-line-strong bg-surface'} ${symbol && /\d/.test(symbol) ? 'text-[#ffd36b]' : 'text-[#fff6e4]'}`}
                  >
                    {symbol ?? ''}
                  </span>
                );
              })}
            </span>
          ))}
        </div>
        <input
          type="text" inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
          aria-label={t('join.field', { n: shape.length })} aria-describedby="tide-hint" value={value} disabled={disabled} readOnly={locked}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onChange={(e) => take(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && isWhole(shape, value)) onWhole(value); }}
          className="absolute -inset-2 cursor-text bg-transparent text-center text-transparent caret-transparent outline-none selection:bg-transparent"
        />
      </div>
      <p id="tide-hint" aria-live="polite" className="mx-auto mt-3 min-h-[1.5rem] max-w-[22rem] text-center text-[0.95rem] text-ink-2">{hint ?? (locked ? '' : t('join.lead'))}</p>
      {!locked && (
        <div className="mt-1 flex justify-center">
          <Button variant="secondary" icon={ClipboardPaste} disabled={disabled} onClick={() => void paste()}>{t('join.btn.paste')}</Button>
        </div>
      )}
    </div>
  );
}
