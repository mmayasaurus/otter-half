// Vouches: words waiting for a verdict, the words of this Raft, and those passed on for now (spec 3.3).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, PartnerGate, Sheet, Skeleton, TimeAgo, cx, formatDate, toast } from '@/core/ui';
import { VouchInbox, VouchPrompt } from '@/kits/word-play-kit';
import { useLexicon } from '@/kits/word-kit';
import type { LexiconEntry, Word } from '@/kits/word-kit';
import { ProposeSheet } from '../ProposeSheet';
import { SOLO, copy, sr } from '../content';
import { MODULE } from '../logic/pocket';
import { wordPath } from '../logic/route';
import { Part, WordMenu, useSheetRoute } from '../parts';
import { failed, usePocket, useWaited } from '../store';

/** The sticky button under the tab. */
export function VouchesFooter() {
  const nav = useNav();
  return (
    <PartnerGate title={SOLO.gateTitle} body={SOLO.gateBody} compact>
      <Button block onClick={() => nav.go('/vouches/new')}>{copy.putForward}</Button>
    </PartnerGate>
  );
}

const WordName = ({ children }: { children: ReactNode }) => <span className="font-display text-xl font-semibold wrap-anywhere text-ink">{children}</span>;

function PlainRow({ entry, detail, children }: { entry: LexiconEntry; detail: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-4 py-2.5 first:border-t-0">
      <span className="min-w-[8rem] flex-1">
        <WordName>{entry.word}</WordName>
        <span className="block text-sm text-ink-2">{detail}</span>
      </span>
      {children}
    </li>
  );
}

function Mine({ entries, partner }: { entries: LexiconEntry[]; partner: string }) {
  const { remove } = useLexicon();
  const { gameName } = usePocket();
  const takeBack = (word: Word): void => {
    remove(word).then(() => toast(copy.takenBack)).catch(failed);
  };
  return (
    <Part title={copy.forPartner(partner)}>
      <Card padded={false}>
        <ul>
          {entries.map((entry) => (
            <PlainRow key={entry.word} entry={entry} detail={<>{copy.asked(gameName(entry.askedIn))} · <TimeAgo ts={entry.askedAt} /></>}>
              <Button variant="ghost" size="sm" aria-label={copy.takeBackLabel(entry.word)} onClick={() => takeBack(entry.word)}>{copy.takeBack}</Button>
            </PlainRow>
          ))}
        </ul>
      </Card>
    </Part>
  );
}

function House({ entries }: { entries: LexiconEntry[] }) {
  const nav = useNav();
  const { pocket, nameOf, gameName } = usePocket();
  return (
    <Part title={`${copy.house} · ${entries.length}`}>
      <Card padded={false}>
        <ul>
          {entries.map((entry) => {
            const meaning = pocket.get(entry.word)?.current?.text ?? copy.noMeaningShort;
            const date = formatDate(entry.decidedAt ?? entry.askedAt);
            return (
              <li key={entry.word} className="flex items-center border-t border-line pr-1.5 first:border-t-0" data-word={entry.word}>
                <button
                  type="button" className="min-w-0 flex-1 rounded-control px-4 py-3 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-tone"
                  aria-label={sr.house(entry.word, meaning)} onClick={() => nav.go(wordPath(entry.word))}
                >
                  <WordName>{entry.word}</WordName>
                  <span className="block truncate text-ink-2">{meaning}</span>
                  <span className="mt-0.5 block text-sm text-ink-3">{copy.houseRow(nameOf(entry.askedBy), gameName(entry.askedIn), nameOf(entry.decidedBy ?? ''), date)}</span>
                </button>
                <WordMenu word={entry.word} />
              </li>
            );
          })}
        </ul>
      </Card>
    </Part>
  );
}

/** Never says who passed: whoever asked knows already. */
function Passed({ entries }: { entries: LexiconEntry[] }) {
  const { me } = usePocket();
  const { decide } = useLexicon();
  const [open, setOpen] = useState(false);
  const [again, setAgain] = useState<Word | null>(null);
  const [asking, setAsking] = useState(false);
  const vouch = (word: Word): void => {
    decide(word, 'vouched').then(() => toast(copy.nowAWord(word), { tone: 'good' })).catch(failed);
  };
  return (
    <section className="mb-6">
      <Card padded={false}>
        <h2>
          <button type="button" className="flex min-h-12 w-full items-center gap-2 px-4 py-3 text-left font-body text-base font-bold text-ink-2" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="flex-1">{copy.passed} · {entries.length}</span>
            <ChevronDown size={20} className={cx('transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </button>
        </h2>
        {open && (
          <ul className="border-t border-line">
            {entries.map((entry) => (
              <PlainRow key={entry.word} entry={entry} detail={<TimeAgo ts={entry.decidedAt ?? entry.askedAt} />}>
                {entry.decidedBy === me.id
                  ? <Button variant="ghost" size="sm" aria-label={copy.vouchAfterAllLabel(entry.word)} onClick={() => vouch(entry.word)}>{copy.vouchAfterAll}</Button>
                  : <Button variant="ghost" size="sm" aria-label={copy.askAgainLabel(entry.word)} onClick={() => { setAgain(entry.word); setAsking(true); }}>{copy.askAgain}</Button>}
              </PlainRow>
            ))}
          </ul>
        )}
      </Card>
      <Sheet open={asking} onClose={() => setAsking(false)} label={again ? copy.askAgainLabel(again) : copy.askAgain}>
        {again && <VouchPrompt word={again} moduleId={MODULE} onDone={() => setAsking(false)} />}
      </Sheet>
    </section>
  );
}

export function Vouches({ proposing }: { proposing: boolean }) {
  const { partner } = usePocket();
  const { entries, vouched, pendingMine } = useLexicon();
  const waited = useWaited();
  const sheet = useSheetRoute(proposing, '/vouches');
  const passed = entries.filter((entry) => entry.status === 'declined').sort((a, b) => (b.decidedAt ?? 0) - (a.decidedAt ?? 0));
  const mine = [...pendingMine].sort((a, b) => b.askedAt - a.askedAt);
  return (
    <>
      {entries.length > 0 ? (
        <>
          {partner && <Part title={copy.forYou}><VouchInbox variant="list" showEmpty /></Part>}
          {mine.length > 0 && <Mine entries={mine} partner={partner?.name ?? copy.someone} />}
          {vouched.length > 0 && <House entries={vouched} />}
          {passed.length > 0 && <Passed entries={passed} />}
        </>
      ) : waited ? (
        <EmptyState icon="🪨" title={copy.noHouse} body={partner ? copy.noHouseBody(partner.name) : SOLO.noHouseBody} />
      ) : (
        <div aria-busy="true"><Skeleton variant="card" height={120} /></div>
      )}
      <ProposeSheet open={sheet.open} onClose={sheet.close} />
    </>
  );
}
