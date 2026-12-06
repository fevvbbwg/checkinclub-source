import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { GoalHeatmapDay, GoalHeatmapResponse, HeatmapLevel } from '../../../types/goal';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { T, V4 } from '@/constants/v4';

interface GoalHeatmapProps {
    heatmap: GoalHeatmapResponse | null;
    selectedDate?: string | null;
    onSelectDate?: (day: GoalHeatmapDay) => void;
}

/** 다섯 단계 빨강. 빈 날은 회색 — 빨강은 '한 날'에만 칠한다 */
const LEVEL_COLOR: Record<HeatmapLevel, string> = {
    NONE: V4.surface2,
    LOW: V4.redTint,
    MID: '#FF9AA6',
    HIGH: V4.red,
    FUTURE: V4.surface,
};
const LEGEND = [V4.surface2, V4.redTint, '#FF9AA6', V4.coral, V4.red];

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];
const CELL = 30;
const GAP = 6;

const mondayIndex = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`).getDay();
    return (d + 6) % 7;
};

export default function GoalHeatmap({ heatmap, selectedDate, onSelectDate }: GoalHeatmapProps) {
    const todayStr = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const weeks = useMemo(() => {
        if (!heatmap || heatmap.days.length === 0) return [];
        const days = [...heatmap.days].sort((a, b) => a.date.localeCompare(b.date));
        const lead = mondayIndex(days[0].date);
        const cells: (GoalHeatmapDay | null)[] = [...Array(lead).fill(null), ...days];
        while (cells.length % 7 !== 0) cells.push(null);
        const rows: (GoalHeatmapDay | null)[][] = [];
        for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
        return rows;
    }, [heatmap]);

    if (!heatmap || heatmap.days.length === 0) return null;

    return (
        <Card style={styles.wrapper}>
            <View style={styles.headRow}>
                <Text style={styles.title}>체크인 히트맵</Text>
                <Text style={styles.count}>
                    <Text style={styles.countNow}>{heatmap.completedDays}</Text> / {heatmap.totalDays}일 완료
                </Text>
            </View>

            <View style={styles.labelRow}>
                {WEEKDAYS.map((w) => (
                    <View key={w} style={styles.labelCell}><Text style={styles.labelText}>{w}</Text></View>
                ))}
            </View>

            {/* 주 단위로 한 줄씩 차례로 떠오른다 — 칸마다 애니메이션을 걸면 무겁다 */}
            {weeks.map((week, wi) => (
                <Animated.View
                    key={`w-${wi}`}
                    entering={FadeIn.delay(Math.min(wi, 10) * 40).duration(260)}
                    style={styles.weekRow}
                >
                    {week.map((day, di) => {
                        if (!day) return <View key={`e-${di}`} style={styles.cellEmpty} />;
                        const isToday = day.date === todayStr;
                        const isSelected = selectedDate === day.date;
                        return (
                            <Press
                                key={day.date}
                                scale={0.86}
                                haptic="select"
                                onPress={() => onSelectDate?.(day)}
                                style={[
                                    styles.cell,
                                    { backgroundColor: LEVEL_COLOR[day.level] },
                                    day.future && !isToday && styles.cellFuture,
                                    isToday && styles.cellToday,
                                    isSelected && styles.cellSelected,
                                ]}
                            >
                                {isToday && (
                                    <Text style={[styles.todayText, day.level === 'HIGH' && { color: V4.onRed }]}>오늘</Text>
                                )}
                            </Press>
                        );
                    })}
                </Animated.View>
            ))}

            <View style={styles.legendRow}>
                <Text style={styles.legendLabel}>적음</Text>
                {LEGEND.map((c) => (
                    <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />
                ))}
                <Text style={styles.legendLabel}>많음</Text>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    wrapper: { marginBottom: 12 },
    headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
    title: { ...T.h, color: V4.ink },
    count: { ...T.small, color: V4.ink3 },
    countNow: { fontFamily: 'WantedSans-SemiBold', color: V4.red },

    labelRow: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
    labelCell: { width: CELL, alignItems: 'center' },
    labelText: { ...T.caption, color: V4.ink3 },

    weekRow: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
    cell: { width: CELL, height: CELL, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
    cellEmpty: { width: CELL, height: CELL },
    cellFuture: { borderWidth: 1, borderColor: V4.line },
    cellToday: { borderWidth: 2, borderColor: V4.ink },
    cellSelected: { borderWidth: 2.5, borderColor: V4.red },
    todayText: { ...T.caption, fontSize: 9, color: V4.ink },

    legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 },
    legendLabel: { ...T.caption, color: V4.ink3 },
    legendCell: { width: 12, height: 12, borderRadius: 3 },
});
