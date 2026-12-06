import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Progress from '@components/v4/Progress';
import Press from '@components/v4/Press';
import MorphText from '@components/v4/MorphText';
import CheckInModal from '@components/ui/checkin/CheckInModal';
import CheckInResultModal from '@components/ui/checkin/CheckInResultModal';
import EmptyState from '@components/v4/state/EmptyState';
import ErrorState from '@components/v4/state/ErrorState';
import { HomeSkeleton } from '@components/v4/state/Skeleton';
import Aura from '@components/v4/Aura';
import ActivityPanel from './ActivityPanel';
import HomeShortcuts from './HomeShortcuts';
import IconButton from '@components/v4/IconButton';
import GoalCarousel from './GoalCarousel';
import { clampLevel } from '@components/race/carShapes';
import Supervisor from '@components/supervisor/Supervisor';
import StreakFlameCard from '@components/signature/StreakFlame';
import DaySkyCard from '@components/signature/DaySky';
import LiveChiki from '@components/signature/LiveChiki';
import { moodFromRecord } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import DayAgendaCard from '@components/ui/calendar/DayAgendaCard';
import aiService from '@services/AiSupervisorService';
import { useTodayPace } from '@hooks/calendar/useTodayPace';
import checkInService from '@services/checkinService';
import { weekDays } from '@utils/checkinInsights';
import type { CheckInFeedItem, GoalResponse, TodayTask } from '@/types/goal';
import { S4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const WDAY = ['일', '월', '화', '수', '목', '금', '토'];
const TASKS_VISIBLE = 5;

function todayLabel() {
    const d = new Date();
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WDAY[d.getDay()]}요일`;
}

function headline(name: string, remaining: number, total: number, hasGoal: boolean) {
    if (!hasGoal) return `${name}님,\n첫 목표를 세워볼까요`;
    if (total === 0) return `${name}님,\n오늘은 쉬어 가요`;
    if (remaining === 0) return `${name}님,\n오늘 몫을 다 했어요`;
    return `${name}님,\n오늘 ${remaining}개 남았어요`;
}

/** 행을 누르기 전에 무엇을 준비해야 하는지 — 사진 · 숫자 · 글 */
function effortIcon(t: TodayTask): IconName {
    const m = t.verificationMethod;
    if (m === 'PHOTO_ONLY' || m === 'PHOTO_TEXT' || m === 'NUMERIC_PHOTO') return 'camera-outline';
    if (m === 'NUMERIC_ONLY' || t.actionKind === 'MEASUREMENT') return 'speedometer-outline';
    if (m === 'TEXT_ONLY') return 'create-outline';
    return 'chevron-forward';
}

function Check({ done }: { done: boolean }) {
    if (!done) return <View style={styles.boxOff} />;
    return (
        <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={styles.boxOn}>
            <Ionicons name="checkmark" size={15} color={V4.onRed} />
        </Animated.View>
    );
}

function SectionHead({ title, action, onAction, onAdd, addLabel }: {
    title: string;
    action?: string;
    onAction?: () => void;
    /** 제목 옆 더하기 — 새로 만들기 */
    onAdd?: () => void;
    addLabel?: string;
}) {
    return (
        <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <View style={styles.sectionActions}>
                {!!onAdd && (
                    <Press scale={0.9} onPress={onAdd} hitSlop={10} style={styles.addBtn} accessibilityLabel={addLabel}>
                        <Ionicons name="add" size={18} color={V4.red} />
                    </Press>
                )}
                {!!action && (
                    <Press scale={0.96} onPress={onAction} hitSlop={10} style={styles.sectionActionRow}>
                        <Text style={styles.sectionAction}>{action}</Text>
                        <Ionicons name="chevron-forward" size={14} color={V4.red} />
                    </Press>
                )}
            </View>
        </View>
    );
}

function WeekStrip({ items }: { items: CheckInFeedItem[] }) {
    const days = useMemo(() => weekDays(items), [items]);
    return (
        <View style={styles.week}>
            {days.map((d) => (
                <View key={d.key} style={styles.weekDay}>
                    <Text style={[styles.weekLabel, d.today && styles.weekLabelToday]}>{d.label}</Text>
                    <View style={[styles.weekDot, d.done && styles.weekDotOn, !d.done && d.today && styles.weekDotToday]}>
                        {d.done && <Ionicons name="checkmark" size={14} color={V4.onRed} />}
                    </View>
                </View>
            ))}
        </View>
    );
}




export default function HomeV4View(props: any) {
    const { dashboard, loading } = props;
    const [showAll, setShowAll] = useState(false);
    const [history, setHistory] = useState<CheckInFeedItem[]>([]);
    const [redesign, setRedesign] = useState<{ count: number; reason: string } | null>(null);
    const [adviceOpen, setAdviceOpen] = useState(false);
    const { supervisor } = useSupervisor();
    const pace = useTodayPace();
    const paceDown = !!pace?.heavy;

    const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const goals: GoalResponse[] = (dashboard?.activeGoals ?? []).filter(
        (g: GoalResponse) => g.targetDate == null || g.targetDate >= today,
    );
    const tasks: TodayTask[] = dashboard?.todayTasks ?? [];

    const done = tasks.filter((t) => t.status === 'COMPLETED').length;
    const total = tasks.length;
    const remaining = Math.max(total - done, 0);
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const avgProgress = goals.length
        ? Math.round(goals.reduce((s, g) => s + (g.completionRate ?? 0), 0) / goals.length)
        : 0;
    const streak = dashboard?.currentStreak ?? 0;

    // 체크인을 마치면 이번 주 줄도 바로 채워지도록 완료 수가 바뀔 때 다시 읽는다
    useEffect(() => {
        if (!dashboard) return;
        checkInService.getCheckInHistory().then(setHistory).catch(() => {});
    }, [!!dashboard, done]);

    useEffect(() => {
        if (!dashboard) return;
        aiService.getPendingRecommendations()
            .then((list) => {
                if (!list?.length) return setRedesign(null);
                const ids = new Set(list.map((r) => r.interventionId));
                setRedesign({ count: ids.size, reason: list[0].triggerReason });
            })
            .catch(() => setRedesign(null));
    }, [!!dashboard]);

    const pending = useMemo(
        () => tasks
            .filter((t) => t.status !== 'COMPLETED')
            .sort((a, b) => (a.sequenceOrder ?? 999) - (b.sequenceOrder ?? 999)),
        [tasks],
    );
    const ordered = useMemo(
        () => [...pending, ...tasks.filter((t) => t.status === 'COMPLETED')],
        [pending, tasks],
    );
    const next = pending[0];
    const shown = showAll ? ordered : ordered.slice(0, TASKS_VISIBLE);

    const name = dashboard?.nickname || dashboard?.username || '레이서';
    const inspiration = dashboard?.dailyInspiration;
    const { mood, fluff, glow } = moodFromRecord({ streak, remaining, total });
    const statCards: { icon: IconName; color: string; value: string; label: string; href?: string }[] = [
        { icon: 'flame', color: V4.red, value: `${streak}일`, label: '연속' },
        { icon: 'flash', color: '#FFB020', value: `${dashboard?.energy ?? 0}%`, label: '에너지' },
        { icon: 'disc', color: V4.coral, value: `${avgProgress}%`, label: '평균 달성' },
        { icon: 'car-sport', color: V4.red, value: `LV ${clampLevel(dashboard?.vehicleLevel)}`, label: '내 차고', href: '/profile/garage' },
    ];

    const openCheckIn = (t?: TodayTask) => props.handleCheckInPress?.(t ?? next ?? tasks[0]);

    const bubble = (() => {
        if (goals.length === 0) return '목표를 한 문장으로 말해 주세요. 코스는 제가 그려요.';
        if (total === 0) return '오늘은 쉬어 가요. 쉬는 날도 코스의 일부예요.';
        if (remaining === 0) return streak > 0 ? `오늘 몫 끝! ${streak}일째 이어 가요.` : '오늘 몫을 다 채웠어요.';
        if (paceDown && pace?.message) return pace.message;
        return `${remaining}개 남았어요. 같이 가요!`;
    })();

    // 처음 받는 동안은 홈 모양 뼈대를 먼저 깐다
    if (loading && !dashboard) return <HomeSkeleton />;

    if (!dashboard && props.loadError) {
        return (
            <View style={styles.loadError}>
                <Aura height={360} />
                <ErrorState
                    fill
                    title="홈을 불러오지 못했어요"
                    body={props.loadError}
                    onRetry={props.loadDashboard}
                />
            </View>
        );
    }

    return (
        <>
            <CheckInModal
                visible={props.modalVisible}
                action={props.selectedTask}
                note={props.checkInNote}
                setNote={props.setCheckInNote}
                valueReported={props.valueReported}
                setValueReported={props.setValueReported}
                photo={props.checkInPhoto}
                loading={props.checkingIn}
                onPhotoPress={props.handlePhotoPress}
                onSubmit={props.handleCheckInSubmit}
                onClose={props.handleModalClose}
            />

            <CheckInResultModal
                visible={!!props.checkInResult}
                {...(props.checkInResult ?? {})}
                onClose={props.handleResultClose}
            />

            <Screen
                showBell
                right={<IconButton icon="search" onPress={() => router.push('/search' as any)} />}
                eyebrow={todayLabel()}
                refreshing={loading}
                onRefresh={props.loadDashboard}
            >
                <DaySkyCard
                    title={headline(name, remaining, total, goals.length > 0)}
                    level={clampLevel(dashboard?.vehicleLevel)}
                    driver={supervisor}
                />
                <Press scale={0.98} onPress={() => router.push('/aiChat/AIChattingScreen' as any)} style={styles.bubbleRow}>
                    <Supervisor config={supervisor} size={50} mood={mood} fluff={fluff} glow={glow} interactive={false} />
                    <View style={styles.bubble}>
                        <Text style={styles.bubbleName} numberOfLines={1}>{supervisor.name}</Text>
                        <Text style={styles.bubbleText}>{bubble}</Text>
                    </View>
                </Press>

                <View style={styles.statRow}>
                    {statCards.map((c) => (
                        <Press
                            key={c.label}
                            scale={0.95}
                            disabled={!c.href}
                            onPress={() => c.href && router.push(c.href as any)}
                            style={styles.stat}
                            accessibilityLabel={`${c.label} ${c.value}`}
                        >
                            <Ionicons name={c.icon} size={16} color={c.color} />
                            <Text style={styles.statValue} numberOfLines={1}>{c.value}</Text>
                            <Text style={styles.statLabel} numberOfLines={1}>{c.label}</Text>
                        </Press>
                    ))}
                </View>

                <HomeShortcuts />

                {!!redesign && (
                    <Press scale={0.98} onPress={() => router.push('/ai/AiRecommendationScreen' as any)} style={styles.alert}>
                        <View style={styles.alertIcon}><Ionicons name="warning" size={18} color="#E8920C" /></View>
                        <View style={styles.flex}>
                            <Text style={styles.rowTitle} numberOfLines={1}>재설계 제안이 {redesign.count}건 있어요</Text>
                            <Text style={styles.rowSub} numberOfLines={1}>{redesign.reason}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={V4.ink3} />
                    </Press>
                )}

                <SectionHead
                    title="지금 달리는 목표"
                    action="내 목표"
                    onAction={() => router.push('/goal/MyGoalsScreen' as any)}
                    onAdd={goals.length > 0 ? () => router.push('/goal/create/CreateGoalScreen' as any) : undefined}
                    addLabel="새 목표 만들기"
                />
                {goals.length === 0 ? (
                    <EmptyState
                        title="아직 달릴 코스가 없어요"
                        body="목표를 한 문장 알려 주면 코스를 그려 드릴게요."
                        action={{ label: '첫 목표 만들기', onPress: () => router.push('/goal/create/CreateGoalScreen' as any) }}
                        style={styles.empty}
                    />
                ) : (
                    <GoalCarousel goals={goals} tasks={tasks} level={dashboard?.vehicleLevel} onCheckIn={openCheckIn} />
                )}

                <DayAgendaCard date={today} />

                {/* 오늘 할 일 */}
                {total > 0 && (
                    <Card padding={0}>
                        <View style={styles.todayHead}>
                            <View style={styles.todayTitleRow}>
                                <Text style={styles.sectionTitle}>오늘 할 일</Text>
                                <View style={styles.todayNumRow}>
                                    <MorphText value={done} style={styles.todayNum} />
                                    <Text style={styles.todayOf}> / {total}</Text>
                                </View>
                            </View>
                            <Progress percent={percent} height={6} delay={160} />
                        </View>
                        {shown.map((t) => {
                            const isDone = t.status === 'COMPLETED';
                            return (
                                <Press
                                    key={t.taskId}
                                    scale={1}
                                    disabled={isDone}
                                    onPress={() => openCheckIn(t)}
                                    style={[styles.taskRow, styles.divider]}
                                >
                                    <Check done={isDone} />
                                    <View style={styles.flex}>
                                        <Text style={[styles.rowTitle, isDone && styles.taskDone]} numberOfLines={1}>
                                            {t.title}
                                        </Text>
                                        {!!t.goalTitle && (
                                            <Text style={styles.rowSub} numberOfLines={1}>{t.goalTitle}</Text>
                                        )}
                                    </View>
                                    {!isDone && <Ionicons name={effortIcon(t)} size={16} color={V4.ink3} />}
                                </Press>
                            );
                        })}
                        {ordered.length > TASKS_VISIBLE && (
                            <Press scale={1} onPress={() => setShowAll((v) => !v)} style={[styles.more, styles.divider]}>
                                <Text style={styles.moreText}>
                                    {showAll ? '접기' : `${ordered.length - TASKS_VISIBLE}개 더 보기`}
                                </Text>
                                <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={15} color={V4.ink2} />
                            </Press>
                        )}
                        {!!next && (
                            <View style={styles.todayCta}>
                                <Button label="이것부터 체크인" icon="checkmark" onPress={() => openCheckIn(next)} />
                            </View>
                        )}
                    </Card>
                )}

                {total > 0 && (
                    <Card>
                        <LiveChiki done={done} total={total} size={200} />
                    </Card>
                )}

                {/* 이번 주 */}
                <StreakFlameCard streak={streak} best={dashboard?.longestStreak} />
                <Card padding={18}>
                    <WeekStrip items={history} />
                </Card>

                <ActivityPanel />

                {!!inspiration?.aiAdvice?.trim() && (
                    <Card>
                        <Text style={styles.bubbleName}>{supervisor.name}의 오늘 한마디</Text>
                        <Text style={styles.adviceText} numberOfLines={adviceOpen ? undefined : 2}>{inspiration.aiAdvice.trim()}</Text>
                        <Press scale={1} onPress={() => setAdviceOpen((v) => !v)} style={styles.adviceMore} hitSlop={8}>
                            <Text style={styles.sectionAction}>{adviceOpen ? '접기' : '전체 보기'}</Text>
                        </Press>
                    </Card>
                )}

                {!!inspiration?.quote && (
                    <View style={styles.quoteWrap}>
                        <Text style={styles.quote}>“{inspiration.quote}”</Text>
                        {!!inspiration.author && <Text style={styles.quoteBy}>{inspiration.author}</Text>}
                    </View>
                )}
            </Screen>
        </>
    );
}

const styles = StyleSheet.create({
    loadError: { flex: 1, backgroundColor: V4.page, overflow: 'hidden' },
    flex: { flex: 1 },

    bubbleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    bubble: { flex: 1, backgroundColor: V4.bg, borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 9, ...S4.card },
    bubbleName: { ...T.caption, color: V4.red },
    bubbleText: { ...T.small, fontFamily: T.bodyB.fontFamily, color: V4.ink, marginTop: 1 },
    statRow: { flexDirection: 'row', gap: 7 },
    stat: { flex: 1, backgroundColor: V4.bg, borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 9, paddingTop: 12, paddingBottom: 11, ...S4.card },
    statValue: { ...T.bodyB, fontFamily: T.num.fontFamily, color: V4.ink, marginTop: 6, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.caption, fontSize: 10.5, color: V4.ink3, marginTop: 1 },
    alert: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: V4.bg, borderRadius: 20, borderCurve: 'continuous', padding: 12, ...S4.card },
    alertIcon: { width: 36, height: 36, borderRadius: 12, borderCurve: 'continuous', backgroundColor: 'rgba(255,176,32,0.16)', alignItems: 'center', justifyContent: 'center' },
    todayCta: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 },
    adviceText: { ...T.body, color: V4.ink2, marginTop: 6 },
    adviceMore: { alignSelf: 'flex-start', marginTop: 6, minHeight: 24 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
    sectionTitle: { ...T.h, color: V4.ink },
    sectionAction: { ...T.bodyB, color: V4.red },
    sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sectionActionRow: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 },
    addBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center' },

    todayHead: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14, gap: 12 },
    todayTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    todayNumRow: { flexDirection: 'row', alignItems: 'baseline' },
    todayNum: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    todayOf: { ...T.bodyB, color: V4.ink3 },

    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 2 },

    taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, minHeight: 60, paddingVertical: 10 },
    taskDone: { color: V4.ink3, textDecorationLine: 'line-through' },
    boxOn: {
        width: 24, height: 24, borderRadius: 12, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    boxOff: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: V4.ink4 },
    more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48 },
    moreText: { ...T.small, color: V4.ink2 },

    streakRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    streakNumRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
    streakNum: { ...T.num, color: V4.ink, fontVariant: ['tabular-nums'] },
    streakUnit: { ...T.bodyB, color: V4.ink2 },
    week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
    weekDay: { alignItems: 'center', gap: 6 },
    weekLabel: { ...T.caption, fontSize: 11, color: V4.ink3 },
    weekLabelToday: { color: V4.ink },
    weekDot: {
        width: 30, height: 30, borderRadius: 15, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    weekDotOn: { backgroundColor: V4.red },
    weekDotToday: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: V4.red },

    empty: { paddingTop: 16 },

    quoteWrap: { paddingHorizontal: 8, paddingTop: 14 },
    quote: { ...T.body, color: V4.ink2 },
    quoteBy: { ...T.small, color: V4.ink3, marginTop: 8 },
});
