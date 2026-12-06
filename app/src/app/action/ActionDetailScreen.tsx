import CheckInModal from '@components/ui/checkin/CheckInModal';
import CheckInResultModal from '@components/ui/checkin/CheckInResultModal';
import { useActionDetail } from '@hooks/action/useActionDetail';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import InlineSpinner from '@components/v4/state/InlineSpinner';
import ErrorState from '@components/v4/state/ErrorState';
import EmptyState from '@components/v4/state/EmptyState';
import { CardTitle, Evidence } from '@components/coach/CoachTabs';
import { CoachLine, StatTiles, StatusDot, koDate, milestoneLabel, seoulToday } from '@components/ui/goal/parts';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 6) * 60).springify().damping(18).stiffness(170);
const DONE = ['COMPLETED', 'VERIFIED', 'APPROVED', 'SUCCESS'];

/** 오늘을 끝으로 거슬러 올라간 n일의 날짜 */
function lastDays(n: number) {
    const today = new Date(`${seoulToday()}T00:00:00+09:00`).getTime();
    return Array.from({ length: n }, (_, i) =>
        new Date(today - (n - 1 - i) * 86400000 + 9 * 3600000).toISOString().slice(0, 10));
}

export default function ActionDetailScreen() {
    const { actionId } = useLocalSearchParams<{ actionId: string }>();
    const {
        detail, loading, loadDetail,
        modalVisible, checkInNote, setCheckInNote,
        checkInPhoto, checkingIn,
        handleCheckInPress, handleCheckInSubmit,
        handleModalClose, handlePhotoPress,
        checkInResult, handleResultClose,
    } = useActionDetail(Number(actionId));

    const days = useMemo(() => lastDays(14), []);
    const doneDates = useMemo(() => new Set(
        (detail?.checkInHistory ?? [])
            .filter((c) => (c.distanceEarned ?? 0) > 0 || DONE.includes(c.status))
            .map((c) => c.checkinDate?.slice(0, 10)),
    ), [detail]);

    // 다시 돌아올 때 새로 읽는 동안엔 보던 내용을 그대로 둔다 — 처음 읽을 때만 로딩 화면
    if (loading && !detail) {
        return (
            <View style={styles.loading}>
                <InlineSpinner kind="brand" size={110} />
                <Text style={styles.loadingText}>행동을 불러오는 중이에요</Text>
            </View>
        );
    }

    if (!detail) {
        return (
            <Screen showBack>
                <ErrorState title="행동을 불러오지 못했어요" onRetry={loadDetail} />
            </Screen>
        );
    }

    const completionRate = detail.totalCheckins > 0
        ? Math.round((detail.successfulCheckins / detail.totalCheckins) * 100)
        : 0;
    const doneDays = days.filter((d) => doneDates.has(d)).length;
    const eyebrow = [
        detail.recurrenceRule === 'DAILY' ? '매일' : '매주',
        detail.isDoneToday ? '오늘 완료' : '오늘 미완료',
        milestoneLabel(detail.milestoneName),
    ].filter(Boolean).join(' · ');

    // 숫자만 보고 고른 짧은 말 — 끊긴 흐름이 보이면 재설계를 권한다
    const coach = detail.currentStreak > 0
        ? `최근 14일 중 ${doneDays}일 완주했어요. ${detail.currentStreak}일째 이어 가는 중이에요.`
        : doneDays >= 7
            ? `최근 14일 중 ${doneDays}일 완주했어요. 오늘 하나면 다시 이어져요.`
            : `최근 14일 중 ${doneDays}일 완주했어요. 분량이 버거우면 재설계를 받아 볼 수 있어요.`;

    return (
        <>
            <CheckInModal
                visible={modalVisible}
                action={detail.isDoneToday ? null : {
                    taskId: detail.todayTaskId ?? 0,
                    actionId: detail.actionId,
                    goalId: detail.goalId,
                    goalTitle: detail.goalTitle,
                    title: detail.title,
                    description: detail.description,
                    actionKind: 'EXECUTION',
                    verificationMethod: 'TEXT_ONLY',
                    status: 'PENDING',
                }}
                note={checkInNote}
                setNote={setCheckInNote}
                valueReported=""
                setValueReported={() => {}}
                photo={checkInPhoto}
                loading={checkingIn}
                onPhotoPress={handlePhotoPress}
                onSubmit={handleCheckInSubmit}
                onClose={handleModalClose}
            />

            <Screen
                showBack
                aura
                eyebrow={eyebrow}
                title={detail.title}
                subtitle={detail.description || undefined}
            >
                {!!detail.rationale && (
                    <Animated.View entering={rise(0)} style={styles.evidence}>
                        <Evidence text={detail.rationale} source="AI 근거" />
                    </Animated.View>
                )}

                <Animated.View entering={rise(1)}>
                    <Card padding={20}>
                        <Text style={styles.verifyLabel}>인증 방법</Text>
                        <Text style={styles.verifyText}>{detail.verificationGuide || '완료 후 체크인'}</Text>
                        {!!detail.difficultyLevel && <Text style={styles.difficulty}>난이도 {detail.difficultyLevel} / 5</Text>}
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <StatTiles
                        items={[
                            { value: `${detail.currentStreak}일`, label: '연속 완주' },
                            { value: `${detail.successfulCheckins}회`, label: '총 완주' },
                            { value: `${completionRate}%`, label: '완주율' },
                        ]}
                    />
                </Animated.View>

                <Animated.View entering={rise(3)}>
                    <Card padding={20}>
                        <CardTitle icon="grid" color="#14B8A6" title="최근 14일" />
                        <View style={styles.dots} accessibilityLabel={`최근 14일 중 ${doneDays}일 완주`}>
                            {days.map((d, i) => (
                                <Animated.View
                                    key={d}
                                    entering={ZoomIn.delay(200 + i * 30).springify().damping(14)}
                                    style={[styles.dot, doneDates.has(d) && styles.dotOn]}
                                />
                            ))}
                        </View>
                        <Evidence text={`14일 중 ${doneDays}일 완주`} source="체크인" />
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(4)}>
                    {detail.isDoneToday ? (
                        <Card tone="red" style={styles.done}>
                            <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.doneDot}>
                                <Ionicons name="checkmark" size={18} color={V4.onRed} />
                            </Animated.View>
                            <View style={styles.flex}>
                                <Text style={styles.doneText}>오늘 몫을 끝냈어요</Text>
                                <Text style={styles.doneSub}>내일 또 이어 가요</Text>
                            </View>
                        </Card>
                    ) : (
                        <Button label="체크인 하기" onPress={handleCheckInPress} />
                    )}
                </Animated.View>

                <Animated.View entering={rise(5)}>
                    <Card padding={20} style={styles.coachCard}>
                        <CoachLine text={coach} />
                        <Button
                            label="재설계 보기"
                            variant="secondary"
                            onPress={() => router.push('/ai/AiRecommendationScreen' as any)}
                        />
                    </Card>
                </Animated.View>

                <Text style={styles.section}>체크인 기록</Text>
                {detail.checkInHistory.length === 0 ? (
                    <Animated.View entering={rise(6)}>
                        <Card>
                            <EmptyState compact art={['flag']} title="아직 체크인 기록이 없어요" body="오늘 첫 칸을 채워 봐요." />
                        </Card>
                    </Animated.View>
                ) : (
                    <Animated.View entering={rise(6)}>
                        <Card padding={0}>
                            {detail.checkInHistory.map((item, index) => {
                                const doneItem = (item.distanceEarned ?? 0) > 0 || DONE.includes(item.status);
                                const img = item.proofImageUrl ? resolveImageUrl(item.proofImageUrl) : '';
                                return (
                                    <View key={item.checkInId} style={[styles.row, index > 0 && styles.divider]}>
                                        <View style={styles.rowHead}>
                                            <View style={styles.flex}>
                                                <Text style={styles.date}>{koDate(item.checkinDate)}</Text>
                                                <Text style={styles.rowNote} numberOfLines={2}>
                                                    {item.note?.trim() || '메모 없음'}
                                                    {item.valueReported != null ? ` · ${item.valueReported}` : ''}
                                                </Text>
                                            </View>
                                            <StatusDot label={doneItem ? '인증됨' : '미완료'} tone={doneItem ? 'ok' : 'off'} />
                                        </View>
                                        {!!img && <Image source={{ uri: img }} style={styles.photo} resizeMode="cover" />}
                                        {!!item.aiFeedback && (
                                            <View style={styles.ai}>
                                                <Text style={styles.aiLabel}>감독관 피드백</Text>
                                                <Text style={styles.aiText}>{item.aiFeedback}</Text>
                                            </View>
                                        )}
                                    </View>
                                );
                            })}
                        </Card>
                    </Animated.View>
                )}
            </Screen>

            {/* 이 화면은 행동 하나만 알아서 오늘 전체 진행(todayDone · todayTotal)은 넘기지 않는다 */}
            <CheckInResultModal
                visible={!!checkInResult}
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
                onClose={handleResultClose}
            />
        </>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.page },
    loadingText: { ...T.small, color: V4.ink3 },

    evidence: { marginTop: -14 },

    verifyLabel: { ...T.caption, fontSize: 12, color: V4.red },
    verifyText: { ...T.body, color: V4.ink, marginTop: 6 },
    difficulty: { ...T.caption, color: V4.ink3, marginTop: 8 },

    dots: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    dot: { width: 13, height: 13, borderRadius: 7, backgroundColor: V4.surface2 },
    dotOn: { backgroundColor: V4.red },

    done: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    doneDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: V4.red, alignItems: 'center', justifyContent: 'center' },
    doneText: { ...T.bodyB, color: V4.red },
    doneSub: { ...T.small, color: V4.ink2, marginTop: 2 },

    coachCard: { gap: 14 },

    section: { ...T.h, fontSize: 17, color: V4.ink, marginTop: 8 },

    row: { paddingHorizontal: 20, paddingVertical: 14, gap: 10 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    date: { ...T.bodyB, fontSize: 15, color: V4.ink },
    rowNote: { ...T.small, color: V4.ink2, marginTop: 2 },
    photo: { width: '100%', height: 180, borderRadius: R4.md },
    ai: { backgroundColor: V4.surface, borderRadius: R4.sm, padding: 12, gap: 4 },
    aiLabel: { ...T.caption, color: V4.red },
    aiText: { ...T.small, color: V4.ink2 },
});
