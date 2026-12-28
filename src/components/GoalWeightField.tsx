import { useState } from 'react';

import { useUpdateMe } from '@/api/hooks';
import { inRange, MAX_WEIGHT_KG } from '@/lib/body';
import { parseDecimal } from '@/lib/format';
import { Button, Field, Row } from './ui';

/** Edits the goal weight; blank clears it. */
export function GoalWeightField({ initial }: { initial: number | null }) {
  const update = useUpdateMe();
  const [draft, setDraft] = useState(initial == null ? '' : String(initial));
  const [saved, setSaved] = useState(false);
  const value = parseDecimal(draft);
  const valid = draft.trim() === '' || (value != null && inRange(value, MAX_WEIGHT_KG));
  const dirty = value !== initial;

  return (
    <Row style={{ alignItems: 'flex-end' }}>
      <Field
        label="Goal weight (kg)"
        value={draft}
        onChangeText={(v) => {
          setSaved(false);
          setDraft(v);
        }}
        keyboardType="decimal-pad"
        placeholder="Not set"
        containerStyle={{ flex: 1 }}
      />
      <Button
        title={saved && !dirty ? 'Saved ✓' : 'Save'}
        variant="secondary"
        disabled={!dirty || !valid}
        onPress={() => {
          update.mutate({ goals: { goal_weight_kg: value } });
          setSaved(true);
        }}
      />
    </Row>
  );
}
