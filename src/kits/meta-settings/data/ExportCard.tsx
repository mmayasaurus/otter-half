// "Prepare the file", then "Save or share": two taps, because building can outlast the browser's tap window.
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Button, toast } from '@/core/ui';
import { now, session, useConnection } from '@/core/sdk';
import { usePref } from '@/core/prefs';
import type { ExportProgress } from '../types';
import { shortDate } from '../platform/time';
import { SwitchRow } from '../sections/rows';
import { str } from '../strings';
import { RolledChart } from './art';
import { deliverFile } from './deliver';
import { ExportTooBigError, buildExportFile, countPhotos, type BuiltExport } from './exportRaft';
import { aboutSize, sizeLabel } from './size';

const LAST_EXPORT = 'locker.lastExport';
const BIG = 250_000_000;
interface LastExport { at: number; bytes: number; photos: boolean }

const progressLine = (p: ExportProgress): string =>
  p.phase === 'photos' ? str('export.gathering', { done: p.done, total: p.total }) : str(p.phase === 'reading' ? 'export.reading' : 'export.packing');

export function ExportCard({ onSaved }: { onSaved?(): void }): ReactElement {
  const [photos, setPhotos] = useState(false);
  const [known, setKnown] = useState<{ count: number; bytes: number } | null>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [built, setBuilt] = useState<BuiltExport | null>(null);
  const [problem, setProblem] = useState<'export.failed' | 'export.tooBig' | null>(null);
  const [last, setLast] = usePref<LastExport | null>(LAST_EXPORT, null);
  const raft = session.get().space?.id;
  const { online } = useConnection();

  useEffect(() => {
    if (!photos) return;
    let here = true;
    countPhotos().then((k) => here && setKnown(k), () => undefined); // offline: the size stays unsaid
    return () => {
      here = false;
    };
  }, [photos, raft]);

  const prepare = async () => {
    setProblem(null);
    setBuilt(null);
    setProgress({ phase: 'reading', done: 0, total: 1 });
    try {
      setBuilt(await buildExportFile({ photos, onProgress: setProgress }));
    } catch (err) {
      console.warn('[meta-settings] export', err);
      setProblem(err instanceof ExportTooBigError ? 'export.tooBig' : 'export.failed');
    } finally {
      setProgress(null);
    }
  };
  const deliver = async () => {
    if (!built) return;
    if ((await deliverFile(built.file, built.name)) === 'cancelled') return;
    setLast({ at: now(), bytes: built.file.size, photos });
    toast(str('export.saved'));
    onSaved?.();
  };
  const hint = !photos || !known ? undefined
    : known.bytes > BIG ? str('export.photos.big', { size: sizeLabel(known.bytes) })
    : str('export.photos.known', { n: known.count, size: aboutSize(known.bytes) });
  const missing = built?.json.photos.missing.length ?? 0;
  return (
    <div>
      <SwitchRow
        label={str('export.photos')} hint={hint} value={photos} disabled={progress !== null}
        onChange={(v) => {
          setPhotos(v);
          setBuilt(null);
        }}
      />
      <div className="flex flex-col gap-3 px-4 pb-4 pt-2">
        {built ? (
          <>
            <p className="flex items-center gap-3 text-sm"><RolledChart /><span className="min-w-0 break-words">{str('export.ready', { name: built.name })}</span></p>
            {missing > 0 && <p className="text-sm text-ink-2">{str('export.missing', { n: missing })}</p>}
            <Button block onClick={() => void deliver()}>{str('export.deliver')}</Button>
          </>
        ) : (
          <>
            <Button block loading={progress !== null} disabled={!online} onClick={() => void prepare()}>{str('export.go')}</Button>
            {!online && <p className="text-sm text-ink-2">{str('offline.needs')}</p>}
          </>
        )}
        <p role="status" className="nums text-sm text-ink-2 empty:hidden">{progress ? progressLine(progress) : ''}</p>
        {problem && <p role="alert" className="text-sm lk-clay">{str(problem)}</p>}
        {last && <p className="text-sm text-ink-2">{str('export.last', { date: shortDate(last.at) })}</p>}
      </div>
    </div>
  );
}
