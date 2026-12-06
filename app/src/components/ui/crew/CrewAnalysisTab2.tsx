import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import Card from '@components/v4/Card';
import Progress from '@components/v4/Progress';
import { T, V4 } from '@/constants/v4';
import { dayKeyOf, kstDayKey, quietDayLine, rise, SaysCard, SectionHead, StatTiles, weekdayOf } from './CrewKit';

export default function CrewAnalysisTab2(props: any) {
    const leaderboard = props.leaderboard ?? [];
    const feeds = props.feeds ?? [];
    const members = props.members ?? [];
    const onDesignClick = props.onDesignClick;

    // 리더보드가 비면 피드 수로 대신 줄을 세운다
    const ranked = useMemo(() => {
        if (leaderboard.length > 0) {
            return [...leaderboard]
                .sort((a: any, b: any) => (a.rank ?? 99) - (b.rank ?? 99))
                .map((e: any, i: number) => ({
                    key: String(e.userId ?? e.nickname ?? i),
                    userId: e.userId,
                    name: e.nickname ?? e.name ?? '레이서',
                    score: Math.round(e.completionRate ?? e.progress ?? 0),
                }));
        }
        const map = new Map<string, { name: string; userId?: number; count: number }>();
        feeds.forEach((f: any) => {
            const name = f.nickname || '레이서';
            const e = map.get(name) ?? { name, userId: f.userId, count: 0 };
            e.count += 1;
            map.set(name, e);
        });
        const arr = Array.from(map.values()).sort((a, b) => b.count - a.count);
        const max = Math.max(1, ...arr.map((a) => a.count));
        return arr.map((e) => ({ key: e.name, userId: e.userId, name: e.name, score: Math.round((e.count / max) * 100) }));
    }, [feeds, leaderboard]);

    const avgProgress = ranked.length
        ? Math.round(ranked.reduce((s: number, e: any) => s + e.score, 0) / ranked.length)
        : 0;

    const days = useMemo(() => Array.from({ length: 7 }, (_, i) => kstDayKey(6 - i)), []);

    // 멤버 × 최근 7일 — 그날 체크인이 있었는지
    const grid = useMemo((): { name: string; cells: boolean[] }[] => {
        const hit = new Set<string>();
        feeds.forEach((f: any) => {
            const d = dayKeyOf(f.checkinTime ?? f.checkinDate);
            if (f.userId != null) hit.add(`${f.userId}|${d}`);
            if (f.nickname) hit.add(`${f.nickname}|${d}`);
        });
        const people: { id?: number; name?: string }[] = (members.length > 0
            ? members.map((m: any) => ({ id: m.id, name: m.name }))
            : ranked.map((r) => ({ id: r.userId, name: r.name })))
            .slice(0, 8);
        // 순위 순서대로 위에서부터
        const order = new Map(ranked.map((r, i) => [r.name, i]));
        people.sort((a, b) => (order.get(a.name ?? '') ?? 99) - (order.get(b.name ?? '') ?? 99));
        return people.map((p) => ({
            name: p.name ?? '멤버',
            cells: days.map((d) => hit.has(`${p.id}|${d}`) || hit.has(`${p.name}|${d}`)),
        }));
    }, [days, feeds, members, ranked]);

    const activeMembers = grid.filter((r) => r.cells.some(Boolean)).length;
    const insight = quietDayLine(feeds, members.length || ranked.length);

    let i = 0;
    return (
        <View style={styles.wrap}>
            {insight ? (
                <Animated.View entering={rise(i++)}>
                    <SaysCard text={insight.text} cta="코스 다시 짜기" onPress={onDesignClick} />
                </Animated.View>
            ) : null}

            <Animated.View entering={rise(i++)}>
                <StatTiles
                    items={[
                        { value: `${avgProgress}%`, label: '평균 진행률' },
                        { value: `${activeMembers}명`, label: '활동 멤버' },
                        { value: `${feeds.length}회`, label: '총 체크인' },
                    ]}
                />
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <Card padding={18}>
                    <SectionHead inCard title="최근 7일 활동" />
                    {grid.length === 0 ? (
                        <Text style={styles.emptyText}>아직 체크인 기록이 없어요.</Text>
                    ) : (
                        <View style={styles.matrix}>
                            <View style={styles.mRow}>
                                <View style={styles.mName} />
                                {days.map((d, k) => (
                                    <Text key={d} style={[styles.mDay, k === days.length - 1 && styles.mDayToday]}>{weekdayOf(d)}</Text>
                                ))}
                            </View>
                            {grid.map((r, ri) => (
                                <View key={`${r.name}-${ri}`} style={styles.mRow}>
                                    <Text style={styles.mNameText} numberOfLines={1}>{r.name}</Text>
                                    {r.cells.map((on, ci) => (
                                        <View key={ci} style={styles.mCellSlot}>
                                            {on ? (
                                                <Animated.View
                                                    entering={ZoomIn.delay(120 + ri * 50 + ci * 30).springify().damping(14)}
                                                    style={[styles.mCell, styles.mCellOn]}
                                                    accessibilityLabel={`${r.name} ${weekdayOf(days[ci])}요일 체크인`}
                                                />
                                            ) : (
                                                <View style={styles.mCell} />
                                            )}
                                        </View>
                                    ))}
                                </View>
                            ))}
                        </View>
                    )}
                </Card>
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <Card padding={18}>
                    <SectionHead inCard title="멤버별 달성률" />
                    {ranked.length === 0 ? (
                        <Text style={styles.emptyText}>순위 데이터가 아직 없어요.</Text>
                    ) : (
                        <View style={styles.bars}>
                            {ranked.map((e, k) => (
                                <View key={e.key} style={styles.barItem}>
                                    <View style={styles.barHead}>
                                        <Text style={styles.barName} numberOfLines={1}>{e.name}</Text>
                                        <Text style={styles.barPct}>{e.score}%</Text>
                                    </View>
                                    <Progress percent={e.score} height={8} delay={160 + k * 70} />
                                </View>
                            ))}
                        </View>
                    )}
                </Card>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 14 },
    emptyText: { ...T.body, color: V4.ink3, textAlign: 'center', paddingVertical: 10 },

    matrix: { gap: 5, marginTop: 8 },
    mRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    mName: { width: 70 },
    mNameText: { width: 70, ...T.small, color: V4.ink2 },
    mDay: { flex: 1, textAlign: 'center', ...T.small, color: V4.ink3 },
    mDayToday: { color: V4.ink, fontFamily: 'WantedSans-Bold' },
    mCellSlot: { flex: 1, height: 28 },
    mCell: { flex: 1, borderRadius: 8, borderCurve: 'continuous', backgroundColor: V4.surface2 },
    mCellOn: { backgroundColor: V4.red },

    bars: { gap: 14, marginTop: 6 },
    barItem: { gap: 7 },
    barHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    barName: { flex: 1, ...T.body, color: V4.ink },
    barPct: { ...T.bodyB, color: V4.ink },
});
