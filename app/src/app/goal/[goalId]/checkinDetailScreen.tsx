import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useGoalCheckins } from '@hooks/goal/useGoalCheckins';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import ErrorState from '@components/v4/state/ErrorState';
import { CoachLine, koDate } from '@components/ui/goal/parts';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

const DONE = ['COMPLETED', 'SUCCESS', 'VERIFIED', 'APPROVED'];
const TASK_STATUS: Record<string, string> = { PENDING: '오늘 할 일', COMPLETED: '완료', SKIPPED: '건너뜀', MISSED: '놓침' };

/** 오늘 할 일 한 줄 — 끝낸 건 빨간 원 안에 체크가 튀어나온다 */
function TaskRow({ title, sub, done, first }: { title: string; sub: string; done: boolean; first: boolean }) {
    return (
        <View style={[styles.taskRow, !first && styles.divider]}>
            {done ? (
                <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.box, styles.boxOn]}>
                    <Ionicons name="checkmark" size={16} color={V4.onRed} />
                </Animated.View>
            ) : (
                <View style={styles.box} />
            )}
            <View style={styles.flex}>
                <Text style={[styles.taskTitle, done && styles.taskDone]} numberOfLines={2}>{title}</Text>
                {!!sub && <Text style={styles.taskSub} numberOfLines={1}>{sub}</Text>}
            </View>
        </View>
    );
}

export default function GoalCheckinsScreen() {
    const { goalId } = useLocalSearchParams<{ goalId: string }>();
    const parsedGoalId = Number(goalId);
    const { data, loading, error, loadData } = useGoalCheckins(parsedGoalId);
    const [open, setOpen] = useState<number | null>(null);

    if (loading && !data) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.centerText}>체크인을 불러오는 중...</Text>
            </View>
        );
    }

    if (!data) {
        return (
            <Screen showBack aura title="체크인">
                <ErrorState title={error ? '목표별 체크인을 불러오지 못했어요' : '목표를 찾지 못했어요'} onRetry={loadData} />
            </Screen>
        );
    }

    const latestFeedback = data.recentCheckins.find((c) => !!c.aiFeedback)?.aiFeedback?.replace(/\*\*/g, '');
    const coach = data.progressMessage?.trim() || latestFeedback;

    return (
        <Screen
            showBack
            aura
            eyebrow={data.goalTitle}
            title="체크인"
            refreshing={loading}
            onRefresh={loadData}
        >
            <Animated.View entering={rise(0)} style={styles.head}>
                <Text style={styles.section}>오늘 체크인</Text>
                <Text style={styles.count}>
                    <Text style={styles.countNow}>{data.todayCompletedCount}</Text> / {data.todayTotalCount} 완료
                </Text>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Card padding={0}>
                    {data.todayTasks.length === 0 ? (
                        <Text style={styles.none}>오늘 잡힌 할 일이 없어요.</Text>
                    ) : (
                        data.todayTasks.map((task, i) => (
                            <TaskRow
                                key={task.taskId}
                                title={task.title}
                                sub={task.description || TASK_STATUS[task.status] || ''}
                                done={task.status === 'COMPLETED'}
                                first={i === 0}
                            />
                        ))
                    )}
                </Card>
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <Text style={[styles.section, styles.sectionGap]}>최근 기록</Text>
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <Card padding={0}>
                    {data.recentCheckins.length === 0 ? (
                        <Text style={styles.none}>아직 기록이 없어요.</Text>
                    ) : (
                        data.recentCheckins.map((item, i) => {
                            const photo = item.proofImageUrl ? resolveImageUrl(item.proofImageUrl) : '';
                            const done = DONE.includes(item.status) || (item.distanceEarned ?? 0) > 0;
                            const hasMore = !!photo || !!item.note || !!item.aiFeedback;
                            const expanded = open === item.checkInId;
                            const meta = [
                                done ? '인증됨' : '기록됨',
                                (item.distanceEarned ?? 0) > 0 ? `거리 +${item.distanceEarned}` : '',
                            ].filter(Boolean).join(' · ');
                            return (
                                <Press
                                    key={item.checkInId}
                                    scale={hasMore ? 0.99 : 1}
                                    haptic={hasMore ? 'select' : 'none'}
                                    onPress={() => hasMore && setOpen(expanded ? null : item.checkInId)}
                                    style={[styles.rec, i > 0 && styles.divider]}
                                    accessibilityState={{ expanded }}
                                >
                                    <View style={styles.recHead}>
                                        <View style={styles.flex}>
                                            <Text style={styles.recDate}>{koDate(item.checkinDate)}</Text>
                                            <Text style={styles.recSub} numberOfLines={1}>{item.actionTitle} · {meta}</Text>
                                        </View>
                                        {!!photo && !expanded && <Image source={{ uri: photo }} style={styles.thumb} />}
                                        {hasMore && <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={V4.ink4} />}
                                    </View>
                                    {expanded && (
                                        <Animated.View entering={FadeIn.duration(180)} style={styles.recBody}>
                                            {!!photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />}
                                            {!!item.note && <Text style={styles.note}>{item.note}</Text>}
                                            {!!item.aiFeedback && (
                                                <View style={styles.ai}>
                                                    <Text style={styles.aiLabel}>감독관 피드백</Text>
                                                    <Text style={styles.aiText}>{item.aiFeedback.replace(/\*\*/g, '')}</Text>
                                                </View>
                                            )}
                                        </Animated.View>
                                    )}
                                </Press>
                            );
                        })
                    )}
                </Card>
            </Animated.View>

            {!!coach && (
                <Animated.View entering={rise(4)}>
                    <CoachLine text={coach} style={styles.coach} />
                </Animated.View>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.page },
    centerText: { ...T.small, color: V4.ink3 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 32 },
    emptyText: { ...T.body, color: V4.ink3 },

    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    section: { ...T.h, fontSize: 17, color: V4.ink },
    sectionGap: { marginTop: 8 },
    count: { ...T.small, color: V4.ink3 },
    countNow: { fontFamily: 'WantedSans-SemiBold', color: V4.red },

    none: { ...T.body, color: V4.ink3, padding: 20 },
    taskRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    box: {
        width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: V4.ink2,
        alignItems: 'center', justifyContent: 'center',
    },
    boxOn: { backgroundColor: V4.red, borderColor: V4.red },
    taskTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    taskDone: { color: V4.ink2 },
    taskSub: { ...T.small, color: V4.ink3, marginTop: 2 },

    rec: { paddingHorizontal: 20, paddingVertical: 14 },
    recHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    recDate: { ...T.bodyB, fontSize: 15, color: V4.ink },
    recSub: { ...T.small, color: V4.ink2, marginTop: 2 },
    thumb: { width: 36, height: 36, borderRadius: 8, backgroundColor: V4.surface },
    recBody: { gap: 10, marginTop: 12 },
    photo: { width: '100%', height: 180, borderRadius: R4.md, backgroundColor: V4.surface },
    note: { ...T.body, color: V4.ink2 },
    ai: { backgroundColor: V4.surface, borderRadius: R4.md, padding: 12, gap: 4 },
    aiLabel: { ...T.caption, color: V4.red },
    aiText: { ...T.small, color: V4.ink2 },

    coach: { marginTop: 6 },
});
