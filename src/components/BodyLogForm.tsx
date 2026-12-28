import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useDeleteBodyLog, useSaveBodyLog } from '@/api/hooks';
import type { BodyLog, BodyMeasurements } from '@/api/types';
import { inRange, MEASUREMENTS, type Measurement } from '@/lib/body';
import { formatDateTime, parseDecimal } from '@/lib/format';
import { DateTimeField } from './DateTimeField';
import { Body, Button, ErrorText, Field, Row, Screen } from './ui';

/** Two fields share each row equally. */
const HALF_WIDTH = { flex: 1 };
const PAIRS = Array.from({ length: Math.ceil(MEASUREMENTS.length / 2) }, (_, i) => MEASUREMENTS.slice(i * 2, i * 2 + 2));

type Drafts = Record<Measurement, string>;

function initialDrafts(log: BodyLog | undefined): Drafts {
  const text = (v: number | null | undefined) => (v == null ? '' : String(v));
  return Object.fromEntries(MEASUREMENTS.map(({ key }) => [key, text(log?.[key])])) as Drafts;
}

/**
 * Log weight and body measurements, or edit an entry (`log`). Every field is optional, but an
 * entry needs at least one. `previous` (the latest entry) shows as placeholders, to measure against.
 */
export function BodyLogForm({ log, previous }: { log?: BodyLog; previous?: BodyLog }) {
  const save = useSaveBodyLog();
  const remove = useDeleteBodyLog();
  const [drafts, setDrafts] = useState(() => initialDrafts(log));
  const [measuredAt, setMeasuredAt] = useState(() => (log ? new Date(log.measured_at) : new Date()));
  const [notes, setNotes] = useState(log?.notes ?? '');

  const values = Object.fromEntries(MEASUREMENTS.map(({ key }) => [key, parseDecimal(drafts[key])])) as BodyMeasurements;
  const invalidLabels = MEASUREMENTS.filter(({ key, max }) => {
    const value = values[key];
    return drafts[key].trim() !== '' && (value == null || !inRange(value, max));
  }).map((m) => m.label);
  const invalid = invalidLabels.length > 0;
  const empty = MEASUREMENTS.every(({ key }) => values[key] == null);

  const onSave = () => {
    save.mutate({ id: log?.id, ...values, measured_at: measuredAt.toISOString(), notes: notes.trim() || null });
    router.back();
  };

  const onDelete = () => {
    if (!log) return;
    Alert.alert('Delete this entry?', formatDateTime(log.measured_at), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove.mutate(log.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen safeTop={false}>
      <DateTimeField label="Measured at" value={measuredAt} onChange={setMeasuredAt} maximumDate={new Date()} />
      <Body muted>Fill in only what you measured. Weigh yourself at the same time of day for a fair trend.</Body>
      {PAIRS.map((pair) => (
        <Row key={pair[0].key} style={{ alignItems: 'flex-start' }}>
          {pair.map(({ key, label, unit }) => {
            const last = previous?.[key];
            return (
              <Field
                key={key}
                label={`${label} (${unit})`}
                value={drafts[key]}
                onChangeText={(v) => setDrafts((d) => ({ ...d, [key]: v }))}
                keyboardType="decimal-pad"
                placeholder={last == null ? '–' : `Last ${last}`}
                containerStyle={HALF_WIDTH}
              />
            );
          })}
          {pair.length === 1 ? <View style={HALF_WIDTH} /> : null}
        </Row>
      ))}
      <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" multiline />
      {invalid ? <ErrorText error={`Check ${invalidLabels.join(', ')}: that doesn't look like a real measurement.`} /> : null}
      <Button title={log ? 'Save changes' : 'Save entry'} onPress={onSave} disabled={empty || invalid} />
      {log ? <Button title="Delete" variant="danger" onPress={onDelete} /> : null}
    </Screen>
  );
}
