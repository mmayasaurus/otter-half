import type { ReactElement } from 'react';
import { Screen } from '@/core/ui';
import { DayPanel } from './DayPanel';
import type { LocalDay } from './model';

export function DayScreen({ dayId }: { dayId: LocalDay }): ReactElement {
  return <DayPanel dayId={dayId}>{({ content, footer }) => <Screen title="Tide Question" footer={footer}>{content}</Screen>}</DayPanel>;
}
