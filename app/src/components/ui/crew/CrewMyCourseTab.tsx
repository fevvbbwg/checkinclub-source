import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Progress from '@components/v4/Progress';
import Kart from '@components/race/Kart';
import { useSupervisor } from '@/context/SupervisorContext';
import { T, V4 } from '@/constants/v4';
import { rise, Row, SectionHead } from './CrewKit';

/** 오늘 할 일 체크 동그라미. 끝낸 것만 빨갛게 차고 체크가 튀어나온다 */
function Check({ on }: { on: boolean }) {
    return (
        <View style={[styles.check, on && styles.checkOn]}>
            {on && (
                <Animated.View entering={ZoomIn.springify().damping(11).stiffness(260)}>
                    <Ionicons name="checkmark" size={17} color={V4.onRed} />
                </Animated.View>
            )}
        </View>
    );
}

export default function CrewMyCourseTab(props: any) {
    const { supervisor } = useSupervisor();
    const myActions = props.myActions ?? [];
    const myGoalId = props.myGoalId;
    const progress = props.myGoalProgress as { completionRate: number; dDayLabel: string | null } | null;
    const onDesignClick = props.onDesignClick;
    const handleGoToCheckIn = props.handleGoToCheckIn;
    const todayDone = props.todayCompletedCount ?? 0;
    const todayTotal = props.todayTotalCount ?? 0;

    const goToRace = () => {
        if (!myGoalId) return;
        router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(myGoalId) } });
    };

    const pending = myActions.find((a: any) => !a.todayDone);
    const rate = progress?.completionRate ?? 0;

    let i = 0;
    return (
        <View style={styles.wrap}>
            {myActions.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Press scale={0.98} onPress={goToRace} disabled={!myGoalId} style={styles.race}>
                        <Kart driver={supervisor} level={props.myProfile?.vehicleLevel ?? 1} width={116} />
                        <View style={styles.flex}>
                            <Text style={styles.raceTitle}>내 코스 진행</Text>
                            <Text style={styles.raceSub}>
                                {[`달성 ${rate}%`, progress?.dDayLabel, todayTotal > 0 ? `오늘 ${todayDone} / ${todayTotal}` : null]
                                    .filter(Boolean).join(' · ')}
                            </Text>
                            <Progress percent={rate} height={8} delay={160} style={styles.raceBar} />
                        </View>
                    </Press>
                </Animated.View>
            )}

            {myActions.length === 0 ? (
                <Animated.View entering={rise(i++)}>
                    <Card style={styles.empty}>
                        <Ionicons name="flag-outline" size={30} color={V4.ink4} />
                        <Text style={styles.emptyText}>
                            아직 코스가 없어요.{'\n'}AI 감독관과 나만의 코스를 만들어 보세요.
                        </Text>
                        <Button label="코스 만들기" icon="sparkles" onPress={onDesignClick} style={styles.makeBtn} />
                    </Card>
                </Animated.View>
            ) : (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18} style={styles.listCard}>
                        <SectionHead inCard title="오늘 할 일" />
                        {myActions.map((a: any, k: number) => (
                            <Row
                                key={a.id ?? k}
                                first={k === 0}
                                onPress={a.todayDone ? undefined : () => handleGoToCheckIn?.(a.id)}
                                left={<Check on={!!a.todayDone} />}
                                title={a.title}
                                sub={[
                                    a.kind === 'MEASUREMENT' ? '수치 입력' : '완료 체크',
                                    a.currentStreak ? `${a.currentStreak}일 연속` : null,
                                ].filter(Boolean).join(' · ')}
                            />
                        ))}
                    </Card>
                </Animated.View>
            )}

            {pending ? (
                <Animated.View entering={rise(i++)}>
                    <Button label="체크인 하기" onPress={() => handleGoToCheckIn?.(pending.id)} style={styles.bigBtn} />
                </Animated.View>
            ) : null}

            {/* 코스 설계 진입 — 감독관에게 맡기는 일이라 다른 카드와 성격이 다르다 */}
            <Animated.View entering={rise(i++)}>
                <Card padding={16} onPress={onDesignClick}>
                    <View style={styles.designRow}>
                        <View style={styles.designIcon}>
                            <Ionicons name="sparkles" size={19} color={V4.red} />
                        </View>
                        <View style={styles.flex}>
                            <Text style={styles.designTitle}>{myActions.length > 0 ? 'AI 감독관에게 코스 다시 받기' : 'AI 감독관과 코스 만들기'}</Text>
                            <Text style={styles.designDesc}>지금 내 상황에 맞게 코스를 설계해요</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={V4.ink3} />
                    </View>
                </Card>
            </Animated.View>

            {myActions.length > 0 && myGoalId ? (
                <Animated.View entering={rise(i++)}>
                    <Button label="레이스 코스 전체 보기" icon="flag-outline" variant="secondary" onPress={goToRace} style={styles.fullBtn} />
                </Animated.View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 14 },
    flex: { flex: 1 },

    race: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 4 },
    raceTitle: { ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 17, color: V4.ink },
    raceSub: { ...T.small, color: V4.ink3, marginTop: 2 },
    raceBar: { marginTop: 10 },

    listCard: { paddingBottom: 8 },
    check: {
        width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: V4.ink2,
        alignItems: 'center', justifyContent: 'center',
    },
    checkOn: { backgroundColor: V4.red, borderColor: V4.red },

    bigBtn: { height: 58 },

    designRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    designIcon: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center',
    },
    designTitle: { ...T.bodyB, color: V4.ink },
    designDesc: { ...T.small, color: V4.ink3, marginTop: 2 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 28 },
    emptyText: { ...T.body, color: V4.ink3, textAlign: 'center' },
    makeBtn: { marginTop: 8, alignSelf: 'stretch' },

    fullBtn: { backgroundColor: V4.bg },
});
