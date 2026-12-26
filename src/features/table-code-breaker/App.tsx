import { useNav } from '@/core/nav';
import { TableGameScreen } from '@/kits/table-shell-kit';
import { DailyScreen } from './Daily';
import { def } from './def';

export default function CodeBreaker() {
  const nav = useNav();
  return nav.match('/daily') ? <DailyScreen /> : <TableGameScreen def={def} />;
}
