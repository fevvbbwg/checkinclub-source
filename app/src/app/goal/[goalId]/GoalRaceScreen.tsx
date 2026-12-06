import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '@components/v4/Screen';
import ErrorState from '@components/v4/state/ErrorState';
import Button from '@components/v4/Button';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { CardTitle } from '@components/coach/CoachTabs';
import { useGoalFeed } from '@hooks/goal/useGoalFeed';
import { useGoalHeatmap } from '@hooks/goal/useGoalHeatmap';
import { useGoalAIHistory } from '@hooks/goal/useGoalAIHistory';
import { useRaceResult } from '@hooks/goal/useRaceResult';
import { useGoalCourse } from '@hooks/goal/useGoalCourse';
import { useVehicleLevel } from '@hooks/goal/useVehicleLevel';
import { useGoalSchedules } from '@hooks/calendar/useGoalSchedules';
import { GoalScheduleCard } from '@components/ui/goal/GoalScheduleCard';
import { RacePostmortemModal } from '@components/ui/goal/RacePostmortemModal';
import { RedesignAlertModal } from '@components/ui/goal/RedesignAlertModal';
import GoalRedesignModal from '@components/ui/goal/GoalRedesignModal';
import VerticalRaceTrack from '@components/ui/goal/VerticalRaceTrack';
import OvalTrack, { TrackLegend } from '@components/ui/goal/OvalTrack';
import CourseSectionTrack, { buildSectionRows, courseSections, elapsedRatio } from '@components/ui/goal/CourseSectionTrack';
import { CoachLine, StatTiles, StatusDot, Tag, VERIFY_LABEL, koDate, koDateTime, milestoneLabel, seoulToday } from '@components/ui/goal/parts';
import { AIDesignHistoryItem, GOAL_TYPE_INFO, GoalResponse } from '@/types/goal';
import crewService from '@services/CrewService';
import reportService from '@services/reportService';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);
const DONE = ['COMPLETED', 'VERIFIED', 'APPROVED', 'SUCCESS'];
const VIEWS = ['트랙', '구간', '날짜별'] as const;

const num = (v: unknown) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) ? Number(v) : null);

/** 목표 유형별 수치 — 서버가 들고 있는 값만 줄로 꺼낸다 */
function metricRows(goal: GoalResponse) {
    const d = goal.typeSpecificData ?? {};
    const unit = typeof d.unit === 'string' ? d.unit : '';
    const fmt = (v: unknown, u = unit) => {
        const n = num(v);
        return n == null ? null : `${n.toLocaleString('ko-KR')}${u}`;
    };
    const rows: { k: string; v: string | null }[] = [];
    if (goal.goalType === 'TYPE_A') {
        rows.push({ k: '시작 값', v: fmt(d.start_value) }, { k: '목표 값', v: fmt(d.target_value) }, { k: '지금 값', v: fmt(d.current_value) });
    } else if (goal.goalType === 'TYPE_B') {
        rows.push({ k: '목표 총량', v: fmt(d.target_total) }, { k: '지금까지', v: fmt(d.current_total) });
    } else if (goal.goalType === 'TYPE_D') {
        rows.push({ k: '목표 일수', v: fmt(d.target_days, '일') }, { k: '성공한 날', v: fmt(d.success_days, '일') }, { k: '연속', v: fmt(d.current_streak, '일') });
    }
    return rows.filter((r) => r.v != null) as { k: string; v: string }[];
}

/** 감독관 한마디 — 서버가 준 진행 문장이 있으면 그걸, 없으면 숫자로 고른 짧은 말 */
function coachText(message: string | undefined, rate: number, streak: number) {
    if (message?.trim()) return message.trim();
    if (rate >= 80) return '결승선이 가까워요. 이대로 이어 가요.';
    if (rate >= 50) return '좋은 흐름이에요. 오늘 한 칸만 더 가요.';
    if (streak === 0 && rate > 0) return '쉬어 가도 괜찮아요. 오늘 하나부터 다시 시작해요.';
    return '코스를 확인하고 오늘 할 일부터 가볍게 시작해요.';
}

export default function GoalRaceScreen() {
    const { goalId, readOnly, viewUserId, crewId, viewUserName } = useLocalSearchParams<{
        goalId: string;
        readOnly?: string;
        viewUserId?: string;
        crewId?: string;
        viewUserName?: string;
    }>();

    const isReadOnly = readOnly === 'true';
    const parsedCrewId = crewId ? Number(crewId) : null;
    const parsedViewUserId = viewUserId ? Number(viewUserId) : null;

    const [resolvedGoalId, setResolvedGoalId] = useState<number | null>(
        isReadOnly ? null : Number(goalId)
    );
    const [resolveError, setResolveError] = useState(false);

    useEffect(() => {
        if (!isReadOnly || !parsedCrewId || !parsedViewUserId) return;
        crewService.getCrewMemberRace(parsedCrewId, parsedViewUserId)
            .then((data) => setResolvedGoalId(data.goalId))
            .catch(() => setResolveError(true));
    }, [isReadOnly, parsedCrewId, parsedViewUserId]);

    const parsedGoalId = resolvedGoalId ?? 0;

    const { data: feedData, loading: feedLoading, loadFeed } = useGoalFeed(parsedGoalId);
    const { heatmap, loading: heatmapLoading, loadHeatmap } = useGoalHeatmap(parsedGoalId);
    const { history: aiHistory, loadHistory: loadAIHistory } = useGoalAIHistory(parsedGoalId);
    const { report, loading: reportLoading, loadRaceResult } = useRaceResult(parsedGoalId);
    const { goal, actions, reload: reloadCourse } = useGoalCourse(parsedGoalId);
    const level = useVehicleLevel();
    // 캘린더 일정은 본인 목표만 조회된다 — 관람 모드에선 부르지 않는다
    const { schedules, retrying, reload: loadSchedules, retry: retrySchedules } =
        useGoalSchedules(isReadOnly ? 0 : parsedGoalId);

    const [postmortemVisible, setPostmortemVisible] = useState(false);
    const [openingReport, setOpeningReport] = useState(false);
    const [redesignAlertVisible, setRedesignAlertVisible] = useState(false);
    const [goalRedesignVisible, setGoalRedesignVisible] = useState(false);
    const [redesignAlertShown, setRedesignAlertShown] = useState(false);
    const [view, setView] = useState<(typeof VIEWS)[number]>('트랙');
    const [pickedAi, setPickedAi] = useState<AIDesignHistoryItem | null>(null);

    const isLoading = feedLoading || heatmapLoading;

    const openRaceReport = useCallback(async () => {
        try {
            setOpeningReport(true);
            const detail = await reportService.generateRace(parsedGoalId);
            setPostmortemVisible(false);
            router.push({ pathname: '/report/[reportId]', params: { reportId: String(detail.summary.reportId) } });
        } catch {
            // 실패하면 모달에 그대로 남는다 — 기존 결과 화면은 계속 볼 수 있다
        } finally {
            setOpeningReport(false);
        }
    }, [parsedGoalId]);

    const today = seoulToday();
    const isRaceOver =
        feedData !== null &&
        (feedData.daysRemaining <= 0 ||
            (feedData.targetDate != null && feedData.targetDate <= today));

    useEffect(() => {
        loadAIHistory();
    }, [loadAIHistory]);

    // 레이스 결과는 본인 목표만 만든다 — 관람 모드에선 부르지 않는다
    useEffect(() => {
        if (isRaceOver && !isReadOnly) {
            loadRaceResult();
            setPostmortemVisible(true);
        }
    }, [isRaceOver, isReadOnly, loadRaceResult]);

    useEffect(() => {
        if (
            !isReadOnly &&
            !redesignAlertShown &&
            !isRaceOver &&
            feedData !== null &&
            (feedData.consecutiveFailures ?? 0) >= 3
        ) {
            setRedesignAlertShown(true);
            setRedesignAlertVisible(true);
        }
    }, [feedData, isRaceOver, isReadOnly, redesignAlertShown]);

    const onRefresh = useCallback(() => {
        loadFeed('ALL');
        loadHeatmap();
        loadAIHistory();
        loadSchedules();
        reloadCourse();
    }, [loadFeed, loadHeatmap, loadAIHistory, loadSchedules, reloadCourse]);

    const start = feedData?.startDate ?? goal?.startDate;
    const end = feedData?.targetDate ?? goal?.targetDate;
    const sections = useMemo(() => courseSections(actions), [actions]);
    const sectionRows = useMemo(() => buildSectionRows(sections, aiHistory, start, end), [sections, aiHistory, start, end]);
    const latestAi = aiHistory.length > 0 ? [...aiHistory].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : null;
    const shownAi = pickedAi ?? latestAi;

    if (isReadOnly && resolvedGoalId === null && !resolveError) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.centerText}>{viewUserName ?? '멤버'}의 레이스를 불러오는 중...</Text>
            </View>
        );
    }

    if (resolveError) {
        return (
            <Screen showBack title="레이스">
                <View style={styles.empty}>
                    <Ionicons name="alert-circle-outline" size={32} color={V4.ink4} />
                    <Text style={styles.centerText}>아직 레이스 코스가 설계되지 않았어요</Text>
                </View>
            </Screen>
        );
    }

    if (isLoading && !feedData) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
            </View>
        );
    }

    const dday = feedData
        ? (feedData.daysRemaining > 0
            ? `D-${feedData.daysRemaining}`
            : feedData.daysRemaining === 0 ? 'D-DAY' : '레이스 종료')
        : undefined;
    const eyebrow = [goal?.category || (goal ? GOAL_TYPE_INFO[goal.goalType]?.label : ''), dday].filter(Boolean).join(' · ');

    const progress = Math.max(0, Math.min(100, feedData?.completionRate ?? 0));
    const pace = Math.round(elapsedRatio(start, end) * 100);
    const nowSection = sectionRows.filter((r) => r.type === 'section').findIndex((r) => r.type === 'section' && r.state === 'now');
    const metrics = goal ? metricRows(goal) : [];
    const outcome = goal?.outcomeProgressRate;
    const recent = (feedData?.feedItems ?? []).slice(0, 3);

    return (
        <>
            <Screen
                showBack
                aura
                eyebrow={eyebrow || undefined}
                title={feedData?.goalTitle ?? '레이스'}
                refreshing={isLoading}
                onRefresh={onRefresh}
                right={!isReadOnly ? (
                    <Press
                        scale={0.94}
                        hitSlop={8}
                        onPress={() => router.push({ pathname: '/goal/[goalId]/GoalFeedScreen', params: { goalId: String(parsedGoalId) } })}
                        style={styles.feedLink}
                        accessibilityRole="link"
                    >
                        <Text style={styles.feedLinkText}>피드</Text>
                        <Ionicons name="chevron-forward" size={14} color={V4.ink} />
                    </Press>
                ) : undefined}
            >
                {isReadOnly && (
                    <View style={styles.readOnly}>
                        <Ionicons name="eye-outline" size={14} color={V4.red} />
                        <Text style={styles.readOnlyText}>{viewUserName ?? '멤버'}의 레이스 · 보기만 해요</Text>
                    </View>
                )}

                {!isReadOnly && isRaceOver && (
                    <Animated.View entering={rise(0)}>
                        <Press
                            scale={0.97}
                            onPress={() => {
                                if (!report) loadRaceResult();
                                setPostmortemVisible(true);
                            }}
                            style={styles.resultChip}
                        >
                            <Ionicons name="trophy-outline" size={14} color={V4.onRed} />
                            <Text style={styles.resultChipText}>레이스 결과 보기</Text>
                        </Press>
                    </Animated.View>
                )}

                {!feedData ? (
                    <ErrorState title="레이스 기록을 불러오지 못했어요" onRetry={onRefresh} retrying={isLoading} />
                ) : (
                    <>
                        <Animated.View entering={rise(1)} style={styles.views}>
                            {VIEWS.map((v) => (
                                <Chip key={v} label={v} active={view === v} onPress={() => setView(v)} />
                            ))}
                        </Animated.View>

                        <Animated.View key={view} entering={FadeIn.duration(200)} style={styles.viewPane}>
                            {view === '트랙' && (
                                <Card padding={14}>
                                    <OvalTrack
                                        progress={progress}
                                        pace={pace}
                                        level={level}
                                        center={
                                            sections.length > 0 ? (
                                                <>
                                                    <Text style={styles.ovalSmall}>구간</Text>
                                                    <Text style={styles.ovalBig}>{Math.max(1, nowSection + 1)} / {sections.length}</Text>
                                                    {!!dday && <Text style={styles.ovalSmall}>{dday}</Text>}
                                                </>
                                            ) : (
                                                <>
                                                    <Text style={styles.ovalSmall}>진행률</Text>
                                                    <Text style={styles.ovalBig}>{Math.round(progress)}%</Text>
                                                    {!!dday && <Text style={styles.ovalSmall}>{dday}</Text>}
                                                </>
                                            )
                                        }
                                    />
                                    <TrackLegend progress={progress} pace={pace} />
                                </Card>
                            )}
                            {view === '트랙' && (
                                <Button
                                    label="3D로 달려 보기"
                                    icon="speedometer-outline"
                                    variant="secondary"
                                    onPress={() => router.push(`/goal/${goalId}/drive` as any)}
                                    style={styles.driveBtn}
                                />
                            )}

                            {view === '구간' && (
                                <>
                                    <Card padding={20}>
                                        {sectionRows.length > 0 ? (
                                            <CourseSectionTrack
                                                rows={sectionRows}
                                                selectedAi={shownAi?.id ?? null}
                                                onSelectAi={setPickedAi}
                                            />
                                        ) : (
                                            <Text style={styles.muted}>이 코스엔 구간 이름이 없어요. 날짜별 보기에서 하루씩 볼 수 있어요.</Text>
                                        )}
                                        {sections.length > 0 && <Text style={styles.note}>구간은 기간을 고르게 나눠 지금 위치를 정해요</Text>}
                                    </Card>
                                    {!!shownAi && (
                                        <Card padding={20}>
                                            <Text style={styles.aiTitle}>
                                                AI 코스 재설계 #{[...aiHistory].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).findIndex((h) => h.id === shownAi.id) + 1}
                                            </Text>
                                            <Text style={styles.aiDate}>{koDate(shownAi.createdAt)} · 진행률 {Math.round(shownAi.completionRateAtTime)}%에서</Text>
                                            <View style={styles.dl}>
                                                {!!shownAi.triggerReason && <DlRow k="사유" v={shownAi.triggerReason} />}
                                                {!!shownAi.failureSummary && <DlRow k="요약" v={shownAi.failureSummary} />}
                                                {!!shownAi.designReason && <DlRow k="이유" v={shownAi.designReason} />}
                                            </View>
                                        </Card>
                                    )}
                                </>
                            )}

                            {view === '날짜별' && (
                                <Card padding={14}>
                                    <VerticalRaceTrack
                                        heatmap={heatmap}
                                        feedItems={feedData.feedItems ?? []}
                                        aiHistory={aiHistory}
                                        completionRate={progress}
                                    />
                                </Card>
                            )}
                        </Animated.View>

                        <Animated.View entering={rise(2)}>
                            <StatTiles
                                items={[
                                    { value: koDate(start) || '-', label: '시작', icon: 'flag', color: '#14B8A6' },
                                    { value: koDate(end) || '-', label: '마감일', icon: 'calendar', color: '#4D8DFF' },
                                    { value: `${feedData.totalFeedCount ?? 0}회`, label: '체크인', icon: 'radio-button-on', color: V4.red },
                                ]}
                            />
                        </Animated.View>

                        {!!goal && (metrics.length > 0 || outcome != null) && (
                            <Animated.View entering={rise(3)}>
                                <Card padding={20}>
                                    <CardTitle icon="locate" title="목표 수치" />
                                    <View style={styles.dl}>
                                        <DlRow k="유형" v={GOAL_TYPE_INFO[goal.goalType]?.label ?? '-'} strong />
                                        {metrics.map((m) => <DlRow key={m.k} k={m.k} v={m.v} strong />)}
                                    </View>
                                    {outcome != null && (
                                        <View style={styles.outcome}>
                                            <Progress percent={outcome} height={8} delay={200} />
                                            <Text style={styles.outcomeText}>목표 수치 {Math.round(outcome)}% 도달</Text>
                                        </View>
                                    )}
                                </Card>
                            </Animated.View>
                        )}

                        {actions.length > 0 && (
                            <Animated.View entering={rise(4)}>
                                <Card padding={20}>
                                    <CardTitle icon="git-commit" title="코스 구간" />
                                    {actions.map((a, i) => (
                                        <Press
                                            key={a.actionId}
                                            scale={0.98}
                                            disabled={isReadOnly}
                                            onPress={() => router.push({ pathname: '/action/ActionDetailScreen', params: { actionId: String(a.actionId) } } as any)}
                                            style={[styles.act, i > 0 && styles.divider]}
                                        >
                                            <View style={styles.actRing} />
                                            <View style={styles.flex}>
                                                <Text style={styles.actTitle}>{a.title}</Text>
                                                <View style={styles.tags}>
                                                    {!!a.verificationMethod && (
                                                        <Tag
                                                            label={VERIFY_LABEL[a.verificationMethod] ?? a.verificationMethod}
                                                            icon={a.kind === 'MEASUREMENT' ? 'bar-chart-outline' : 'checkmark'}
                                                        />
                                                    )}
                                                    {!!milestoneLabel(a.milestoneName) && <Tag label={milestoneLabel(a.milestoneName)} />}
                                                </View>
                                                {!!a.rationale && <Text style={styles.actWhy}>{a.rationale}</Text>}
                                            </View>
                                        </Press>
                                    ))}
                                </Card>
                            </Animated.View>
                        )}

                        <Animated.View entering={rise(5)}>
                            <Card padding={20} style={styles.coachCard}>
                                <CoachLine text={coachText(feedData.progressMessage, progress, feedData.currentStreak ?? 0)} />
                                {!isReadOnly && (
                                    <Button
                                        label="감독관과 상의하기"
                                        variant="secondary"
                                        onPress={() => router.push('/aiChat/AIChattingScreen' as any)}
                                        style={styles.coachBtn}
                                    />
                                )}
                            </Card>
                        </Animated.View>

                        {recent.length > 0 && (
                            <Animated.View entering={rise(6)}>
                                <Card padding={20}>
                                    <View style={styles.cardHead}>
                                        <Text style={styles.cardHeadText}>최근 기록</Text>
                                        {!isReadOnly && (
                                            <Press
                                                scale={0.94}
                                                hitSlop={8}
                                                onPress={() => router.push({ pathname: '/goal/[goalId]/checkinDetailScreen', params: { goalId: String(parsedGoalId) } } as any)}
                                            >
                                                <Text style={styles.more}>전체 보기</Text>
                                            </Press>
                                        )}
                                    </View>
                                    {recent.map((item, i) => {
                                        const done = DONE.includes(item.status) || (item.distanceEarned ?? 0) > 0;
                                        const value = item.valueReported != null ? ` · ${item.valueReported}` : '';
                                        return (
                                            <View key={item.checkInId} style={[styles.recRow, i > 0 && styles.divider]}>
                                                <View style={styles.flex}>
                                                    <Text style={styles.recTitle} numberOfLines={1}>{item.actionTitle}</Text>
                                                    <Text style={styles.recSub}>{koDateTime(item.checkinTime) || koDate(item.checkinDate)}{value}</Text>
                                                </View>
                                                <StatusDot label={done ? '인증됨' : '기록됨'} tone={done ? 'ok' : 'off'} />
                                            </View>
                                        );
                                    })}
                                </Card>
                            </Animated.View>
                        )}
                    </>
                )}

                {!isReadOnly && !isRaceOver && (
                    <GoalScheduleCard schedules={schedules} retrying={retrying} onRetry={retrySchedules} />
                )}

                {!isReadOnly && !isRaceOver && (
                    <Button
                        label="코스 재설계"
                        variant="secondary"
                        icon="sparkles-outline"
                        onPress={() => setGoalRedesignVisible(true)}
                    />
                )}
            </Screen>

            <RacePostmortemModal
                visible={postmortemVisible}
                report={report}
                loading={reportLoading}
                heatmap={heatmap}
                onClose={() => setPostmortemVisible(false)}
                onOpenReport={isReadOnly ? undefined : openRaceReport}
                openingReport={openingReport}
            />

            <RedesignAlertModal
                visible={redesignAlertVisible}
                goalTitle={feedData?.goalTitle ?? ''}
                goalId={parsedGoalId}
                consecutiveFailures={feedData?.consecutiveFailures ?? 3}
                loading={false}
                onAccept={() => {
                    setRedesignAlertVisible(false);
                    setGoalRedesignVisible(true);
                }}
                onDismiss={() => setRedesignAlertVisible(false)}
            />

            <GoalRedesignModal
                visible={goalRedesignVisible}
                goalId={parsedGoalId}
                goalTitle={feedData?.goalTitle ?? ''}
                onClose={() => setGoalRedesignVisible(false)}
                onSuccess={onRefresh}
            />
        </>
    );
}

function DlRow({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
    return (
        <View style={styles.dlRow}>
            <Text style={styles.dt}>{k}</Text>
            <Text style={[styles.dd, strong && styles.ddStrong]}>{v}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    driveBtn: { marginTop: 10 },
    flex: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.page },
    centerText: { ...T.small, color: V4.ink3 },
    empty: { alignItems: 'center', gap: 12, paddingVertical: 48 },

    feedLink: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, minHeight: 40 },
    feedLinkText: { ...T.bodyB, color: V4.ink },

    readOnly: {
        flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
        backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 12, paddingVertical: 7,
    },
    readOnlyText: { ...T.caption, color: V4.red },

    resultChip: {
        flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
        backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 9,
    },
    resultChipText: { ...T.caption, fontSize: 12, color: V4.onRed },

    views: { flexDirection: 'row', gap: 6, marginTop: -6 },
    viewPane: { gap: 14 },

    ovalSmall: { ...T.caption, color: V4.ink2 },
    ovalBig: { ...T.num, fontSize: 24, lineHeight: 30, color: V4.ink, fontVariant: ['tabular-nums'] },

    muted: { ...T.body, color: V4.ink3 },
    note: { ...T.caption, color: V4.ink3, marginTop: 2 },
    aiTitle: { ...T.h, color: V4.ink },
    aiDate: { ...T.small, color: V4.ink3, marginTop: 2 },

    dl: { gap: 10, marginTop: 4 },
    dlRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
    dt: { width: 72, ...T.small, fontSize: 13, color: V4.ink2 },
    dd: { flex: 1, ...T.small, fontSize: 13, lineHeight: 19, color: V4.ink },
    ddStrong: { fontFamily: 'WantedSans-SemiBold', textAlign: 'right' },
    outcome: { marginTop: 14, gap: 6 },
    outcomeText: { ...T.caption, color: V4.ink3 },

    act: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    actRing: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: V4.ink, marginTop: 1 },
    actTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
    actWhy: { ...T.small, color: V4.ink2, marginTop: 6 },

    coachCard: { gap: 14 },
    coachBtn: { marginTop: 2 },

    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    cardHeadText: { ...T.h, color: V4.ink },
    more: { ...T.small, color: V4.ink3 },
    recRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    recTitle: { ...T.bodyB, color: V4.ink },
    recSub: { ...T.small, color: V4.ink3, marginTop: 2 },
});
