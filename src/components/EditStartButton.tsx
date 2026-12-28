import { useState } from 'react';

import { useUpdateSession } from '@/api/hooks';
import type { Session } from '@/api/types';
import { isUnsynced } from '@/api/writes';
import { DateTimeSheet } from './DateTimeSheet';
import { SessionPreview } from './FastControls';
import { Button } from './ui';

/** Moves the current session's start to when it actually began. */
export function EditStartButton({ session }: { session: Session }) {
  const update = useUpdateSession();
  // When the sheet was opened: the latest selectable time. Null while closed.
  const [openedAt, setOpenedAt] = useState<Date | null>(null);
  const isFast = session.kind === 'fast';
  const unsynced = isUnsynced(session);

  return (
    <>
      <Button
        title={unsynced ? 'Syncing…' : isFast ? 'Edit fast start' : 'Edit window start'}
        variant="secondary"
        onPress={() => setOpenedAt(new Date())}
        disabled={unsynced}
      />
      <DateTimeSheet
        visible={openedAt !== null}
        title={isFast ? 'Fast started' : 'Eating started'}
        subtitle="Set it to when this actually began."
        value={new Date(session.started_at)}
        maximumDate={openedAt ?? undefined}
        describe={(start) => (
          <SessionPreview isFast={isFast} startMs={start.getTime()} targetHours={session.target_hours} now={(openedAt ?? start).getTime()} />
        )}
        onCancel={() => setOpenedAt(null)}
        onSave={(start) => {
          update.mutate({ id: session.id, started_at: start.toISOString() });
          setOpenedAt(null);
        }}
      />
    </>
  );
}
