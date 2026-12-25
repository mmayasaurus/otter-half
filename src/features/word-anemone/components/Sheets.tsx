// The sheets over a play screen: the words so far, Soundings, how to play, settings.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { useMySetting } from '@/core/services';
import { Button, SegmentedControl, Sheet, Skeleton, Switch, TabPanel, Tabs } from '@/core/ui';
import { useLexicon } from '@/kits/word-kit';
import { FoundWordList, HowToSheet, OwnerBadge } from '@/kits/word-play-kit';
import { MODULE } from '../config';
import { copy } from '../data/copy';
import type { People } from '../hooks/usePeople';
import type { Solved } from '../hooks/useWords';
import { fitsLetters } from '../logic/ring';
import { LENGTHS, soundings } from '../logic/soundings';
import type { FoundDoc } from '../types';
import { MiniRing } from './AnemoneRing';
import { BloomMark, DeepShelf, FinderColumns, WordChip } from './Lists';

export interface WordsSheetProps {
  open: boolean;
  onClose: () => void;
  letters: string;
  finds: readonly FoundDoc[];
  pending: readonly FoundDoc[];
  people: People;
  /** a private round: only my own words */
  solo?: boolean;
  fresh: string | null;
}

export function WordsSheet({ open, onClose, letters, finds, pending, people, solo, fresh }: WordsSheetProps) {
  const [view, setView] = useState<'finder' | 'alpha'>('finder');
  const { pendingMine } = useLexicon();
  const asked = pendingMine.filter((e) => fitsLetters(letters, e.word));
  const everyday = finds.filter((f) => f.req);
  return (
    <Sheet open={open} onClose={onClose} title={copy.wordsTitle} size="half">
      <div className="flex flex-col gap-5 pb-2">
        <SegmentedControl
          label={copy.wordsTitle}
          options={[{ value: 'finder', label: copy.byFinder }, { value: 'alpha', label: copy.aToZ }]}
          value={view}
          onChange={setView}
        />
        {finds.length === 0 && pending.length === 0 ? (
          <p className="py-6 text-center text-ink-3">{copy.emptySheet}</p>
        ) : view === 'finder' ? (
          <FinderColumns finds={finds} people={people} solo={solo} fresh={fresh} />
        ) : (
          <FoundWordList items={everyday.map((f) => ({ word: f.w, by: f.by, score: f.pts }))} layout="chips" sort="alpha" max={200} emptyText={copy.emptySheet} />
        )}
        <DeepShelf finds={finds} />
        {pending.length > 0 && (
          <section>
            <h3 className="mb-2 font-display text-lg text-ink">{copy.waiting}</h3>
            <ul className="flex flex-wrap gap-1.5">{pending.map((f) => <li key={f.w}><WordChip find={f} waiting /></li>)}</ul>
          </section>
        )}
        {asked.length > 0 && (
          <section>
            <h3 className="mb-2 font-display text-lg text-ink">{copy.asked}</h3>
            <ul className="flex flex-wrap gap-1.5">
              {asked.map((e) => <li key={e.word} className="wan-chip" data-waiting="true">{e.word}</li>)}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}

/** An otter's plumb line: the badge of a day with Soundings. */
export function PlumbMark({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" className="flex-none text-primary">
      <path d="M3 3.5H17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10 3.5V11" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.4 11H12.6L10 17.4Z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

export interface SoundingsSheetProps {
  open: boolean;
  onClose: () => void;
  letters: string;
  solved: Solved | null;
  /** confirmed words */
  finds: readonly FoundDoc[];
  /** the counts are on screen (for the badge of the day) */
  onTaken: () => void;
}

export function SoundingsSheet({ open, onClose, letters, solved, finds, onTaken }: SoundingsSheetProps) {
  const [ok, setOk] = useMySetting(`${MODULE}.soundingsOk`, false);
  return (
    <Sheet open={open} onClose={onClose} title={copy.soundingsTitle}>
      {ok ? (
        <SoundingsBody letters={letters} solved={solved} finds={finds} onTaken={onTaken} />
      ) : (
        <div className="flex flex-col items-center gap-4 pb-2 text-center">
          <PlumbMark size={64} />
          <p className="text-ink">{copy.soundingsIntro}</p>
          <p className="text-ink-2">{copy.soundingsRule}</p>
          <div className="flex w-full gap-2">
            <Button variant="secondary" className="flex-1" onClick={onClose}>{copy.notNow}</Button>
            <Button className="flex-1" onClick={() => void setOk(true)}>{copy.takeSoundings}</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function SoundingsBody({ letters, solved, finds, onTaken }: Pick<SoundingsSheetProps, 'letters' | 'solved' | 'finds' | 'onTaken'>) {
  const [tab, setTab] = useState<'grid' | 'starts'>('grid');
  const shown = solved !== null;
  useEffect(() => {
    if (shown) onTaken();
  }, [shown, onTaken]);
  if (!solved) return <Skeleton variant="card" height={280} />;
  const s = soundings(solved.required, new Set(finds.map((f) => f.w)), letters);
  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="font-bold text-ink">{copy.soundingsSum(s.wordsLeft, s.pointsLeft, s.bloomsLeft, s.bloomsTotal)}</p>
      <Tabs label={copy.soundingsTitle} fit idPrefix="wan-soundings" tabs={[{ value: 'grid', label: copy.grid }, { value: 'starts', label: copy.starts }]} value={tab} onChange={setTab} />
      <TabPanel idPrefix="wan-soundings" value={tab}>
        {tab === 'grid' ? (
          <table className="wan-soundings">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">First letter</span></th>
                {LENGTHS.map((n) => <th key={n} scope="col">{n === 8 ? '8+' : n}<span className="sr-only"> letters</span></th>)}
                <th scope="col" data-sum="true">All</th>
              </tr>
            </thead>
            <tbody>
              {s.letters.map((ch) => (
                <tr key={ch}>
                  <th scope="row" className="font-display">{ch.toUpperCase()}</th>
                  {LENGTHS.map((n) => {
                    const { total, left } = s.cells[ch][n];
                    return (
                      <td key={n} data-state={total === 0 ? 'never' : left === 0 ? 'done' : 'left'}>
                        {total === 0 ? <><span aria-hidden="true">–</span><span className="sr-only">none</span></>
                        : left === 0 ? <><Check size={17} aria-hidden="true" /><span className="sr-only">all found</span></>
                        : left}
                      </td>
                    );
                  })}
                  <td data-sum="true">{s.rowLeft[ch]}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">All</th>
                {LENGTHS.map((n) => <td key={n} data-sum="true">{s.colLeft[n]}</td>)}
                <td data-sum="true">{s.wordsLeft}</td>
              </tr>
            </tfoot>
          </table>
        ) : s.pairs.length === 0 ? (
          <p className="py-6 text-center text-ink-3">{copy.startsEmpty}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {s.pairs.map((p) => (
              <li key={p.prefix} className="wan-start">
                <span className="font-display text-lg text-ink">{p.prefix.toUpperCase()}</span>
                <span className="text-ink-2 tabular-nums">{p.left}</span>
              </li>
            ))}
          </ul>
        )}
      </TabPanel>
      <p className="text-sm text-ink-3">{copy.soundingsNote}</p>
    </div>
  );
}

export function SettingsSheet({ open, onClose, onHowTo }: { open: boolean; onClose: () => void; onHowTo: () => void }) {
  const [sway, setSway] = useMySetting(`${MODULE}.sway`, true);
  const [ticker, setTicker] = useMySetting(`${MODULE}.ticker`, true);
  const [confirmBud, setConfirmBud] = useMySetting(`${MODULE}.confirmBud`, true);
  return (
    <Sheet open={open} onClose={onClose} title={copy.settings}>
      <div className="flex flex-col gap-2 pb-2">
        <Switch label={copy.swaySetting} description={copy.swaySettingHint} value={sway} onChange={(v) => void setSway(v)} />
        <Switch label={copy.tickerSetting} description={copy.tickerSettingHint} value={ticker} onChange={(v) => void setTicker(v)} />
        <Switch label={copy.confirmBudSetting} value={confirmBud} onChange={(v) => void setConfirmBud(v)} />
        <Button variant="secondary" block className="mt-2" onClick={onHowTo}>{copy.howAgain}</Button>
      </div>
    </Sheet>
  );
}

export function HowTo({ open, onClose, people }: { open: boolean; onClose: () => void; people: People }) {
  const art: ReactNode[] = [
    <MiniRing key="ring" letters="tabekln" size={76} />,
    <span key="word" className="wan-how-word font-display" aria-hidden="true">K E <b>T T</b> L E</span>,
    <span key="badges" className="flex gap-1.5" aria-hidden="true">
      <OwnerBadge owner={people.me.id} size="md" />
      <OwnerBadge owner={people.partner?.id ?? 'partner'} size="md" />
    </span>,
    <span key="bloom" aria-hidden="true"><BloomMark size={54} /></span>,
    <PlumbMark key="plumb" size={50} />,
  ];
  return <HowToSheet title={copy.howTo} steps={copy.steps.map((text, i) => ({ text, art: art[i] }))} open={open} onClose={onClose} />;
}
