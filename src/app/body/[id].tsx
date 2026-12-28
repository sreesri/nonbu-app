import { useLocalSearchParams } from 'expo-router';

import { useBodyLogs } from '@/api/hooks';
import { BodyLogForm } from '@/components/BodyLogForm';
import { Body, ErrorText, Loading, Screen } from '@/components/ui';

export default function EditBodyLog() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const logs = useBodyLogs();
  const log = logs.data?.find((l) => l.id === Number(id));

  if (log) return <BodyLogForm log={log} />;
  return (
    <Screen safeTop={false}>
      {logs.error ? <ErrorText error={logs.error} /> : logs.isPending ? <Loading /> : <Body muted>Entry not found.</Body>}
    </Screen>
  );
}
