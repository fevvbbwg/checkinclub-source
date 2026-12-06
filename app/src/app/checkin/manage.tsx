import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMain } from '@hooks/main/useMain';
import checkInService from '@services/checkinService';
import type { CheckInFeedItem, GoalResponse, TodayTask } from '@/types/goal';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import Segment from '@components/v4/Segment';
import MorphText from '@components/v4/MorphText';
import EmptyState from '@components/v4/state/EmptyState';
import ErrorState from '@components/v4/state/ErrorState';
import { SkeletonBlock, SkeletonGroup } from '@components/v4/state/Skeleton';
import QuickCheckInSheet from '@components/common/QuickCheckInSheet';
import CheckInModal from '@components/ui/checkin/CheckInModal';
import CheckInResultModal from '@components/ui/checkin/CheckInResultModal';
import { weekDays } from '@utils/checkinInsights';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);
const HISTORY = '/checkin/CheckInHistoryScreen';
const RING = 116;
const STROKE = 12;

const VIEWS: { icon: IconName; label: string; color: string; tint: string; href: string }[] = [
    { icon: 'bar-chart', label: '통계', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)', href: `${HISTORY}?tab=stats` },
    { icon: 'calendar', label: '캘린더', color: '#3B9BE8', tint: 'rgba(59,155,232,0.14)', href: '/checkin/CheckInCalendarScreen' },
    { icon: 'git-commit', label: '타임라인', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)', href: `${HISTORY}?tab=timeline` },
    { icon: 'film', label: '필름', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)', href: `${HISTORY}?tab=film` },
    { icon: 'images', label: '피드', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: '/checkin/CheckInFeedScreen' },
    { icon: 'apps', label: '전체 기록', color: V4.red, tint: 'rgba(245,38,74,0.12)', href: '/checkin/records' },
];

/** 인증 방식 — 행 오른쪽 아이콘과 요약 문구에 쓴다 */
function proof(t: TodayTask): { icon: IconName; label: string } {
    const m = t.verificationMethod;
    if (m === 'PHOTO_ONLY' || m === 'PHOTO_TEXT' || m === 'NUMERIC_PHOTO') return { icon: 'camera-outline', label: '사진' };
    if (m === 'NUMERIC_ONLY' || t.actionKind === 'MEASUREMENT') return { icon: 'speedometer-outline', label: '숫자' };
    if (m === 'TEXT_ONLY') return { icon: 'create-outline', label: '글' };
    return { icon: 'chevron-forward', label: '체크만' };
}

type Group = { key: string; title: string; icon: IconName; tasks: TodayTask[]; done: number };

function groupTasks(tasks: TodayTask[], goals: GoalResponse[], byCrew: boolean): Group[] {
    const crewOf = new Map(goals.map((g) => [g.goalId, g.crewName || null]));
    const map = new Map<string, Group>();
    for (const t of tasks) {
        const crew = crewOf.get(t.goalId) ?? null;
        const key = byCrew ? (crew ? `c_${crew}` : 'personal') : `g_${t.goalId}`;
        const title = byCrew ? (crew ?? '개인 목표') : (t.goalTitle ?? `목표 #${t.goalId}`);
        const icon: IconName = byCrew ? (crew ? 'people' : 'person') : (crew ? 'people' : 'flag');
        if (!map.has(key)) map.set(key, { key, title, icon, tasks: [], done: 0 });
        const g = map.get(key)!;
        g.tasks.push(t);
        if (t.status === 'COMPLETED') g.done++;
    }
    const list = Array.from(map.values());
    list.forEach((g) => g.tasks.sort((a, b) => (a.status === 'COMPLETED' ? 1 : 0) - (b.status === 'COMPLETED' ? 1 : 0)));
    // 남은 게 많은 묶음을 위로, 개인 목표 묶음은 크루 뒤로
    return list.sort((a, b) =>
        (a.key === 'personal' ? 1 : 0) - (b.key === 'personal' ? 1 : 0)
        || (b.tasks.length - b.done) - (a.tasks.length - a.done));
}

function Ring({ done, total }: { done: number; total: number }) {
    const r = (RING - STROKE) / 2;
    const c = 2 * Math.PI * r;
    const pct = total > 0 ? done / total : 0;
    return (
        <View style={styles.ring}>
            <Svg width={RING} height={RING} style={styles.ringSvg}>
                <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={V4.surface} strokeWidth={STROKE} fill="none" />
                {pct > 0 && (
                    <Circle
                        cx={RING / 2} cy={RING / 2} r={r}
                        stroke={V4.red} strokeWidth={STROKE} fill="none" strokeLinecap="round"
                        strokeDasharray={`${c * pct} ${c}`}
                    />
                )}
            </Svg>
            <View style={styles.ringCenter}>
                <View style={styles.ringNumRow}>
                    <MorphText value={done} style={styles.ringNum} />
                    <Text style={styles.ringOf}>/{total}</Text>
                </View>
                <Text style={styles.ringLabel}>오늘</Text>
            </View>
        </View>
    );
}

function Mark({ done }: { done: boolean }) {
    if (!done) return <View style={styles.mark} />;
    return (
        <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={[styles.mark, styles.markOn]}>
            <Ionicons name="checkmark" size={15} color={V4.onRed} />
        </Animated.View>
    );
}

/**
 * 체크인 관리 — 오늘 진행을 고리로 보여 주고, 빠른 체크인과 목표별 · 크루별 할 일을 한 화면에 모은다.
 * 할 일을 누르면 바로 인증 창이 열리고, 보내는 건 창 안에서 길게 눌러야 한다.
 */
export default function CheckInManageScreen() {
    const m = useMain({ isLoaded: true });
    const [quick, setQuick] = useState(false);
    const [byCrew, setByCrew] = useState(0);
    const [history, setHistory] = useState<CheckInFeedItem[]>([]);

    const tasks: TodayTask[] = m.dashboard?.todayTasks ?? [];
    const goals: GoalResponse[] = m.dashboard?.activeGoals ?? [];
    const done = tasks.filter((t) => t.status === 'COMPLETED').length;
    const left = tasks.filter((t) => t.status !== 'COMPLETED');
    const groups = useMemo(() => groupTasks(tasks, goals, byCrew === 1), [tasks, goals, byCrew]);
    const week = useMemo(() => weekDays(history), [history]);
    const streak = m.dashboard?.currentStreak ?? 0;

    useEffect(() => {
        if (!m.dashboard) return;
        checkInService.getCheckInHistory().then(setHistory).catch(() => {});
    }, [!!m.dashboard, done]);

    const mix = (() => {
        const n = new Map<string, number>();
        left.forEach((t) => { const k = proof(t).label; n.set(k, (n.get(k) ?? 0) + 1); });
        return Array.from(n.entries()).map(([k, v]) => `${k} ${v}`).join(' · ');
    })();

    const headline = tasks.length === 0
        ? '오늘은 쉬어 가요'
        : left.length === 0 ? '오늘 몫을 다 했어요' : `${left.length}개 남았어요`;

    const closeQuick = () => { setQuick(false); m.loadDashboard(); };

    return (
        <>
            <CheckInModal
                visible={m.modalVisible}
                action={m.selectedTask}
                note={m.checkInNote}
                setNote={m.setCheckInNote}
                valueReported={m.valueReported}
                setValueReported={m.setValueReported}
                photo={m.checkInPhoto}
                loading={m.checkingIn}
                onPhotoPress={m.handlePhotoPress}
                onSubmit={m.handleCheckInSubmit}
                onClose={m.handleModalClose}
            />
            <CheckInResultModal visible={!!m.checkInResult} {...(m.checkInResult ?? {})} onClose={m.handleResultClose} />
            <QuickCheckInSheet visible={quick} onClose={closeQuick} />

            <Screen showBack title="체크인 관리" refreshing={m.loading && !!m.dashboard} onRefresh={m.loadDashboard}>
                {m.loading && !m.dashboard ? (
                    <SkeletonGroup style={styles.gap}>
                        <SkeletonBlock height={290} radius={R4.card} />
                        <SkeletonBlock height={96} radius={R4.card} />
                        <SkeletonBlock height={180} radius={R4.card} />
                    </SkeletonGroup>
                ) : !m.dashboard && m.loadError ? (
                    <ErrorState title="오늘 할 일을 불러오지 못했어요" body={m.loadError} onRetry={m.loadDashboard} />
                ) : (
                    <>
                        <Animated.View entering={rise(0)}>
                            <Card padding={20} style={styles.todayCard}>
                                <Ring done={done} total={tasks.length} />
                                <Text style={styles.headline}>{headline}</Text>
                                {!!mix && <Text style={styles.mix}>{mix}</Text>}
                                {left.length > 0 && (
                                    <View style={styles.cta}>
                                        <Button label="빠른 체크인" icon="flash" onPress={() => setQuick(true)} />
                                        <Text style={styles.ctaSub}>한 번에 여러 개를 골라 인증해요</Text>
                                    </View>
                                )}
                            </Card>
                        </Animated.View>

                        <Animated.View entering={rise(1)}>
                            <Card padding={18}>
                                <View style={styles.cardHead}>
                                    <Text style={styles.cardTitle}>이번 주</Text>
                                    <Text style={styles.cardNum}>{streak}일 연속</Text>
                                </View>
                                <View style={styles.week}>
                                    {week.map((d) => (
                                        <View key={d.key} style={styles.weekDay}>
                                            <View style={[styles.weekDot, d.done && styles.weekDotOn, !d.done && d.today && styles.weekDotToday]}>
                                                {d.done && <Ionicons name="checkmark" size={14} color={V4.onRed} />}
                                            </View>
                                            <Text style={[styles.weekLabel, d.today && styles.weekLabelToday]}>{d.label}</Text>
                                        </View>
                                    ))}
                                </View>
                            </Card>
                        </Animated.View>

                        <View style={styles.sectionHead}>
                            <Text style={styles.sectionTitle}>오늘 할 일</Text>
                        </View>
                        {tasks.length === 0 ? (
                            <EmptyState
                                compact
                                title="오늘 할 일이 없어요"
                                body="목표를 만들면 매일 할 일이 여기에 모여요."
                                action={{ label: '목표 관리로 가기', onPress: () => router.push('/goal/manage' as any) }}
                            />
                        ) : (
                            <>
                                <Segment tabs={['목표별', '크루별']} active={byCrew} onChange={setByCrew} />
                                <Animated.View key={byCrew} entering={FadeIn.duration(180)} style={styles.gap}>
                                    {groups.map((g) => (
                                        <Card key={g.key} padding={0}>
                                            <View style={styles.groupHead}>
                                                <View style={styles.groupIcon}><Ionicons name={g.icon} size={13} color={V4.red} /></View>
                                                <Text style={styles.groupTitle} numberOfLines={1}>{g.title}</Text>
                                                <Text style={styles.groupNum}>{g.done} / {g.tasks.length}</Text>
                                            </View>
                                            {g.tasks.map((t) => {
                                                const isDone = t.status === 'COMPLETED';
                                                const p = proof(t);
                                                return (
                                                    <Press
                                                        key={t.taskId}
                                                        scale={1}
                                                        disabled={isDone}
                                                        onPress={() => m.handleCheckInPress(t)}
                                                        style={[styles.task, styles.divider]}
                                                        accessibilityLabel={`${t.title}${isDone ? ', 완료' : ''}`}
                                                    >
                                                        <Mark done={isDone} />
                                                        <View style={styles.flex}>
                                                            <Text style={[styles.taskTitle, isDone && styles.taskDone]} numberOfLines={1}>{t.title}</Text>
                                                            <Text style={styles.taskSub} numberOfLines={1}>
                                                                {byCrew === 1 ? (t.goalTitle ?? '') : (t.milestoneName || `${p.label} 인증`)}
                                                            </Text>
                                                        </View>
                                                        {isDone ? (
                                                            <View style={styles.donePill}><Text style={styles.donePillText}>완료</Text></View>
                                                        ) : (
                                                            <View style={styles.go}><Ionicons name={p.icon} size={15} color={V4.ink2} /></View>
                                                        )}
                                                    </Press>
                                                );
                                            })}
                                        </Card>
                                    ))}
                                </Animated.View>
                            </>
                        )}

                        <View style={styles.sectionHead}>
                            <Text style={styles.sectionTitle}>기록 보기</Text>
                        </View>
                        <Card padding={12} style={styles.grid}>
                            {VIEWS.map((v) => (
                                <Press key={v.label} scale={0.9} onPress={() => router.push(v.href as any)} style={styles.item} accessibilityLabel={v.label}>
                                    <View style={[styles.tile, { backgroundColor: v.tint }]}><Ionicons name={v.icon} size={22} color={v.color} /></View>
                                    <Text style={styles.itemLabel} numberOfLines={1}>{v.label}</Text>
                                </Press>
                            ))}
                        </Card>
                    </>
                )}
            </Screen>
        </>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    gap: { gap: 12 },

    todayCard: { alignItems: 'center' },
    ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    ringSvg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
    ringCenter: { alignItems: 'center' },
    ringNumRow: { flexDirection: 'row', alignItems: 'baseline' },
    ringNum: { ...T.num, fontSize: 32, lineHeight: 38, color: V4.ink },
    ringOf: { ...T.bodyB, color: V4.ink3 },
    ringLabel: { ...T.caption, color: V4.ink3 },
    headline: { ...T.h, fontSize: 17, color: V4.ink },
    mix: { ...T.small, color: V4.ink3, marginTop: 3 },
    cta: { alignSelf: 'stretch', marginTop: 16, gap: 8 },
    ctaSub: { ...T.caption, color: V4.ink3, textAlign: 'center' },

    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    cardTitle: { ...T.h, color: V4.ink },
    cardNum: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    week: { flexDirection: 'row', justifyContent: 'space-between' },
    weekDay: { alignItems: 'center', gap: 6 },
    weekDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center' },
    weekDotOn: { backgroundColor: V4.red },
    weekDotToday: { borderWidth: 1.5, borderColor: V4.red, backgroundColor: 'transparent' },
    weekLabel: { ...T.caption, color: V4.ink3 },
    weekLabelToday: { color: V4.ink, fontWeight: '700' },

    sectionHead: { marginTop: 6 },
    sectionTitle: { ...T.h, color: V4.ink },

    groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
    groupIcon: {
        width: 24, height: 24, borderRadius: 8, borderCurve: 'continuous',
        backgroundColor: 'rgba(245,38,74,0.12)', alignItems: 'center', justifyContent: 'center',
    },
    groupTitle: { ...T.bodyB, fontSize: 14, color: V4.ink2, flex: 1 },
    groupNum: { ...T.small, fontWeight: '700', color: V4.ink3, fontVariant: ['tabular-nums'] },
    task: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 62, paddingVertical: 11 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    taskTitle: { ...T.bodyB, color: V4.ink },
    taskDone: { color: V4.ink3, textDecorationLine: 'line-through' },
    taskSub: { ...T.small, color: V4.ink3, marginTop: 2 },
    mark: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: V4.ink3, alignItems: 'center', justifyContent: 'center' },
    markOn: { backgroundColor: V4.red, borderColor: V4.red },
    go: { width: 32, height: 32, borderRadius: 16, backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center' },
    donePill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: R4.full, backgroundColor: 'rgba(245,38,74,0.12)' },
    donePillText: { ...T.caption, fontWeight: '700', color: V4.red },

    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
    item: { width: '33.33%', alignItems: 'center', gap: 5 },
    tile: { width: 48, height: 48, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    itemLabel: { ...T.caption, color: V4.ink },
});
