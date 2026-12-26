import type { ReactElement } from 'react';
import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';

export default function TenThousand(): ReactElement {
  return <TableGameScreen def={def} />;
}
