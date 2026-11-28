import { Text, View } from 'react-native';

import { useTheme } from '@/lib/theme';
import { Body, Card, Label, Row } from './ui';

export type ChecklistItem = { label: string; detail: string; done: boolean };

/** Today's small wins, ticked off as they happen. */
export function TodayChecklist({ items, streakDays }: { items: ChecklistItem[]; streakDays: number | undefined }) {
  const t = useTheme();
  const done = items.filter((i) => i.done).length;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label muted>
          Today · {done}/{items.length}
        </Label>
        {streakDays ? <Label muted>🔥 {streakDays} day streak</Label> : null}
      </Row>
      {items.map((item) => (
        <View key={item.label} accessible accessibilityLabel={`${item.label}: ${item.detail}${item.done ? ', done' : ''}`}>
          <Row>
            <Text style={{ width: 22, fontSize: 18, color: item.done ? t.primary : t.textMuted }}>{item.done ? '✓' : '○'}</Text>
            <Body style={{ flex: 1 }}>{item.label}</Body>
            <Body muted style={{ fontSize: 13 }}>
              {item.detail}
            </Body>
          </Row>
        </View>
      ))}
    </Card>
  );
}
