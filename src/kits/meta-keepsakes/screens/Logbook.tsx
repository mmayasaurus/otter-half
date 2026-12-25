// Everything below /logbook (spec 4.16). A chapter that has not opened yet simply shows the cover (4.7).
import { useNav } from '@/core/nav';
import { useLoaded, useLogbook, useWorld } from '../context';
import { LogbookRuntime } from '../runtime';
import { t } from '../strings';
import { LoadingPage, MissingPage } from './bits';
import { CardPage } from './CardPage';
import { Cards } from './Cards';
import { Collections } from './Collections';
import { Cover } from './Cover';
import { KeystonePage } from './KeystonePage';
import { Keystones } from './Keystones';
import { Numbers } from './Numbers';
import { SetPage } from './SetPage';

const decode = (part: string | undefined): string | undefined => {
  if (part === undefined) return undefined;
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

function Page({ path }: { path: string }) {
  const world = useWorld();
  const loaded = useLoaded();
  const { core } = useLogbook();
  const [chapter, raw, more] = path.split('/').filter(Boolean);
  const id = decode(raw);
  if (!world) return <LoadingPage title={t('cover.title')} />;
  const { open, ready } = world.ambient;
  const waiting = !loaded || ((chapter === 'keystones' || chapter === 'sets') && !ready);
  if (waiting) return <LoadingPage title={t('cover.title')} />;
  if (more !== undefined) return <MissingPage />;
  switch (chapter) {
    case undefined:
      return <Cover />;
    case 'keystones':
      if (!open.keystones) return <Cover />;
      return id === undefined ? <Keystones /> : <KeystonePage key={id} id={id} />;
    case 'sets':
      if (!open.sets) return <Cover />;
      return id === undefined ? <Collections /> : core.registry.set(id) ? <SetPage key={id} id={id} /> : <MissingPage />;
    case 'cards':
      return id === undefined ? <Cards /> : <CardPage key={id} docId={id} />;
    case 'numbers':
      return id === undefined ? <Numbers /> : <MissingPage />;
    default:
      return <MissingPage />;
  }
}

export default function Logbook() {
  const { full } = useNav();
  const path = /^\/logbook(\/|$)/.test(full) ? full.slice('/logbook'.length) : '';
  return (
    <>
      <LogbookRuntime />
      <Page path={path} />
    </>
  );
}
