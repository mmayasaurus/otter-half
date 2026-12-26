// The shore (spec 3.1): the newest note in one tap, a fresh sheet of paper in one tap.
import { useEffect, useMemo, useState } from 'react';
import { CircleHelp, Feather, Settings2 } from 'lucide-react';
import { go, link, useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { notify, useInbox, useMySetting } from '@/core/services';
import { Badge, Button, Card, EmptyState, IconButton, ListRow, PartnerGate, Screen, Section, Sheet, Skeleton } from '@/core/ui';
import { VouchInbox } from '@/kits/word-play-kit';
import { MY_FILL, SEAL_NAME, t } from '../copy';
import { HowTo, OfflineChip } from '../parts/common';
import { SEEN_SETTING } from '../parts/EndCard';
import { Squid } from '../parts/Squid';
import { MODULE_ID, fillLevel, isFinished, isKnownPub } from '../rules';
import Settings from '../Settings';
import { LINE_COUNT, linesDone } from '../solo';
import type { InkMail } from '../types';
import { noteBoard, report } from '../useNote';
import type { Shore } from '../useNote';
import { useSoloDoc } from '../useSolo';
import { titleOf } from './Note';

const SENT_SHOWN = 3;
const TIDE_TABLE = 'word-tide-table';

/** How far I am with a note. The solver may know that much. */
export function myFill(mail: InkMail, shore: Shore): string {
  const board = noteBoard(mail, shore.progressOf(mail), shore.giftsOf(mail).opened);
  const fill = board?.seal === 'tide' ? board.state.fill : board?.board.fill ?? 0;
  return MY_FILL[fillLevel(fill)];
}

function NoteCard({ mail, shore, onOpen }: { mail: InkMail; shore: Shore; onOpen: () => void }) {
  if (!isKnownPub(mail.pub)) return <Card onClick={onOpen}><p className="text-ink">{t('newer')}</p></Card>;
  const { hint, seal, letters, swap } = mail.pub;
  const gift = shore.giftsOf(mail).unopened > 0;
  const fresh = mail.status === 'sent';
  const p = shore.partner?.name ?? '';
  return (
    <Card padded={false} onClick={onOpen} className="overflow-hidden text-left">
      <span className="sq-paper flex flex-col gap-2 px-4 pt-3 pb-4">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-display text-xl leading-7 font-bold text-ink wrap-anywhere">{titleOf(mail, shore)}</span>
            {mail.title && <span className="block text-sm text-ink-2">{t('noteFrom', { p })}</span>}
          </span>
          <Squid size={44} mood={fresh ? 'pleased' : 'idle'} className="flex-none" />
        </span>
        {hint && <span className="text-ink-2">{t('hintLine', { h: hint })}</span>}
        {swap?.first && <span className="text-sm text-ink-2">{t('wantsBack', { p })}</span>}
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone={gift ? 'shell' : fresh ? 'primary' : undefined} variant={fresh && !gift ? 'solid' : 'soft'} icon={gift ? '🐚' : undefined}>
            {gift ? t('giftWaiting') : fresh ? t('unopened') : myFill(mail, shore)}
          </Badge>
          <Badge>{SEAL_NAME[seal]}</Badge>
          <span className="nums text-sm text-ink-2">{t('letters', { n: letters })}</span>
        </span>
      </span>
    </Card>
  );
}

/** The oldest turn that waits for me in another word game. */
function useOtherTurn(): { title: string; icon: string; go(): void } | null {
  const { items, markRead } = useInbox();
  const item = items.findLast((i) => i.feature.startsWith('word-') && i.feature !== MODULE_ID && i.kind === 'turn' && i.readAt === null && Boolean(getFeature(i.feature)));
  const feature = item && getFeature(item.feature);
  if (!item || !feature) return null;
  return {
    title: feature.title, icon: feature.icon,
    go: () => {
      void markRead(item.id);
      go(item.link ?? link(item.feature));
    },
  };
}

function Quiet({ shore }: { shore: Shore }) {
  const nav = useNav();
  const turn = useOtherTurn();
  const table = getFeature(TIDE_TABLE);
  const { partner } = shore;
  return (
    <>
      <EmptyState compact icon={<Squid size={88} />} title={t('emptyTitle')} body={partner ? t('emptyBody', { p: partner.name }) : t('aloneBody')} />
      <Card padded={false}>
        <ListRow leading="🐚" title={t('soloAction')} chevron onClick={() => nav.go('/solo')} />
        {turn && <ListRow leading={turn.icon} title={t('turnAction', { g: turn.title })} chevron onClick={turn.go} />}
        {table && <ListRow leading={table.icon} title={t('tableAction', { g: table.title })} chevron onClick={() => go(link(TIDE_TABLE))} />}
      </Card>
      {!partner && <PartnerGate compact />}
    </>
  );
}

export function Lobby({ shore }: { shore: Shore }) {
  const nav = useNav();
  const { doc } = useSoloDoc();
  const [howTo, setHowTo] = useState(false);
  const [settings, setSettings] = useState(false);
  const [more, setMore] = useState(false);
  const { me, partner, all } = shore;
  const p = partner?.name ?? '';
  const { forMe, onItsWay, developed } = useMemo(() => {
    // "Would like you to read it" comes first: it is the one thing here that somebody is hoping for.
    const wanted = (m: InkMail) => m.status === 'gave-up' && !m.secretOpen && shore.progressOf(m).askedAt !== undefined;
    const sent = all.filter((m) => m.from === me.id && (!isFinished(m) || wanted(m)));
    return {
      forMe: all.filter((m) => m.to === me.id && !isFinished(m)),
      onItsWay: [...sent.filter(wanted), ...sent.filter((m) => !wanted(m))],
      developed: all.filter((m) => m.status === 'solved').length,
    };
  }, [all, me.id, shore]);
  // What the notices say is on this screen.
  useEffect(() => {
    notify.markAllRead(MODULE_ID).catch(report('notices not marked as read'));
  }, []);
  const [seen] = useMySetting(SEEN_SETTING, 0);
  const news = all.filter((m) => m.from === me.id && isFinished(m) && (m.finishedAt ?? 0) > seen && !onItsWay.includes(m)).slice(0, SENT_SHOWN);

  const sentLine = (m: InkMail): string => {
    if (m.status === 'gave-up') return t('asked', { p });
    return m.status === 'opened' ? t('isOnIt', { p }) : t(shore.online ? 'waitingSand' : 'leavesLater');
  };
  const shown = more ? onItsWay : onItsWay.slice(0, SENT_SHOWN);
  return (
    <Screen
      title={t('title')}
      actions={
        <>
          <OfflineChip />
          <IconButton label={t('howTo')} icon={CircleHelp} onClick={() => setHowTo(true)} />
          <IconButton label={t('settings')} icon={Settings2} onClick={() => setSettings(true)} />
        </>
      }
      footer={<Button block size="lg" icon={Feather} onClick={() => nav.go('/write')}>{t('write')}</Button>}
    >
      {shore.loading ? (
        <div className="flex flex-col gap-3"><Skeleton variant="card" /><Skeleton variant="card" /></div>
      ) : forMe.length === 0 ? <div className="flex flex-col gap-4"><Quiet shore={shore} /></div> : (
        <Section title={t('forYou')}>
          <div className="flex flex-col gap-3">{forMe.map((m) => <NoteCard key={m.id} mail={m} shore={shore} onOpen={() => nav.go(`/note/${m.id}`)} />)}</div>
        </Section>
      )}
      {news.length > 0 && !shore.loading && (
        <Section>
          <Card padded={false}>
            {news.map((m) => <ListRow key={m.id} clamp={false} leading={m.status === 'solved' ? '✨' : '🌊'} title={t(m.status === 'solved' ? 'yourNoteDeveloped' : 'tideHasIt')} subtitle={titleOf(m, shore)} chevron onClick={() => nav.go(`/note/${m.id}`)} />)}
          </Card>
        </Section>
      )}
      {onItsWay.length > 0 && (
        <Section title={t('onItsWay')} action={onItsWay.length > SENT_SHOWN && !more ? <Button size="sm" variant="ghost" onClick={() => setMore(true)}>{t('showAll', { n: onItsWay.length })}</Button> : undefined}>
          <Card padded={false}>
            {shown.map((m) => <ListRow key={m.id} clamp={false} leading={m.status === 'gave-up' ? '🌊' : '🪶'} title={titleOf(m, shore)} subtitle={sentLine(m)} chevron onClick={() => nav.go(`/note/${m.id}`)} />)}
          </Card>
        </Section>
      )}
      <Section>
        <div className="grid grid-cols-2 gap-3">
          {([
            ['🗄️', t('shelf'), developed === 1 ? t('shelfCountOne') : t('shelfCount', { n: developed }), '/shelf'],
            ['🐚', t('solo'), t('soloCount', { n: linesDone(doc), total: LINE_COUNT }), '/solo'],
          ] as const).map(([icon, title, sub, path]) => (
            <Card key={path} padded="sm" onClick={() => nav.go(path)}>
              <span className="text-2xl" aria-hidden="true">{icon}</span>
              <span className="block font-display text-lg font-bold text-ink">{title}</span>
              <span className="nums block text-sm text-ink-2">{sub}</span>
            </Card>
          ))}
        </div>
      </Section>
      <VouchInbox />
      <HowToBoth open={howTo} onClose={() => setHowTo(false)} />
      <Sheet open={settings} onClose={() => setSettings(false)} title={t('settings')}><Settings /></Sheet>
    </Screen>
  );
}

/** From the lobby no seal is in view, so ask which one. */
function HowToBoth({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [seal, setSeal] = useState<'tide' | 'cipher' | null>(null);
  return (
    <>
      <Sheet open={open && seal === null} onClose={onClose} title={t('howTo')}>
        <div className="flex flex-col gap-3">
          <Card onClick={() => setSeal('tide')}><span className="block font-display text-lg font-bold">{SEAL_NAME.tide}</span><span className="text-ink-2">{t('tideHint')}</span></Card>
          <Card onClick={() => setSeal('cipher')}><span className="block font-display text-lg font-bold">{SEAL_NAME.cipher}</span><span className="text-ink-2">{t('cipherHint')}</span></Card>
        </div>
      </Sheet>
      <HowTo seal={seal ?? 'tide'} open={open && seal !== null} onClose={() => { setSeal(null); onClose(); }} />
    </>
  );
}
