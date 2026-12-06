import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGoalFeed } from '@hooks/goal/useGoalFeed';
import { useGoalHeatmap } from '@hooks/goal/useGoalHeatmap';
import GoalHeatmap from '@components/ui/goal/GoalHeatmap';
import { GoalRaceProgressCard } from '@components/ui/goal/GoalRaceProgressCard';
import { useGoalAIHistory } from '@hooks/goal/useGoalAIHistory';
import GoalRedesignModal from '@components/ui/goal/GoalRedesignModal';
import { resolveImageUrl } from '@utils/image';
import { useGoalDayTasks } from '@hooks/goal/useGoalDayTasks';
import CheckInModal from '@components/ui/checkin/CheckInModal';
import CheckInResultModal from '@components/ui/checkin/CheckInResultModal';
import checkInService from "@services/checkinService";
import goalService from '@/services/goalService';
import type { RaceResultReport } from '@/types/goal';
import * as ImagePicker from 'expo-image-picker';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import Segment from '@components/v4/Segment';
import MorphText from '@components/v4/MorphText';
import StreamText from '@components/v4/StreamText';
import Sheet from '@components/v4/Sheet';
import Aura from '@components/v4/Aura';
import ErrorState from '@components/v4/state/ErrorState';
import { R4, T, V4 } from '@/constants/v4';
import Chip from '@components/v4/Chip';
import ChoiceCard from '@components/ui/goal/ChoiceCard';
import GoalFinishModal from '@components/ui/goal/GoalFinishModal';
import { CoachLine, StatusDot, koDateTime } from '@components/ui/goal/parts';
import reportService from '@services/reportService';

const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18).stiffness(170);

function formatDateTime(dateString?: string) {
    if (!dateString) return '';
    const d = new Date(dateString);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
}

function getTaskActionButtonLabel(status?: string | null) {
    switch (status) {
        case 'COMPLETED':
            return '인증 보기';
        case 'MISSED':
            return '재설계 보기';
        case 'PENDING':
        default:
            return '체크인 하기';
    }
}
const MISSED_REASON_OPTIONS = [
    '시간이 부족했어요',
    '까먹었어요',
    '너무 피곤했어요',
    '난이도가 너무 높았어요',
    '상황이 맞지 않았어요',
    '저와 맞지 않는 행동인 것 같아요',
    '기타',
];

function formatDate(dateString?: string) {
    if (!dateString) return '';
    const d = new Date(dateString);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd}`;
}

function getTaskKindLabel(kind?: string | null) {
    return kind === 'MEASUREMENT' ? '측정형' : '수행형';
}

function getVerificationMethodLabel(method?: string | null) {
    switch (method) {
        case 'CHECK_ONLY': return '완료 체크';
        case 'TEXT_ONLY': return '텍스트 기록';
        case 'PHOTO_ONLY': return '사진 인증';
        case 'PHOTO_TEXT': return '사진 + 텍스트';
        case 'NUMERIC_ONLY': return '수치 입력';
        case 'NUMERIC_PHOTO': return '수치 + 사진';
        default: return method || '기본 인증';
    }
}

type GoalStatus = 'PENDING' | 'ACTIVE' | 'ENDED' | 'ACHIEVED';

function getGoalStatus(startDate?: string, targetDate?: string, status?: string, checkInRate?: number): GoalStatus {
    if (status === 'COMPLETED' || (checkInRate ?? 0) >= 100) return 'ACHIEVED';
    if (!startDate || !targetDate) return 'ACTIVE';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(startDate); start.setHours(0, 0, 0, 0);
    const end = new Date(targetDate); end.setHours(0, 0, 0, 0);
    if (today < start) return 'PENDING';
    if (today > end) return 'ENDED';
    return 'ACTIVE';
}


export default function GoalFeedScreen() {

    const { goalId, refreshed } = useLocalSearchParams<{ goalId: string; refreshed?: string }>();

    const parsedGoalId = Number(goalId);
    const [isCheckInModalVisible, setIsCheckInModalVisible] = useState(false);
    const [checkInResult, setCheckInResult] = useState<{ aiFeedback?: string; currentStreak?: number; distanceEarned?: number; expGained?: number; isVehicleUpgraded?: boolean; newVehicleLevel?: number; newVehicleName?: string; remainingTodayTasks?: number; paceDown?: boolean; goalCompletionRate?: number; actionTitle?: string; totalExp?: number; checkInId?: number; } | null>(null);
    const [selectedTask, setSelectedTask] = useState<any | null>(null);
    const [note, setNote] = useState('');
    const [valueReported, setValueReported] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [checkInSubmitting, setCheckInSubmitting] = useState(false);
    const [selectedFeedItem, setSelectedFeedItem] = useState<any | null>(null);
    const [isFeedDetailVisible, setIsFeedDetailVisible] = useState(false);

    const [selectedHeatmapDate, setSelectedHeatmapDate] = useState<string | null>(null);

    const { data, loading, error, filter, setFilter, loadFeed } = useGoalFeed(parsedGoalId);
    const { heatmap, loading: heatmapLoading, loadHeatmap } = useGoalHeatmap(parsedGoalId);
    const { history: aiHistory, loadHistory: loadAIHistory } = useGoalAIHistory(parsedGoalId);

    const [activeDetailTab, setActiveDetailTab] = useState<DetailTab>('list');
    const [finishVisible, setFinishVisible] = useState(false);
    const [openingReport, setOpeningReport] = useState(false);

    const goalStatus = getGoalStatus(data?.startDate, data?.targetDate, data?.status, data?.checkInRate);
    const ended = goalStatus === 'ENDED' || goalStatus === 'ACHIEVED';

    // 끝난 레이스는 결과 칸을 먼저 연다
    const openedResult = React.useRef(false);
    useEffect(() => {
        if (ended && !openedResult.current) {
            openedResult.current = true;
            setActiveDetailTab('result');
        }
    }, [ended]);

    // 완주 리포트는 누를 때만 만든다
    const openRaceReport = async () => {
        try {
            setOpeningReport(true);
            const detail = await reportService.generateRace(parsedGoalId);
            setFinishVisible(false);
            router.push({ pathname: '/report/[reportId]', params: { reportId: String(detail.summary.reportId) } });
        } catch {
            Alert.alert('리포트', '리포트를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
        } finally {
            setOpeningReport(false);
        }
    };
    const todayStr = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const isSelectedToday = selectedHeatmapDate === todayStr;


    const [isTodayCheckInModalVisible, setIsTodayCheckInModalVisible] = useState(false);

    const openTodayCheckIn = () => {
        setSelectedHeatmapDate(todayStr);
        setIsTodayCheckInModalVisible(true);
    };

    const [goalRedesignVisible, setGoalRedesignVisible] = useState(false);

    const handleGoToAiRedesign = () => {
        setGoalRedesignVisible(true);
    };

    const handleCompleteGoal = () => {
        Alert.alert(
            '목표 미리 완주',
            '이 목표를 완주 처리할까요? 완주하면 목표 달성으로 기록되고 레이스가 종료돼요.',
            [
                { text: '취소', style: 'cancel' },
                {
                    text: '완주하기',
                    onPress: async () => {
                        try {
                            await goalService.completeGoal(parsedGoalId);
                            await Promise.all([loadFeed(filter), loadHeatmap()]);
                            setFinishVisible(true);
                        } catch {
                            Alert.alert('오류', '완주 처리에 실패했어요.');
                        }
                    },
                },
            ],
        );
    };

    const [isMissedReasonModalVisible, setIsMissedReasonModalVisible] = useState(false);
    const [selectedMissedTask, setSelectedMissedTask] = useState<any | null>(null);
    const [selectedMissedReason, setSelectedMissedReason] = useState<string | null>(null);

    const [raceResult, setRaceResult] = useState<RaceResultReport | null>(null);
    const [raceResultLoading, setRaceResultLoading] = useState(false);

    const {
        data: selectedDayTasks,
        loading: selectedDayTasksLoading,
        loadDayTasks,
    } = useGoalDayTasks(parsedGoalId, selectedHeatmapDate);

    useEffect(() => {
        if (refreshed === 'true') {
            loadFeed(filter);
            loadHeatmap();
            loadDayTasks();
        }
    }, [refreshed, filter, loadFeed, loadHeatmap, loadDayTasks]);

    useEffect(() => {
        loadAIHistory();
    }, [loadAIHistory]);

    useEffect(() => {
        if (ended) {
            setRaceResultLoading(true);
            goalService.getRaceResult(parsedGoalId)
                .then((saved) => saved ?? goalService.createRaceResult(parsedGoalId))
                .then(setRaceResult)
                .catch(() => {})
                .finally(() => setRaceResultLoading(false));
        }
    }, [ended, parsedGoalId]);

    useEffect(() => {
        if (!heatmap || selectedHeatmapDate) return;

        const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const hasActivity = (d: any) => d.level && d.level !== 'NONE' && d.level !== 'FUTURE';

        const todayDay = heatmap.days.find((day) => day.date === today);
        if (todayDay && hasActivity(todayDay)) {
            setSelectedHeatmapDate(today);
            return;
        }

        const recentActive = heatmap.days
            .filter((d) => d.date <= today && hasActivity(d))
            .sort((a, b) => b.date.localeCompare(a.date))[0];
        if (recentActive) {
            setSelectedHeatmapDate(recentActive.date);
            return;
        }

        if (todayDay) {
            setSelectedHeatmapDate(today);
            return;
        }
        if (heatmap.days.length > 0) {
            setSelectedHeatmapDate(heatmap.days[0].date);
        }
    }, [heatmap, selectedHeatmapDate]);

    const handleTaskActionPress = (task: any) => {
        if (task.status === 'COMPLETED') {
            const matchedFeedItem = filteredFeedItemsBySelectedDate.find(
                (item) =>
                    item.actionTitle === task.title ||
                    String(item.actionId ?? '') === String(task.actionId ?? '')
            );

            if (matchedFeedItem) {
                setSelectedFeedItem(matchedFeedItem);
                setIsFeedDetailVisible(true);
            }
            return;
        }

        if (task.status === 'MISSED') {
            setSelectedMissedTask(task);
            setSelectedMissedReason(null);
            setIsMissedReasonModalVisible(true);
            return;
        }

        setSelectedTask(task);
        setNote('');
        setValueReported('');
        setPhoto(null);
        setIsCheckInModalVisible(true);
    };

    const handleConfirmMissedReason = () => {
        if (!selectedMissedTask || !selectedMissedReason) return;

        setIsMissedReasonModalVisible(false);

        setGoalRedesignVisible(true);

        setSelectedMissedTask(null);
        setSelectedMissedReason(null);
    };


    const handleCloseCheckInModal = () => {
        if (checkInSubmitting) return;
        setIsCheckInModalVisible(false);
        setSelectedTask(null);
        setNote('');
        setValueReported('');
        setPhoto(null);
    };
    const handleCloseMissedReasonModal = () => {
        setIsMissedReasonModalVisible(false);
        setSelectedMissedTask(null);
        setSelectedMissedReason(null);
    };

    const handleCloseFeedDetail = () => {
        setIsFeedDetailVisible(false);
        setSelectedFeedItem(null);
    };

    const handleSubmitCheckIn = async () => {
        if (!selectedTask) return;

        try {
            setCheckInSubmitting(true);

            const hasNumericInput = valueReported.trim() !== '';
            const numericValue = hasNumericInput ? Number(valueReported) : null;

            if (hasNumericInput && Number.isNaN(numericValue)) {
                console.error('숫자 입력값이 올바르지 않음');
                return;
            }

            const res = await checkInService.checkInWithPhoto(
                selectedTask.taskId,
                note,
                photo,
                numericValue
            );

            handleCloseCheckInModal();

            await Promise.all([
                loadFeed(filter),
                loadHeatmap(),
                loadDayTasks(),
            ]);

            setCheckInResult({
                aiFeedback: res.aiFeedback,
                currentStreak: res.currentStreak,
                distanceEarned: res.distanceEarned,
                expGained: res.expGained,
                isVehicleUpgraded: res.isVehicleUpgraded,
                newVehicleLevel: res.newVehicleLevel,
                newVehicleName: res.newVehicleName,
                remainingTodayTasks: res.remainingTodayTasks,
                paceDown: res.paceDown,
                goalCompletionRate: res.goalCompletionRate,
                actionTitle: res.actionTitle,
                totalExp: res.totalExp,
                checkInId: res.checkInId,
            });
        } catch (error) {
            console.error('체크인 제출 실패', error);
        } finally {
            setCheckInSubmitting(false);
        }
    };

    const handlePickImageFromLibrary = async () => {
        try {
            const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (!permission.granted) {
                Alert.alert('권한 필요', '사진 라이브러리 접근 권한이 필요해요.');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                quality: 1,
            });

            if (!result.canceled && result.assets.length > 0) {
                setPhoto(result.assets[0].uri);
            }
        } catch (error) {
            console.error('갤러리 이미지 선택 실패', error);
            Alert.alert('오류', '사진을 불러오지 못했어요.');
        }
    };

    const handleTakePhoto = async () => {
        try {
            const permission = await ImagePicker.requestCameraPermissionsAsync();

            if (!permission.granted) {
                Alert.alert('권한 필요', '카메라 권한이 필요해요.');
                return;
            }

            const result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                quality: 1,
            });

            if (!result.canceled && result.assets.length > 0) {
                setPhoto(result.assets[0].uri);
            }
        } catch (error) {
            console.error('카메라 촬영 실패', error);
            Alert.alert('오류', '사진 촬영에 실패했어요.');
        }
    };

    const handlePhotoPress = () => {
        Alert.alert(
            '사진 추가',
            '어떤 방식으로 사진을 추가할까요?',
            [
                { text: '카메라 촬영', onPress: handleTakePhoto },
                { text: '갤러리 선택', onPress: handlePickImageFromLibrary },
                { text: '취소', style: 'cancel' },
            ]
        );
    };

    const selectedHeatmapDay = useMemo(() => {
        if (!heatmap || !selectedHeatmapDate) return null;
        return heatmap.days.find((day) => day.date === selectedHeatmapDate) ?? null;
    }, [heatmap, selectedHeatmapDate]);

    const filteredFeedItemsBySelectedDate = useMemo(() => {
        if (!data?.feedItems) return [];
        if (!selectedHeatmapDate) return data.feedItems;

        return data.feedItems.filter((item) => {
            if (!item.checkinTime) return false;
            return item.checkinTime.slice(0, 10) === selectedHeatmapDate;
        });
    }, [data?.feedItems, selectedHeatmapDate]);

    if (loading || heatmapLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.centerText}>목표 피드를 불러오는 중...</Text>
            </View>
        );
    }

    if (!data) {
        return (
            <Screen showBack title="목표 피드">
                <ErrorState
                    title={error ? '목표 피드를 불러오지 못했어요' : '목표를 찾지 못했어요'}
                    onRetry={() => loadFeed(filter)}
                />
            </Screen>
        );
    }

    const heroRate = data.completionRate ?? 0;
    const heroMessage = data.progressMessage
        || (heroRate >= 80 ? '결승선이 가까워요. 이대로 완주해요.'
            : heroRate >= 50 ? `${Math.round(heroRate)}%까지 왔어요. 좋은 흐름이에요.`
            : heroRate >= 20 ? '조금씩 나아가고 있어요. 오늘도 한 칸 가요.'
            : '천천히 가도 괜찮아요. 오늘 체크인부터 가볍게 시작해요.');

    const todayPending = selectedDayTasks?.tasks.filter(t => t.status === 'PENDING').length ?? 0;
    const runDays = (heatmap?.days ?? []).filter((d) => d.completedTaskCount > 0).length;
    const tabs = DETAIL_TABS.filter((t) => t.key !== 'result' || ended);
    const statusChip = goalStatus === 'ACTIVE'
        ? (data.daysRemaining > 0 ? `D-${data.daysRemaining}` : '마지막 날')
        : goalStatus === 'PENDING' ? '시작 전' : goalStatus === 'ACHIEVED' ? '목표 달성' : '레이스 종료';

    return (
        <>
            <Screen
                showBack
                aura
                glow={goalStatus === 'ACHIEVED'}
                eyebrow={`${formatDate(data.startDate)} ~ ${formatDate(data.targetDate)}`}
                title={data.goalTitle}
                refreshing={loading || heatmapLoading || selectedDayTasksLoading}
                onRefresh={() => {
                    loadFeed(filter);
                    loadHeatmap();
                    loadDayTasks();
                }}
            >
                {/* 히어로 — 상태 · 감독관 한마디 · 도달률 · 숫자 셋 · 오늘 체크인 */}
                <Animated.View entering={rise(0)}>
                    <Card padding={20} style={styles.heroCard}>
                        {goalStatus === 'ACHIEVED' && <Aura height={180} strength={0.8} fade={null} glow />}
                        <View style={styles.chipRow}>
                            <View style={goalStatus === 'PENDING' || goalStatus === 'ENDED' ? styles.chipSoft : styles.chipRed}>
                                <Text style={goalStatus === 'PENDING' || goalStatus === 'ENDED' ? styles.chipSoftText : styles.chipRedText}>{statusChip}</Text>
                            </View>
                        </View>

                        <CoachLine text={heroMessage} size={48} style={styles.coach} />

                        <View style={styles.rateRow}>
                            <Text style={styles.rateLabel}>목표 도달률</Text>
                            <MorphText value={`${Math.min(Math.max(Math.round(heroRate), 0), 100)}%`} style={styles.rateValue} stagger={30} />
                        </View>
                        <Progress percent={heroRate} height={8} delay={200} />

                        <View style={styles.statRow}>
                            <View style={styles.stat}>
                                <MorphText value={`${data.currentStreak}일`} style={styles.statValue} />
                                <Text style={styles.statLabel}>연속</Text>
                            </View>
                            <View style={styles.stat}>
                                <MorphText value={`${Math.round(data.checkInRate ?? 0)}%`} style={styles.statValue} />
                                <Text style={styles.statLabel}>체크인률</Text>
                            </View>
                            <View style={styles.stat}>
                                <MorphText value={`${data.totalFeedCount}개`} style={styles.statValue} />
                                <Text style={styles.statLabel}>기록</Text>
                            </View>
                        </View>

                        {!ended && (
                            <View style={styles.heroActions}>
                                <Button label="오늘 체크인 하기" onPress={openTodayCheckIn} style={styles.flex} />
                                <Press onPress={handleGoToAiRedesign} scale={0.88} haptic="medium" style={styles.aiBtn} accessibilityLabel="AI 코스 재설계">
                                    <Ionicons name="sparkles-outline" size={20} color={V4.red} />
                                </Press>
                            </View>
                        )}

                        {data.crewId ? (
                            <Press
                                scale={0.98}
                                style={styles.linkRow}
                                onPress={() => router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(data.crewId) } })}
                            >
                                <Ionicons name="people-outline" size={16} color={V4.ink2} />
                                <Text style={styles.linkText} numberOfLines={1}>
                                    {data.crewName ? `'${data.crewName}' 크루 보러 가기` : '크루 보러 가기'}
                                </Text>
                                <Ionicons name="chevron-forward" size={15} color={V4.ink4} />
                            </Press>
                        ) : null}
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(1)}>
                    <Segment
                        tabs={tabs.map((t) => t.label)}
                        active={Math.max(0, tabs.findIndex((t) => t.key === activeDetailTab))}
                        onChange={(i) => setActiveDetailTab(tabs[i].key)}
                        style={styles.segment}
                    />
                </Animated.View>

                <Animated.View key={activeDetailTab} entering={FadeIn.duration(220)} style={styles.pane}>
                {activeDetailTab === 'result' && ended && (
                    <Animated.View entering={rise(1)}>
                        <Card tone={goalStatus === 'ACHIEVED' ? 'red' : 'white'} padding={20} style={styles.resultCard}>
                            {goalStatus === 'ACHIEVED' && <Aura height={200} strength={0.8} fade={null} glow />}
                            {goalStatus === 'ACHIEVED' ? (
                                <>
                                    <View style={styles.resultHead}>
                                        <Animated.View entering={ZoomIn.springify().damping(12).stiffness(220)} style={styles.trophy}>
                                            <Ionicons name="trophy" size={22} color={V4.onRed} />
                                        </Animated.View>
                                        <View style={styles.flex}>
                                            <Text style={styles.resultTitle}>목표를 달성했어요</Text>
                                            <Text style={styles.rowSub}>레이스를 완주했어요 · 최종 {data.completionRate}%</Text>
                                        </View>
                                    </View>
                                    {raceResult?.encouragementMessage && (
                                        <Text style={styles.bodyText}>{raceResult.encouragementMessage}</Text>
                                    )}
                                    <Button
                                        label="결승선 다시 보기"
                                        variant="secondary"
                                        onPress={() => setFinishVisible(true)}
                                        style={styles.resultBtn}
                                    />
                                    <Button
                                        label="다음 목표 시작하기"
                                        onPress={() => router.push('/goal/create/CreateGoalScreen')}
                                        style={styles.resultBtnNext}
                                    />
                                </>
                            ) : (
                                <>
                                    <View style={styles.resultHead}>
                                        <View style={styles.resultIcon}>
                                            <Ionicons name="analytics-outline" size={20} color={V4.ink2} />
                                        </View>
                                        <View style={styles.flex}>
                                            <Text style={styles.resultTitle}>레이스 종료</Text>
                                            <Text style={styles.rowSub}>최종 달성률 {data.completionRate}% · AI 분석 결과</Text>
                                        </View>
                                    </View>

                                    {raceResultLoading ? (
                                        <ActivityIndicator color={V4.red} style={styles.resultLoading} />
                                    ) : raceResult ? (
                                        <>
                                            {raceResult.topFailureReasons.length > 0 && (
                                                <View style={styles.reasonWrap}>
                                                    <Text style={styles.miniLabel}>주요 실패 원인</Text>
                                                    <View style={styles.reasonRow}>
                                                        {raceResult.topFailureReasons.map((reason, i) => (
                                                            <View key={i} style={styles.chipSoft}>
                                                                <Text style={styles.chipSoftText}>{reason}</Text>
                                                            </View>
                                                        ))}
                                                    </View>
                                                </View>
                                            )}
                                            {!!raceResult.nextActionRecommendation && (
                                                <View style={styles.tip}>
                                                    <Ionicons name="bulb-outline" size={15} color={V4.red} />
                                                    <Text style={styles.tipText}>{raceResult.nextActionRecommendation}</Text>
                                                </View>
                                            )}
                                            {!!raceResult.encouragementMessage && (
                                                <Text style={styles.bodyText}>{raceResult.encouragementMessage}</Text>
                                            )}
                                        </>
                                    ) : null}

                                    <View style={styles.resultBtns}>
                                        <Press scale={0.96} style={[styles.halfBtn, styles.halfBtnRed]} onPress={() => setGoalRedesignVisible(true)}>
                                            <Ionicons name="sparkles-outline" size={14} color={V4.red} />
                                            <Text style={styles.halfBtnRedText}>AI로 개선하기</Text>
                                        </Press>
                                        <Press
                                            scale={0.96}
                                            style={styles.halfBtn}
                                            onPress={() => {
                                                const failureCtx = raceResult
                                                    ? `이전에 "${data.goalTitle}" 목표를 ${data.completionRate}% 달성했습니다. 주요 실패 원인: ${raceResult.topFailureReasons.join(', ')}. 다음 추천: ${raceResult.nextActionRecommendation}`
                                                    : `이전에 "${data.goalTitle}" 목표를 ${data.completionRate}% 달성했습니다.`;
                                                router.push({
                                                    pathname: '/goal/create/CreateGoalScreen',
                                                    params: { initialUserContext: failureCtx },
                                                });
                                            }}
                                        >
                                            <Ionicons name="flag-outline" size={14} color={V4.ink2} />
                                            <Text style={styles.halfBtnText}>새 목표 시작</Text>
                                        </Press>
                                    </View>
                                </>
                            )}
                        </Card>
                    </Animated.View>
                )}

                    {activeDetailTab === 'list' && (
                        <>
                            <GoalHeatmap
                                heatmap={heatmap}
                                selectedDate={selectedHeatmapDate}
                                onSelectDate={(day) => setSelectedHeatmapDate(day.date)}
                            />

                            {selectedHeatmapDay && (
                                <Card>
                                    <View style={styles.dayHead}>
                                        <View>
                                            <Text style={styles.cardTitle}>선택한 날짜</Text>
                                            <Text style={styles.rowSub}>{formatDate(selectedHeatmapDay.date)}</Text>
                                        </View>
                                        <View style={selectedHeatmapDay.future ? styles.chipSoft : styles.chipRed}>
                                            <Text style={selectedHeatmapDay.future ? styles.chipSoftText : styles.chipRedText}>
                                                {selectedHeatmapDay.future ? '미래' : '기록'}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.statRow}>
                                        <View style={styles.stat}>
                                            <MorphText value={`${selectedHeatmapDay.completedTaskCount}`} style={[styles.statValue, { color: V4.red }]} />
                                            <Text style={styles.statLabel}>완료</Text>
                                        </View>
                                        <View style={styles.stat}>
                                            <MorphText value={`${selectedHeatmapDay.totalTaskCount}`} style={styles.statValue} />
                                            <Text style={styles.statLabel}>전체</Text>
                                        </View>
                                        <View style={styles.stat}>
                                            <MorphText value={`${selectedHeatmapDay.completionRate}%`} style={styles.statValue} />
                                            <Text style={styles.statLabel}>달성률</Text>
                                        </View>
                                    </View>

                                    <Text style={styles.bodyText}>
                                        {selectedHeatmapDay.future
                                            ? '아직 오지 않은 미래 날짜예요.'
                                            : selectedHeatmapDay.totalTaskCount === 0
                                                ? '이 날짜에는 생성된 체크인 task가 없어요.'
                                                : selectedHeatmapDay.completionRate === 100
                                                    ? '이 날짜는 모든 체크인을 완주했어요.'
                                                    : '이 날짜의 체크인 수행 흐름을 확인해보세요.'}
                                    </Text>
                                </Card>
                            )}

                            {isSelectedToday ? (
                                <View style={styles.todayHead}>
                                    <View style={styles.liveDot} />
                                    <Text style={[styles.sectionTitle, styles.flex]}>오늘 체크인</Text>
                                    {todayPending > 0 ? (
                                        <View style={styles.chipFill}>
                                            <Text style={styles.chipFillText}>{todayPending}개 남음</Text>
                                        </View>
                                    ) : (
                                        <View style={styles.chipSoft}>
                                            <Ionicons name="checkmark" size={11} color={V4.ok} />
                                            <Text style={[styles.chipSoftText, { color: V4.ok }]}> 모두 완료</Text>
                                        </View>
                                    )}
                                </View>
                            ) : (
                                <View style={styles.sectionHead}>
                                    <Text style={styles.sectionTitle}>
                                        {selectedHeatmapDate
                                            ? `${selectedHeatmapDate.slice(5).replace('-', '.')} 체크인`
                                            : '체크인 목록'}
                                    </Text>
                                    <Text style={styles.rowSub}>그날 해야 했던 체크인 항목들이에요</Text>
                                </View>
                            )}

                            {selectedDayTasksLoading ? (
                                <Card style={styles.emptyCard}>
                                    <ActivityIndicator color={V4.red} />
                                    <Text style={styles.emptySub}>날짜별 task를 불러오는 중...</Text>
                                </Card>
                            ) : selectedDayTasks && selectedDayTasks.tasks.length > 0 ? (
                                selectedDayTasks.tasks.map((task, i) => (
                                    <Animated.View key={task.taskId} entering={rise(Math.min(i, 6))}>
                                        <TaskCard task={task} onPress={() => handleTaskActionPress(task)} detailed />
                                    </Animated.View>
                                ))
                            ) : (
                                <Card style={styles.emptyCard}>
                                    <Ionicons name="list-outline" size={28} color={V4.ink4} />
                                    <Text style={styles.emptyText}>이 날짜의 task가 없어요</Text>
                                    <Text style={styles.emptySub}>선택한 날짜에 생성된 체크인 항목이 없습니다</Text>
                                </Card>
                            )}
                        </>
                    )}

                    {activeDetailTab === 'feed' && (
                        <>
                            <Text style={styles.sectionTitle}>인증 피드</Text>
                            <View style={styles.filterRow}>
                                {(['ALL', 'EXECUTION', 'MEASUREMENT'] as const).map((key) => {
                                    const isActive = filter === key;
                                    return (
                                        <Chip key={key} label={key === 'ALL' ? '전체' : key === 'EXECUTION' ? '수행형' : '측정형'} active={isActive} onPress={() => setFilter(key)} />
                                    );
                                })}
                            </View>

                            {(data?.feedItems ?? []).length === 0 ? (
                                <Card style={styles.emptyCard}>
                                    <Ionicons name="images-outline" size={28} color={V4.ink4} />
                                    <Text style={styles.emptyText}>아직 이 목표의 인증 게시글이 없어요</Text>
                                    <Text style={styles.emptySub}>체크인을 하면 이 목표의 여정이 피드처럼 쌓여요</Text>
                                </Card>
                            ) : (
                                (data?.feedItems ?? []).map((item, i) => {
                                    const isMeasurement = item.actionKind === 'MEASUREMENT';
                                    const resolvedImageUrl = resolveImageUrl(item.proofImageUrl);
                                    const verified = VERIFIED.includes(item.status) || (item.distanceEarned ?? 0) > 0;
                                    const mine = [
                                        item.valueReported != null ? `측정값 ${item.valueReported}` : '',
                                        item.note?.trim() ?? '',
                                    ].filter(Boolean).join(' · ');

                                    return (
                                        <Animated.View key={item.checkInId} entering={rise(Math.min(i, 6))}>
                                            <Card padding={18} style={styles.post}>
                                                <View style={styles.postHead}>
                                                    <View style={styles.flex}>
                                                        <Text style={styles.postTitle} numberOfLines={1}>{item.actionTitle}</Text>
                                                        <Text style={styles.rowSub}>
                                                            {koDateTime(item.checkinTime) || formatDateTime(item.checkinTime)} · {isMeasurement ? '측정형' : '수행형'}
                                                        </Text>
                                                    </View>
                                                    <StatusDot label={verified ? '인증됨' : '기록됨'} tone={verified ? 'ok' : 'off'} />
                                                </View>

                                                {!!resolvedImageUrl && (
                                                    <Image source={{ uri: resolvedImageUrl }} style={styles.postImage} resizeMode="cover" />
                                                )}

                                                {!!mine && (
                                                    <View style={styles.evidence}>
                                                        <Text style={styles.evidenceText}>{mine}</Text>
                                                        <Text style={styles.evidenceSource}>내 기록</Text>
                                                    </View>
                                                )}

                                                {!!item.aiFeedback && (
                                                    <View style={styles.aiBox}>
                                                        <Text style={styles.coachName}>감독관 피드백</Text>
                                                        <Text style={styles.aiText} numberOfLines={3}>{item.aiFeedback}</Text>
                                                    </View>
                                                )}

                                                <View style={styles.postFoot}>
                                                    <Press scale={0.94} hitSlop={6} onPress={() => { setSelectedFeedItem(item); setIsFeedDetailVisible(true); }}>
                                                        <Text style={styles.footLink}>인증 보기</Text>
                                                    </Press>
                                                    {!ended && (
                                                        <Press scale={0.94} hitSlop={6} onPress={handleGoToAiRedesign}>
                                                            <Text style={styles.footLink}>재설계 보기</Text>
                                                        </Press>
                                                    )}
                                                    {!ended && (
                                                        <Press scale={0.94} hitSlop={6} onPress={openTodayCheckIn}>
                                                            <Text style={[styles.footLink, styles.footLinkRed]}>체크인 하기</Text>
                                                        </Press>
                                                    )}
                                                </View>
                                            </Card>
                                        </Animated.View>
                                    );
                                })
                            )}
                        </>
                    )}

                    {activeDetailTab === 'race' && (
                        <GoalRaceProgressCard data={data} heatmap={heatmap} aiHistory={aiHistory} />
                    )}
                </Animated.View>

                {goalStatus === 'ACTIVE' && (
                    <Press scale={0.96} style={styles.completeLink} onPress={handleCompleteGoal} accessibilityRole="button">
                        <Text style={styles.completeText}>목표 미리 완주</Text>
                    </Press>
                )}
            </Screen>

            {/* 인증 상세 */}
            <Sheet visible={isFeedDetailVisible} onClose={handleCloseFeedDetail} height={0.84}>
                {(close) => selectedFeedItem && (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
                        <View style={styles.postHeadBare}>
                            <View style={styles.kindDot}>
                                <Ionicons
                                    name={selectedFeedItem.actionKind === 'MEASUREMENT' ? 'bar-chart-outline' : 'flash-outline'}
                                    size={16}
                                    color={V4.red}
                                />
                            </View>
                            <View style={styles.flex}>
                                <Text style={styles.rowTitle}>{selectedFeedItem.actionTitle}</Text>
                                <Text style={styles.rowSub}>{formatDateTime(selectedFeedItem.checkinTime)}</Text>
                            </View>
                            <Press onPress={close} scale={0.88} style={styles.closeBtn} hitSlop={8}>
                                <Ionicons name="close" size={20} color={V4.ink3} />
                            </Press>
                        </View>

                        {selectedFeedItem.valueReported !== undefined && selectedFeedItem.valueReported !== null && (
                            <View style={styles.metric}>
                                <Ionicons name="stats-chart-outline" size={15} color={V4.red} />
                                <Text style={styles.metricText}>측정값 {selectedFeedItem.valueReported}</Text>
                            </View>
                        )}

                        {!!selectedFeedItem.proofImageUrl && (
                            <Image
                                source={{ uri: resolveImageUrl(selectedFeedItem.proofImageUrl) }}
                                style={styles.detailImage}
                                resizeMode="cover"
                                onError={(e) => {
                                    console.log('상세 모달 이미지 로드 실패:', {
                                        original: selectedFeedItem.proofImageUrl,
                                        resolved: resolveImageUrl(selectedFeedItem.proofImageUrl),
                                        error: e.nativeEvent,
                                    });
                                }}
                            />
                        )}

                        {!!selectedFeedItem.note && (
                            <View style={styles.softBox}>
                                <Text style={styles.miniLabel}>기록</Text>
                                <Text style={styles.bodyText}>{selectedFeedItem.note}</Text>
                            </View>
                        )}

                        {!!selectedFeedItem.aiFeedback && (
                            <View style={styles.aiBox}>
                                <View style={styles.coachHead}>
                                    <Ionicons name="sparkles" size={13} color={V4.red} />
                                    <Text style={styles.coachName}>AI 코멘트</Text>
                                </View>
                                <StreamText text={selectedFeedItem.aiFeedback} style={styles.aiText} maxDuration={1000} />
                            </View>
                        )}

                        <View style={styles.postFootBare}>
                            <View style={styles.inline}>
                                <Ionicons name="map-outline" size={14} color={V4.red} />
                                <Text style={styles.distText}>+{selectedFeedItem.distanceEarned}km</Text>
                            </View>
                            <Text style={styles.statusText}>{selectedFeedItem.status}</Text>
                        </View>
                    </ScrollView>
                )}
            </Sheet>

            <CheckInModal
                visible={isCheckInModalVisible}
                action={selectedTask}
                note={note}
                setNote={setNote}
                valueReported={valueReported}
                setValueReported={setValueReported}
                photo={photo}
                loading={checkInSubmitting}
                onPhotoPress={handlePhotoPress}
                onSubmit={handleSubmitCheckIn}
                onClose={handleCloseCheckInModal}
            />

            {/* 오늘 체크인 */}
            <Sheet visible={isTodayCheckInModalVisible} onClose={() => setIsTodayCheckInModalVisible(false)} height={0.78}>
                {(close) => (
                    <>
                        <View style={styles.sheetHead}>
                            <View style={styles.flex}>
                                <Text style={styles.sheetTitle}>오늘 체크인</Text>
                                <Text style={styles.rowSub}>{todayStr}</Text>
                            </View>
                            <Press onPress={close} scale={0.88} style={styles.closeBtn} hitSlop={8}>
                                <Ionicons name="close" size={20} color={V4.ink3} />
                            </Press>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetList}>
                            {selectedDayTasksLoading ? (
                                <View style={styles.emptyCard}>
                                    <ActivityIndicator color={V4.red} />
                                    <Text style={styles.emptySub}>불러오는 중...</Text>
                                </View>
                            ) : selectedDayTasks && selectedDayTasks.tasks.length > 0 ? (
                                selectedDayTasks.tasks.map((task, i) => (
                                    <Animated.View key={task.taskId} entering={rise(Math.min(i, 6))}>
                                        <TaskCard
                                            task={task}
                                            onPress={() => {
                                                setIsTodayCheckInModalVisible(false);
                                                handleTaskActionPress(task);
                                            }}
                                        />
                                    </Animated.View>
                                ))
                            ) : (
                                <View style={styles.emptyCard}>
                                    <Ionicons name="list-outline" size={28} color={V4.ink4} />
                                    <Text style={styles.emptyText}>오늘 체크인 항목이 없어요</Text>
                                </View>
                            )}
                        </ScrollView>
                    </>
                )}
            </Sheet>

            {/* 놓친 이유 */}
            <Sheet visible={isMissedReasonModalVisible} onClose={handleCloseMissedReasonModal} height={0.9}>
                {(close) => (
                    <>
                        <View style={styles.missedHead}>
                            <View style={styles.flex}>
                                <Text style={styles.sheetTitle}>오늘 어떤 일이 있었나요?</Text>
                                <Text style={styles.missedSub}>
                                    {selectedMissedTask?.title ? `'${selectedMissedTask.title}' · ` : ''}고른 뒤 AI 재설계로 이어져요.
                                </Text>
                            </View>
                            <Press onPress={close} scale={0.88} style={styles.closeBtn} hitSlop={8} accessibilityLabel="닫기">
                                <Ionicons name="close" size={20} color={V4.ink2} />
                            </Press>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.reasonList}>
                            {MISSED_REASON_OPTIONS.map((reason, i) => (
                                <Animated.View key={reason} entering={rise(Math.min(i, 6))}>
                                    <ChoiceCard
                                        soft
                                        compact
                                        label={reason}
                                        selected={selectedMissedReason === reason}
                                        onPress={() => setSelectedMissedReason(reason)}
                                    />
                                </Animated.View>
                            ))}
                        </ScrollView>

                        <View style={styles.missedFoot}>
                            <Button
                                label="AI 재설계 받기"
                                disabled={!selectedMissedReason}
                                onPress={handleConfirmMissedReason}
                            />
                        </View>
                    </>
                )}
            </Sheet>

            <CheckInResultModal
                visible={checkInResult !== null}
                aiFeedback={checkInResult?.aiFeedback}
                currentStreak={checkInResult?.currentStreak}
                distanceEarned={checkInResult?.distanceEarned}
                expGained={checkInResult?.expGained}
                isVehicleUpgraded={checkInResult?.isVehicleUpgraded}
                newVehicleLevel={checkInResult?.newVehicleLevel}
                newVehicleName={checkInResult?.newVehicleName}
                remainingTodayTasks={checkInResult?.remainingTodayTasks}
                paceDown={checkInResult?.paceDown}
                goalCompletionRate={checkInResult?.goalCompletionRate}
                actionTitle={checkInResult?.actionTitle}
                totalExp={checkInResult?.totalExp}
                checkInId={checkInResult?.checkInId}
                onClose={() => setCheckInResult(null)}
            />

            <GoalRedesignModal
                visible={goalRedesignVisible}
                goalId={parsedGoalId}
                goalTitle={data?.goalTitle ?? ''}
                onClose={() => setGoalRedesignVisible(false)}
                onSuccess={() => {
                    loadFeed(filter);
                    loadHeatmap();
                }}
            />

            <GoalFinishModal
                visible={finishVisible}
                goalTitle={data.goalTitle}
                rate={data.completionRate ?? 0}
                runDays={runDays}
                onClose={() => setFinishVisible(false)}
                onOpenReport={openRaceReport}
                openingReport={openingReport}
            />
        </>
    );
}

type DetailTab = 'race' | 'list' | 'result' | 'feed';
const DETAIL_TABS: { key: DetailTab; label: string }[] = [
    { key: 'race', label: '레이스' },
    { key: 'list', label: '체크인' },
    { key: 'result', label: '결과' },
    { key: 'feed', label: '피드' },
];
const VERIFIED = ['COMPLETED', 'VERIFIED', 'APPROVED', 'SUCCESS'];

/**
 * 하루치 체크인 한 줄. 상태는 왼쪽 동그라미 하나로 읽힌다 —
 * 완료는 빨간 체크가 튀어나오고, 놓친 건 회색 ×, 남은 건 빈 링.
 */
function TaskCard({ task, onPress, detailed }: { task: any; onPress: () => void; detailed?: boolean }) {
    const isCompleted = task.status === 'COMPLETED';
    const isMissed = task.status === 'MISSED';
    const isMeasure = task.actionKind === 'MEASUREMENT';

    return (
        <Card padding={16} style={!isCompleted && !isMissed ? styles.taskLive : undefined}>
            <View style={styles.taskTop}>
                {isCompleted ? (
                    <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={styles.checkOn}>
                        <Ionicons name="checkmark" size={14} color={V4.onRed} />
                    </Animated.View>
                ) : isMissed ? (
                    <View style={styles.checkMissed}>
                        <Ionicons name="close" size={14} color={V4.ink3} />
                    </View>
                ) : (
                    <View style={styles.checkOff} />
                )}

                <View style={styles.flex}>
                    <Text style={[styles.rowTitle, isCompleted && styles.taskDone]}>{task.title}</Text>
                    {detailed && (
                        <View style={styles.taskMetaRow}>
                            <View style={styles.chipSoft}>
                                <Ionicons
                                    name={isMeasure ? 'bar-chart-outline' : 'flash-outline'}
                                    size={10}
                                    color={V4.ink3}
                                />
                                <Text style={styles.chipSoftText}> {getTaskKindLabel(task.actionKind)}</Text>
                            </View>
                            {!!task.verificationMethod && (
                                <Text style={styles.metaText}>{getVerificationMethodLabel(task.verificationMethod)}</Text>
                            )}
                        </View>
                    )}
                </View>

                <Text style={[styles.statusWord, !isCompleted && !isMissed && { color: V4.red }]}>
                    {isCompleted ? '완료' : isMissed ? '실패' : '대기'}
                </Text>
            </View>

            {!!task.description && <Text style={[styles.bodyText, styles.taskDesc]}>{task.description}</Text>}

            {detailed && task.hasCheckIn && (
                <View style={styles.softBox}>
                    {!!task.checkInNote && (
                        <View style={styles.inline}>
                            <Ionicons name="chatbubble-outline" size={12} color={V4.ink3} />
                            <Text style={[styles.metaText, styles.flex]}>{task.checkInNote}</Text>
                        </View>
                    )}
                    {(task.distanceEarned ?? 0) > 0 && (
                        <View style={styles.inline}>
                            <Ionicons name="speedometer-outline" size={12} color={V4.red} />
                            <Text style={styles.distText}>+{task.distanceEarned} km 획득</Text>
                        </View>
                    )}
                </View>
            )}

            <Press
                scale={0.96}
                haptic={isCompleted ? 'light' : 'medium'}
                onPress={onPress}
                style={[styles.taskBtn, isCompleted && styles.taskBtnDone, isMissed && styles.taskBtnMissed]}
            >
                <Ionicons
                    name={isCompleted ? 'eye-outline' : isMissed ? 'refresh-outline' : 'flash'}
                    size={14}
                    color={isCompleted || isMissed ? V4.ink2 : V4.onRed}
                />
                <Text style={[styles.taskBtnText, (isCompleted || isMissed) && { color: V4.ink2 }]}>
                    {getTaskActionButtonLabel(task.status)}
                </Text>
            </Press>
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    pane: { gap: 12 },

    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.bg },
    centerText: { ...T.small, color: V4.ink3 },

    chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
    chipRed: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4,
    },
    chipRedText: { ...T.caption, color: V4.red },
    chipSoft: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4,
    },
    chipSoftText: { ...T.caption, fontSize: 11, color: V4.ink3 },
    chipFill: { backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4 },
    chipFillText: { ...T.caption, color: V4.onRed },

    heroCard: { overflow: 'hidden' },
    coach: { marginBottom: 18 },
    coachHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    coachName: { ...T.caption, color: V4.red },
    coachMsg: { ...T.body, color: V4.ink },

    rateRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 8 },
    rateLabel: { ...T.caption, color: V4.ink3 },
    rateValue: { ...T.h, color: V4.ink },

    statRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
    stat: { flex: 1, gap: 2, backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 14, paddingVertical: 12 },
    statValue: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink },
    statLabel: { ...T.caption, color: V4.ink3 },

    heroActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
    aiBtn: {
        width: 56, height: 56, borderRadius: 28, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center',
    },
    linkRow: {
        flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 16, paddingVertical: 12,
    },
    linkText: { flex: 1, ...T.small, color: V4.ink2 },
    completeLink: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16 },
    completeText: { ...T.bodyB, color: V4.ink },

    resultCard: { overflow: 'hidden' },
    resultHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    trophy: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    resultIcon: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    resultTitle: { ...T.h, color: V4.ink },
    resultLoading: { marginVertical: 16 },
    resultBtn: { marginTop: 16 },
    resultBtnNext: { marginTop: 10 },
    reasonWrap: { marginTop: 14, gap: 8 },
    reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tip: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 12,
        backgroundColor: V4.redSoft, borderRadius: R4.md, padding: 12,
    },
    tipText: { flex: 1, ...T.small, color: V4.ink },
    resultBtns: { flexDirection: 'row', gap: 8, marginTop: 16 },
    halfBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingVertical: 12,
    },
    halfBtnRed: { backgroundColor: V4.redSoft },
    halfBtnText: { ...T.caption, color: V4.ink2 },
    halfBtnRedText: { ...T.caption, color: V4.red },

    segment: { marginTop: 10 },

    cardTitle: { ...T.bodyB, color: V4.ink },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 2 },
    miniLabel: { ...T.caption, color: V4.ink3 },
    bodyText: { ...T.small, color: V4.ink2, marginTop: 12 },
    metaText: { ...T.caption, color: V4.ink3 },

    dayHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },

    todayHead: {
        flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6,
    },
    liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V4.red },
    sectionHead: { marginTop: 6 },
    sectionTitle: { ...T.h, color: V4.ink },

    emptyCard: { alignItems: 'center', gap: 8, paddingVertical: 28 },
    emptyText: { ...T.bodyB, color: V4.ink2 },
    emptySub: { ...T.small, color: V4.ink3 },

    taskLive: { borderColor: V4.redTint },
    taskTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    checkOn: {
        width: 24, height: 24, borderRadius: 12, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    checkMissed: {
        width: 24, height: 24, borderRadius: 12, backgroundColor: V4.surface2,
        alignItems: 'center', justifyContent: 'center',
    },
    checkOff: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: V4.ink4 },
    taskDone: { color: V4.ink4, textDecorationLine: 'line-through' },
    taskMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
    statusWord: { ...T.caption, color: V4.ink3 },
    taskDesc: { marginLeft: 36, marginTop: 8 },
    softBox: { backgroundColor: V4.surface, borderRadius: R4.md, padding: 12, gap: 6, marginTop: 12 },
    taskBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: V4.red, borderRadius: R4.full, paddingVertical: 11, marginTop: 14,
    },
    taskBtnDone: { backgroundColor: V4.surface },
    taskBtnMissed: { backgroundColor: V4.surface },
    taskBtnText: { ...T.caption, color: V4.onRed },

    filterRow: { flexDirection: 'row', gap: 8 },

    post: { overflow: 'hidden' },
    postHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
    postTitle: { ...T.h, color: V4.ink },
    postHeadBare: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
    kindDot: {
        width: 36, height: 36, borderRadius: 18, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center',
    },
    postImage: { width: '100%', aspectRatio: 1.5, borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.surface },
    evidence: {
        flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12,
        backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 14, paddingVertical: 11,
    },
    evidenceText: { flex: 1, ...T.small, color: V4.ink },
    evidenceSource: { ...T.caption, color: V4.ink3 },
    metric: {
        flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12,
        backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 12, paddingVertical: 10,
    },
    metricText: { ...T.small, color: V4.ink },
    aiBox: { gap: 4, marginTop: 12, paddingHorizontal: 2 },
    aiText: { ...T.small, color: V4.ink2 },
    postFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22, marginTop: 16 },
    footLink: { ...T.small, fontSize: 13, color: V4.ink2, paddingVertical: 4 },
    footLinkRed: { fontFamily: 'WantedSans-SemiBold', color: V4.red },
    postFootBare: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line, paddingTop: 12, marginTop: 16,
    },
    distText: { ...T.caption, color: V4.red },
    statusText: { ...T.caption, color: V4.ink4 },

    sheetBody: { paddingBottom: 24 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    sheetTitle: { ...T.title, fontSize: 22, lineHeight: 28, color: V4.ink },
    sheetList: { gap: 10, paddingBottom: 24 },
    closeBtn: {
        width: 36, height: 36, borderRadius: 18, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    detailImage: { width: '100%', height: 260, borderRadius: R4.md, backgroundColor: V4.surface, marginTop: 12 },

    missedHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6, marginTop: 4 },
    missedSub: { ...T.small, color: V4.ink2, marginTop: 6 },
    reasonList: { gap: 8, paddingVertical: 10 },
    reason: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: V4.surface, borderRadius: R4.md, borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 14,
    },
    reasonOn: { backgroundColor: V4.redSoft, borderColor: V4.red },
    reasonText: { ...T.body, color: V4.ink2 },
    reasonTextOn: { fontFamily: 'WantedSans-SemiBold', color: V4.red },
    missedFoot: { gap: 8, paddingTop: 8 },
});
