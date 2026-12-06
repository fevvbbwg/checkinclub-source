import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import Card from '@components/v4/Card';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import DayAgendaCard from '@components/ui/calendar/DayAgendaCard';
import { ymdLocal } from '@utils/checkinInsights';
import { Spring, T, V4 } from '@/constants/v4';
import type { CheckInFeedItem } from '@/types/goal';
import { CoachLine, dayOf, md, openFeedback, StatusTag, Thumb } from './recordKit';

const WDAY = ['일', '월', '화', '수', '목', '금', '토'];
/** 체크인 수 단계 — 통계 · 히트맵과 같은 5단 빨강 */
const HEAT = [V4.surface, V4.redTint, '#FF9AA6', V4.coral, V4.red];
const level = (n: number) => (n <= 0 ? 0 : Math.min(4, n));

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);

/** 날짜 한 칸. 많이 한 날일수록 진한 빨강, 고른 날은 먹색 테두리가 한 번 튄다 */
function DayCell({ date, day, count, selected, future, today, onPress }: {
    date: string;
    day: number;
    count: number;
    selected: boolean;
    future: boolean;
    today: boolean;
    onPress: (d: string) => void;
}) {
    const s = useSharedValue(1);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) { first.current = false; return; }
        if (selected) s.value = withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, Spring.bouncy));
    }, [selected, s]);
    const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
    const lv = level(count);

    return (
        <Press
            scale={0.9}
            haptic="select"
            onPress={() => onPress(date)}
            style={styles.cellHit}
            accessibilityLabel={`${md(date)} 체크인 ${count}회`}
        >
            <Animated.View
                style={[
                    styles.cell,
                    { backgroundColor: lv > 0 || today ? HEAT[lv] : 'transparent' },
                    selected && styles.cellSelected,
                    anim,
                ]}
            >
                <Text style={[styles.cellText, lv >= 3 && styles.cellTextOn, future && styles.cellTextOff]}>{day}</Text>
            </Animated.View>
        </Press>
    );
}

/** 이 달의 흐름을 한 문장으로 — 숫자에서만 만든다 */
function monthLine(dates: Set<string>, y: number, m: number, now: Date) {
    const isNow = y === now.getFullYear() && m === now.getMonth();
    const name = isNow ? '이번 달' : `${m + 1}월`;
    const last = isNow ? now.getDate() : new Date(y, m + 1, 0).getDate();
    let active = 0;
    let run = 0;
    let best = 0;
    let fromFirst = 0;
    for (let d = 1; d <= last; d += 1) {
        const on = dates.has(ymdLocal(new Date(y, m, d)));
        if (on) { active += 1; run += 1; best = Math.max(best, run); } else run = 0;
        if (on && fromFirst === d - 1) fromFirst = d;
    }
    if (active === 0) return `${name}에는 아직 체크인이 없어요.`;
    if (fromFirst >= 3) return `${name}은 ${fromFirst}일까지 하루도 빠지지 않았어요.`;
    if (best >= 3) return `${name}에 ${active}일 체크인했어요. 가장 길게는 ${best}일 이어 갔어요.`;
    return `${name}에 ${active}일 체크인했어요.`;
}

/** 캘린더 — 달력 한 장 · 고른 날의 기록 · 감독관 한마디 */
export default function CheckInCalendarView({ items }: { items: CheckInFeedItem[] }) {
    const reduced = useReducedMotion();
    const now = useMemo(() => new Date(), []);
    const todayKey = ymdLocal(now);
    const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
    const [selected, setSelected] = useState(todayKey);

    const byDate = useMemo(() => {
        const map: Record<string, CheckInFeedItem[]> = {};
        items.forEach((it) => {
            const k = dayOf(it);
            (map[k] ??= []).push(it);
        });
        Object.values(map).forEach((l) => l.sort((a, b) => (a.checkinTime ?? '').localeCompare(b.checkinTime ?? '')));
        return map;
    }, [items]);
    const dates = useMemo(() => new Set(Object.keys(byDate)), [byDate]);

    const cells = useMemo(() => {
        const first = new Date(cursor.y, cursor.m, 1).getDay();
        const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
        const out: (null | { key: string; day: number })[] = Array.from({ length: first }, () => null);
        for (let d = 1; d <= days; d += 1) out.push({ key: ymdLocal(new Date(cursor.y, cursor.m, d)), day: d });
        while (out.length % 7) out.push(null);
        return out;
    }, [cursor]);

    // 달을 넘기면 판이 넘긴 쪽에서 살짝 밀려 들어온다
    const slide = useSharedValue(0);
    const fade = useSharedValue(1);
    const move = (dir: 1 | -1) => {
        setCursor((c) => {
            const t = new Date(c.y, c.m + dir, 1);
            return { y: t.getFullYear(), m: t.getMonth() };
        });
        if (reduced) return;
        slide.value = dir * 22;
        fade.value = 0.2;
        slide.value = withSpring(0, Spring.gentle);
        fade.value = withTiming(1, { duration: 260 });
    };
    const boardStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateX: slide.value }] }));

    const atNow = cursor.y === now.getFullYear() && cursor.m === now.getMonth();
    const list = byDate[selected] ?? [];
    const line = monthLine(dates, cursor.y, cursor.m, now);

    return (
        <View style={styles.wrap}>
            <Animated.View entering={rise(0)} style={styles.monthRow}>
                <Text style={styles.monthTitle}>{cursor.y}년 {cursor.m + 1}월</Text>
                <View style={styles.arrows}>
                    <IconButton icon="chevron-back" size={36} haptic="select" onPress={() => move(-1)} />
                    <IconButton
                        icon="chevron-forward"
                        size={36}
                        haptic="select"
                        color={atNow ? V4.ink4 : V4.ink}
                        onPress={atNow ? undefined : () => move(1)}
                    />
                </View>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Card padding={12}>
                    <View style={styles.week}>
                        {WDAY.map((d) => <Text key={d} style={styles.wday}>{d}</Text>)}
                    </View>
                    <Animated.View style={[styles.grid, boardStyle]}>
                        {cells.map((c, i) => (c ? (
                            <DayCell
                                key={c.key}
                                date={c.key}
                                day={c.day}
                                count={byDate[c.key]?.length ?? 0}
                                selected={c.key === selected}
                                future={c.key > todayKey}
                                today={c.key === todayKey}
                                onPress={setSelected}
                            />
                        ) : <View key={`e${i}`} style={styles.cellHit} />))}
                    </Animated.View>
                </Card>
            </Animated.View>

            <Animated.View entering={rise(2)} style={styles.metaRow}>
                <Text style={styles.meta}>{md(selected)} · 체크인 {list.length}회</Text>
                <View style={styles.legend}>
                    <Text style={styles.legendText}>적게</Text>
                    {HEAT.map((c) => <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />)}
                    <Text style={styles.legendText}>많이</Text>
                </View>
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <CoachLine line={line} mood={dates.size > 0 ? 'happy' : 'idle'} />
            </Animated.View>

            <Animated.View entering={rise(4)} style={styles.day}>
                <Text style={styles.dayTitle}>{md(selected)}</Text>
                <Card padding={0}>
                    {list.length === 0 ? (
                        <Text style={styles.empty}>이날은 체크인이 없어요.</Text>
                    ) : list.map((it, i) => (
                        <Press
                            key={it.checkInId}
                            scale={0.98}
                            onPress={() => openFeedback(it)}
                            style={[styles.row, i > 0 && styles.divider]}
                        >
                            <Thumb item={it} size={44} />
                            <View style={styles.flex}>
                                <Text style={styles.rowTitle} numberOfLines={1}>{it.actionTitle}</Text>
                                {!!(it.note || it.valueReported != null) && (
                                    <Text style={styles.rowSub} numberOfLines={1}>
                                        {it.note || `측정값 ${it.valueReported}`}
                                    </Text>
                                )}
                            </View>
                            <StatusTag item={it} />
                        </Press>
                    ))}
                </Card>
            </Animated.View>

            <DayAgendaCard date={selected} />
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 14 },
    flex: { flex: 1 },

    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    monthTitle: { ...T.title, color: V4.ink },
    arrows: { flexDirection: 'row', gap: 6 },

    week: { flexDirection: 'row', marginBottom: 4 },
    wday: { width: `${100 / 7}%`, textAlign: 'center', ...T.caption, color: V4.ink3, paddingVertical: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cellHit: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
    cell: {
        flex: 1, borderRadius: 10, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: 'transparent',
    },
    cellSelected: { borderColor: V4.ink },
    cellText: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    cellTextOn: { color: V4.onRed },
    cellTextOff: { color: V4.ink4 },

    metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
    meta: { ...T.small, color: V4.ink2 },
    legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    legendText: { ...T.caption, fontSize: 11, color: V4.ink3 },
    legendCell: { width: 11, height: 11, borderRadius: 3 },

    day: { gap: 10 },
    dayTitle: { ...T.h, color: V4.ink },
    empty: { ...T.body, color: V4.ink3, padding: 18 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 1 },
});
