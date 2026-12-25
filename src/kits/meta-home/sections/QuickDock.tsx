import { t } from '../logic';
import { useDock } from '../model/useDock';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { Block, TextButton } from './parts';

/** Renders inside HomeScreen, whose model it reads; anywhere else it draws nothing. */
export function QuickDock() {
  const model = useHomeModel();
  return model ? <Dock onEdit={() => model.open('dock')} /> : null;
}

function Dock({ onEdit }: { onEdit(): void }) {
  const { dock } = useDock();
  return (
    <Block title={t('title.dock')} action={<TextButton onClick={onEdit} aria-label={t('dock.editTitle')}>{t('dock.edit')}</TextButton>}>
      <ul className="grid grid-cols-4 gap-2">
        {dock.map((a) => (
          <li key={a.key} className="flex">
            <button type="button" onClick={() => port().go(a.link)} data-dock={a.key} className="flex min-h-[4.5rem] w-full min-w-0 flex-col items-center gap-1 rounded-control border border-line bg-surface px-1 pb-1.5 pt-2.5 shadow-card transition-transform active:scale-95">
              <span aria-hidden="true" className="text-[1.5rem] leading-none">{a.icon}</span>
              <span className="line-clamp-2 w-full text-center text-[0.8rem] font-extrabold leading-tight text-ink">{a.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Block>
  );
}
