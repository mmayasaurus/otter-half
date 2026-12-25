// Jar settings (spec 9): which day is jar day, and marks on the glass. Nothing about who has opened what.
import { useState, type ReactElement } from 'react';
import { useMySetting } from '@/core/services';
import { ListRow, Sheet, Stack, Switch } from '@/core/ui';
import { ProfileSheet } from '@/kits/us-common-kit';
import { useJar } from './context';
import { COPY } from './content/copy';
import { WEEKDAYS } from './jarDays';

export const MARKS = 'us-jar.marks';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const { profile } = useJar();
  const [marks, setMarks] = useMySetting<boolean>(MARKS, false);
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <Sheet open={open} onClose={onClose} title={COPY.settings}>
        <Stack gap={3}>
          <ListRow title={`Jar day: ${WEEKDAYS[profile.jarDay]}`} subtitle="The day the jar gets tipped out" leading="🫙" clamp={false} chevron onClick={() => setChoosing(true)} />
          <Switch label="Marks on glass" description="Show what each piece was about, in the mosaic" value={marks} onChange={(on) => void setMarks(on)} />
        </Stack>
      </Sheet>
      <ProfileSheet open={choosing} onClose={() => setChoosing(false)} focus="week" />
    </>
  );
}
