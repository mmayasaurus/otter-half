// What slides over the tray when nothing more fits. Nothing is counted until its main button is tapped.
import { Button } from '@/core/ui';
import { copy } from '../content';

export interface EndBannerProps {
  title: string;
  score: number;
  action: string;
  busy?: boolean;
  onAction: () => void;
  onUndo?: () => void;
}

export function EndBanner({ title, score, action, busy, onAction, onUndo }: EndBannerProps) {
  return (
    <div className="mx-1.5 mb-1.5 rounded-card border-2 border-line bg-surface p-3 text-center shadow-pop" role="status" data-testid="rw-banner">
      <p className="text-balance font-display text-lg leading-tight">{title}</p>
      <p className="mb-2 text-sm font-bold text-ink-2 nums">{copy.play.points(score)}</p>
      <div className="flex gap-2">
        {onUndo && <Button variant="secondary" onClick={onUndo} disabled={busy} data-testid="rw-take-back">{copy.play.takeBack}</Button>}
        <Button className="flex-1" onClick={onAction} loading={busy} data-testid="rw-finish">{action}</Button>
      </div>
    </div>
  );
}
