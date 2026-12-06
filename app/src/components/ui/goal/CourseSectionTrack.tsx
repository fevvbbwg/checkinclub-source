import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Press from '@components/v4/Press';
import { AIDesignHistoryItem } from '@/types/goal';
import { milestoneLabel, milestoneSub } from './parts';
import { R4, T, V4 } from '@/constants/v4';

export type SectionRow =
    | { type: 'section'; name: string; state: 'past' | 'now' | 'next' }
    | { type: 'ai'; item: AIDesignHistoryItem; index: number };

const DAY = 24 * 60 * 60 * 1000;

/** 코스의 구간 이름들 — 행동마다 붙은 밀스톤을 순서대로, 겹치지 않게 */
export function courseSections(actions: { milestoneName?: string; sequenceOrder?: number }[]) {
    const seen = new Set<string>();
    const out: string[] = [];
    [...actions]
        .sort((a, b) => (a.sequenceOrder ?? 999) - (b.sequenceOrder ?? 999))
        .forEach((a) => {
            const n = a.milestoneName?.trim();
            if (n && !seen.has(milestoneLabel(n))) {
                seen.add(milestoneLabel(n));
                out.push(n);
            }
        });
    return out;
}

/** 기간이 흐른 비율 0~1 */
export function elapsedRatio(start?: string, end?: string, today = new Date()) {
    if (!start || !end) return 0;
    const s = new Date(`${start.slice(0, 10)}T00:00:00+09:00`).getTime();
    const e = new Date(`${end.slice(0, 10)}T00:00:00+09:00`).getTime() + DAY;
    if (e <= s) return 1;
    return Math.max(0, Math.min(1, (today.getTime() - s) / (e - s)));
}

/**
 * 구간을 기간에 고르게 나눠 지금 어느 구간인지 정하고, AI 재설계 기록을 그 날짜가 속한 구간 뒤에 끼운다.
 * 서버엔 '현재 구간'이 따로 없어서 기간 흐름으로만 정한다.
 */
export function buildSectionRows(sections: string[], history: AIDesignHistoryItem[], start?: string, end?: string): SectionRow[] {
    const n = sections.length;
    if (n === 0) return [];
    const nowIdx = Math.min(n - 1, Math.floor(elapsedRatio(start, end) * n));
    const sorted = [...history].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const at = (iso: string) => Math.min(n - 1, Math.floor(elapsedRatio(start, end, new Date(iso)) * n));

    const rows: SectionRow[] = [];
    let k = 0;
    sections.forEach((name, i) => {
        rows.push({ type: 'section', name, state: i < nowIdx ? 'past' : i === nowIdx ? 'now' : 'next' });
        while (k < sorted.length && at(sorted[k].createdAt) <= i) {
            rows.push({ type: 'ai', item: sorted[k], index: k + 1 });
            k++;
        }
    });
    return rows;
}

/** 지금 구간 — 빨간 링이 숨 쉬듯 퍼진다 */
function NowNode() {
    const reduced = useReducedMotion();
    const t = useSharedValue(0);
    useEffect(() => {
        if (!reduced) t.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false);
    }, [t, reduced]);
    const ring = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - t.value), transform: [{ scale: 1 + 0.7 * t.value }] }));
    return (
        <View style={styles.nodeBox}>
            <Animated.View style={[styles.pulse, ring]} />
            <View style={styles.nowNode} />
        </View>
    );
}

/** 구간 세로 트랙. 지난 구간은 빨간 체크, 지금 구간은 빨간 링, 남은 구간은 회색 */
export default function CourseSectionTrack({ rows, selectedAi, onSelectAi }: {
    rows: SectionRow[];
    selectedAi?: number | null;
    onSelectAi?: (item: AIDesignHistoryItem) => void;
}) {
    return (
        <View>
            {rows.map((r, i) => {
                const last = i === rows.length - 1;
                const railOn = r.type === 'ai' || r.state === 'past';
                if (r.type === 'ai') {
                    const on = selectedAi === r.item.id;
                    return (
                        <Animated.View key={`ai-${r.item.id}`} entering={FadeInDown.delay(60 + i * 60).springify().damping(18)}>
                            <Press scale={0.98} haptic="select" onPress={() => onSelectAi?.(r.item)} style={styles.row} accessibilityRole="button">
                                <View style={styles.rail}>
                                    <View style={[styles.nodeBox]}>
                                        <View style={[styles.aiNode, on && styles.aiNodeOn]}>
                                            <Ionicons name="sparkles" size={12} color={on ? V4.onRed : V4.red} />
                                        </View>
                                    </View>
                                    {!last && <View style={[styles.line, styles.lineOn]} />}
                                </View>
                                <View style={styles.text}>
                                    <Text style={styles.title}>AI 코스 재설계 #{r.index}</Text>
                                    <Text style={styles.sub} numberOfLines={2}>
                                        {(r.item.triggerReason || '코스를 다시 짰어요')} · 눌러서 자세히 보기
                                    </Text>
                                </View>
                            </Press>
                        </Animated.View>
                    );
                }
                const sub = milestoneSub(r.name);
                return (
                    <Animated.View key={`s-${r.name}`} entering={FadeInDown.delay(60 + i * 60).springify().damping(18)} style={styles.row}>
                        <View style={styles.rail}>
                            {r.state === 'now' ? (
                                <NowNode />
                            ) : (
                                <View style={styles.nodeBox}>
                                    <View style={[styles.node, r.state === 'past' ? styles.nodePast : styles.nodeNext]}>
                                        {r.state === 'past' && <Ionicons name="checkmark" size={14} color={V4.onRed} />}
                                    </View>
                                </View>
                            )}
                            {!last && <View style={[styles.line, railOn && styles.lineOn]} />}
                        </View>
                        <View style={styles.text}>
                            <Text style={styles.title}>{milestoneLabel(r.name)}</Text>
                            {r.state === 'now' ? (
                                <Text style={styles.now}>NOW · 진행 중</Text>
                            ) : (
                                <Text style={styles.sub}>{[sub, r.state === 'past' ? '지난 구간' : '예정'].filter(Boolean).join(' · ')}</Text>
                            )}
                        </View>
                    </Animated.View>
                );
            })}
        </View>
    );
}

const NODE = 30;

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 12 },
    rail: { width: NODE, alignItems: 'center' },
    nodeBox: { width: NODE, height: NODE, alignItems: 'center', justifyContent: 'center' },
    node: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    nodePast: { backgroundColor: V4.red },
    nodeNext: { backgroundColor: V4.surface2 },
    nowNode: { width: 26, height: 26, borderRadius: 13, borderWidth: 4, borderColor: V4.red, backgroundColor: V4.bg },
    pulse: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: V4.red },
    aiNode: {
        width: 24, height: 24, borderRadius: 12, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '0deg' }],
    },
    aiNodeOn: { backgroundColor: V4.red },
    line: { width: 2.5, flex: 1, minHeight: 18, borderRadius: R4.full, backgroundColor: V4.surface2, marginVertical: 2 },
    lineOn: { backgroundColor: V4.redTint },
    text: { flex: 1, paddingTop: 4, paddingBottom: 18 },
    title: { ...T.bodyB, fontSize: 15, color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 2 },
    now: { ...T.caption, fontSize: 12, color: V4.red, marginTop: 3 },
});
