// Everyday words that fit the pattern of one swapped word (spec 4.4). The only part that needs the dictionary.
import { useMemo, useState } from 'react';
import { Button, Chip, Sheet, Spinner } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { wordIdeas } from '../cipher';
import { t } from '../copy';
import { IDEAS_SHOWN } from '../rules';

export interface WordIdeasProps { word: string | null; guess: Readonly<Record<string, string>>; onClose: () => void; onUse: (idea: string) => void }

export function WordIdeas({ word, guess, onClose, onUse }: WordIdeasProps) {
  return <Sheet open={word !== null} onClose={onClose} title={t('ideasTitle')}>{word && <Ideas word={word} guess={guess} onUse={onUse} />}</Sheet>;
}

function Ideas({ word, guess, onUse }: { word: string; guess: Readonly<Record<string, string>>; onUse: (idea: string) => void }) {
  const { dict, status, error, retry } = useDictionary('core');
  const [shown, setShown] = useState(false);
  const ideas = useMemo(() => (dict ? wordIdeas(dict, word, guess) : []), [dict, word, guess]);
  const chip = (idea: string) => <Chip key={idea} onClick={() => onUse(idea)}><span className="font-display text-lg">{idea}</span></Chip>;
  const body = () => {
    if (status === 'loading') return <p className="flex items-center gap-3 text-ink-2"><Spinner label={t('ideasLoading')} />{t('ideasLoading')}</p>;
    if (status === 'error') {
      const old = error?.code === 'stale' || error?.code === 'corrupt';
      return (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-ink">{t(old ? 'ideasStale' : 'ideasFailed')}</p>
          <Button variant="secondary" onClick={old ? () => window.location.reload() : retry}>{t(old ? 'reload' : 'retry')}</Button>
        </div>
      );
    }
    if (ideas.length === 0) return <p className="text-ink">{t('ideasNone')}</p>;
    if (ideas.length === 1) {
      return (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-ink">{t('ideasOne')}</p>
          {shown ? chip(ideas[0]) : <Button variant="secondary" onClick={() => setShown(true)}>{t('ideasShow')}</Button>}
        </div>
      );
    }
    return (
      <>
        <div className="flex flex-wrap gap-2">{ideas.slice(0, IDEAS_SHOWN).map(chip)}</div>
        {ideas.length > IDEAS_SHOWN && <p className="text-sm text-ink-2">{t('ideasMore', { n: ideas.length - IDEAS_SHOWN })}</p>}
      </>
    );
  };
  return (
    <div className="flex min-h-24 flex-col gap-4">
      <p className="font-display text-2xl font-bold tracking-[0.2em] text-ink" aria-label={[...word].join(' ')}>
        {[...word].map((c, i) => <span key={i} className={guess[c] ? '' : 'text-ink-3'}>{(guess[c] ?? c).toUpperCase()}</span>)}
      </p>
      {body()}
    </div>
  );
}
