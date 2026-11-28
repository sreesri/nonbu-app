import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Path, Line, Text as SvgText } from 'react-native-svg';

import { WINDOW_STEP_HOURS, formatHourOfDay, phaseAt, snapHour, wrapHour } from '@/lib/eatingWindow';
import { formatHours } from '@/lib/format';
import { HOURS_PER_DAY } from '@/lib/goals';
import { spacing, useTheme } from '@/lib/theme';

/** Drawing units; the dial is scaled to `size` on screen. */
const BOX = 300;
const CENTER = BOX / 2;
const SCHEDULE_R = 122;
const SCHEDULE_STROKE = 10;
const PROGRESS_R = 84;
const PROGRESS_STROKE = 14;
const KNOB_R = 13;
/** How far from the schedule ring (drawing units) a touch still grabs it. */
const TOUCH_SLOP = 32;
const LABEL_HOURS = [0, 6, 12, 18];
const HOUR_MS = 3600_000;
const MINUTE_MS = 60_000;

function point(hour: number, r: number): [number, number] {
  const a = (hour / HOURS_PER_DAY) * 2 * Math.PI;
  return [CENTER + r * Math.sin(a), CENTER - r * Math.cos(a)];
}

/** A clockwise arc of `hours` starting at `fromHour`, on a circle of radius `r`. */
function arcPath(fromHour: number, hours: number, r: number): string {
  const len = Math.min(hours, HOURS_PER_DAY - 0.001);
  const [x1, y1] = point(fromHour, r);
  const [x2, y2] = point(fromHour + len, r);
  return `M${x1} ${y1} A${r} ${r} 0 ${len > HOURS_PER_DAY / 2 ? 1 : 0} 1 ${x2} ${y2}`;
}

function shortHour(h: number): string {
  return `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;
}

/** Drag state for one touch: how far into the window the finger grabbed it. */
type Grab = { offsetHours: number };

/**
 * A 24-hour dial (midnight at the top) for picking when the daily eating window opens; its
 * length is fixed by the fasting ratio. The outer ring is the schedule, the inner ring fills
 * with the fast or eating window `now` falls in, so the user sees where they are as they set it.
 */
export function EatingWindowDial({
  startHour,
  eatHours,
  now,
  size,
  onChange,
}: {
  startHour: number;
  eatHours: number;
  now: number;
  size: number;
  onChange: (startHour: number) => void;
}) {
  const t = useTheme();
  const phase = phaseAt(startHour, eatHours, new Date(now));
  const eating = phase.kind === 'eat';
  const progress = Math.min(Math.max(1 - phase.leftMs / (phase.totalHours * HOUR_MS), 0), 1);
  const nowDate = new Date(now);
  const nowHour = nowDate.getHours() + nowDate.getMinutes() / 60;
  const [knobX, knobY] = point(startHour, SCHEDULE_R);
  const [needleX1, needleY1] = point(nowHour, SCHEDULE_R - 8);
  const [needleX2, needleY2] = point(nowHour, SCHEDULE_R + 14);
  const scale = BOX / size;
  const grab = useRef<Grab | null>(null);

  /** The hour under the touch, or null when it's away from the schedule ring. */
  const touchHour = (e: GestureResponderEvent, requireRing: boolean): number | null => {
    const x = e.nativeEvent.locationX * scale - CENTER;
    const y = e.nativeEvent.locationY * scale - CENTER;
    if (requireRing && Math.abs(Math.hypot(x, y) - SCHEDULE_R) > TOUCH_SLOP) return null;
    return wrapHour(((Math.atan2(x, -y) * 180) / Math.PI / 360) * HOURS_PER_DAY);
  };
  const moveTo = (hour: number, offsetHours: number) => {
    const next = snapHour(hour - offsetHours);
    if (next === startHour) return;
    // Best effort: a tick per step; haptics may be unavailable.
    Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };

  return (
    <View
      style={{ width: size, height: size, alignSelf: 'center' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Eating window start"
      accessibilityValue={{ text: `${formatHourOfDay(startHour)} to ${formatHourOfDay(startHour + eatHours)}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(snapHour(startHour + (e.nativeEvent.actionName === 'increment' ? 1 : -1) * WINDOW_STEP_HOURS))
      }
      onStartShouldSetResponder={(e) => touchHour(e, true) !== null}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const hour = touchHour(e, false) ?? startHour;
        const into = wrapHour(hour - startHour);
        // Grabbing the arc moves it as one piece; touching the ring elsewhere opens the window there.
        grab.current = { offsetHours: into <= eatHours ? into : 0 };
        moveTo(hour, grab.current.offsetHours);
      }}
      onResponderMove={(e) => {
        const hour = touchHour(e, false);
        if (hour !== null) moveTo(hour, grab.current?.offsetHours ?? 0);
      }}
      onResponderRelease={() => {
        grab.current = null;
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} pointerEvents="none">
        <Circle cx={CENTER} cy={CENTER} r={SCHEDULE_R} fill="none" stroke={t.fasting} strokeOpacity={0.35} strokeWidth={SCHEDULE_STROKE} />
        <Path d={arcPath(startHour, eatHours, SCHEDULE_R)} fill="none" stroke={t.eating} strokeWidth={SCHEDULE_STROKE} strokeLinecap="round" />
        {LABEL_HOURS.map((h) => {
          const [x, y] = point(h, SCHEDULE_R - 20);
          return (
            <SvgText key={h} x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight="600" fill={t.textMuted}>
              {shortHour(h)}
            </SvgText>
          );
        })}
        <Circle cx={CENTER} cy={CENTER} r={PROGRESS_R} fill="none" stroke={t.surfaceMuted} strokeWidth={PROGRESS_STROKE} />
        {progress > 0 ? (
          <Path
            d={arcPath(0, progress * HOURS_PER_DAY, PROGRESS_R)}
            fill="none"
            stroke={eating ? t.eating : t.fasting}
            strokeWidth={PROGRESS_STROKE}
            strokeLinecap="round"
          />
        ) : null}
        <G>
          <Line x1={needleX1} y1={needleY1} x2={needleX2} y2={needleY2} stroke={t.text} strokeWidth={2.5} strokeLinecap="round" />
          <Circle cx={needleX2} cy={needleY2} r={4.5} fill={t.text} />
        </G>
        <Circle cx={knobX} cy={knobY} r={KNOB_R} fill={t.eating} stroke={t.surface} strokeWidth={4} />
      </Svg>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.xs }}
      >
        <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.6, color: t.textMuted }}>
          {eating ? 'EATING' : 'FASTING'} · {Math.floor(progress * 100)}%
        </Text>
        <Text style={{ fontSize: 28, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>
          {formatHours(Math.round(phase.leftMs / MINUTE_MS) / 60)}
        </Text>
        <Text style={{ fontSize: 12, color: t.textMuted }}>{eating ? 'until your fast' : 'until you can eat'}</Text>
      </View>
    </View>
  );
}
