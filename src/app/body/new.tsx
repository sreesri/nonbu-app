import { useBodyLogs } from '@/api/hooks';
import { BodyLogForm } from '@/components/BodyLogForm';

export default function NewBodyLog() {
  const latest = useBodyLogs().data?.[0];
  return <BodyLogForm previous={latest} />;
}
