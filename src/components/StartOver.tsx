import { Alert } from 'react-native';

import { useResetData } from '@/api/hooks';
import type { ResetScope } from '@/api/types';
import { Body, Button, Card, ErrorText, Label } from './ui';

const CONFIRM: Record<ResetScope, { title: string; message: string; action: string }> = {
  timeline: {
    title: 'Reset fasting timer?',
    message: 'Your fasts and eating windows are erased. Meals, your library, body logs and goals stay. You then pick up from where you are now.',
    action: 'Reset timer',
  },
  all: {
    title: 'Erase all data?',
    message: 'Fasts, meals, favourites, your dish library, body logs and goals are all erased. This cannot be undone.',
    action: 'Erase everything',
  },
};

/** Asks before resetting; on success the app sends the user through first-run setup again. */
function useConfirmReset() {
  const reset = useResetData();
  const confirm = (scope: ResetScope) => {
    const c = CONFIRM[scope];
    Alert.alert(c.title, c.message, [
      { text: 'Cancel', style: 'cancel' },
      { text: c.action, style: 'destructive', onPress: () => reset.mutate(scope) },
    ]);
  };
  return { confirm, reset };
}

/** Settings card for starting over. */
export function StartOverCard() {
  const { confirm, reset } = useConfirmReset();
  return (
    <Card>
      <Label muted>Start over</Label>
      <Body muted>If the timer is wrong after days of not logging, reset it and say where you are now.</Body>
      <Button
        title="Reset fasting timer"
        variant="secondary"
        loading={reset.isPending && reset.variables === 'timeline'}
        onPress={() => confirm('timeline')}
      />
      <Button
        title="Erase all data"
        variant="danger"
        loading={reset.isPending && reset.variables === 'all'}
        onPress={() => confirm('all')}
      />
      <ErrorText error={reset.error} />
    </Card>
  );
}
