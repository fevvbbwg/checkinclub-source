import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import coachService from '@services/coachService';
import calendarService from '@services/calendarService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import MainBottomNav from '@components/common/MainButtonNav';
import QuickCheckInSheet from '@components/common/QuickCheckInSheet';
import { CardTitle, CoachHero, CoachTabs, Evidence } from '@components/coach/CoachTabs';
import type { Briefing } from '@/types/coach';
import type { AgendaDay } from '@/types/calendar';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(40 + i * 60).springify().damping(18);
const seoulToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
const DAY_START = 9;
const DAY_END = 21;

type Data = {
    briefing: Briefing;
    agenda: AgendaDay | null;
};

// 컨디션 화면의 세 가지 기분과 같은 이름
const moodLabel = (score: number) => (score >= 4 ? '힘이 나요' : score === 3 ? '보통이에요' : '지쳐요');

const dateLabel = (d: string) => {
    const date = new Date(`${d}T00:00:00+09:00`);
    return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(date);
};

const position = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    return Math.max(0, Math.min(1, (h + m / 60 - DAY_START) / (DAY_END - DAY_START)));
};

function Reason({ title, body, evidence, source, last }: {
    title: string; body: string; evidence: string; source: string; last?: boolean;
}) {
    return (
        <View style={[styles.reason, !last && styles.divider]}>
            <Text style={styles.reasonTitle}>{title}</Text>
            <Text style={styles.reasonBody}>{body}</Text>
            <Evidence text={evidence} source={source} />
        </View>
    );
}

function DayBar({ agenda }: { agenda: AgendaDay }) {
    return (
        <View>
            <View style={styles.dayBar}>
                {agenda.busy.map((b, i) => {
                    const left = position(b.start);
                    const width = position(b.end) - left;
                    return width > 0 ? <View key={i} style={[styles.busy, { left: `${left * 100}%`, width: `${width * 100}%` }]} /> : null;
                })}
                {agenda.items.map((it) => (
                    <View key={it.actionId} style={[styles.pick, { left: `${position(it.start) * 100}%` }]} />
                ))}
            </View>
            <View style={styles.hours}>
                {[9, 12, 15, 18, 21].map((h) => <Text key={h} style={styles.hour}>{h}</Text>)}
            </View>
        </View>
    );
}

export default function BriefingScreen() {
    const [data, setData] = useState<Data | null>(null);
    const [failed, setFailed] = useState(false);
    const [checkIn, setCheckIn] = useState(false);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const today = seoulToday();
            const [briefing, agenda] = await Promise.all([
                coachService.getTodayBriefing(),
                calendarService.getAgenda(today, 1).catch(() => [] as AgendaDay[]),
            ]);
            setData({ briefing, agenda: agenda[0] ?? null });
        } catch {
            setFailed(true);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const body = () => {
        if (failed) {
            return (
                <Card padding={20} style={styles.stateCard}>
                    <Text style={styles.stateText}>브리핑을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            );
        }
        if (!data) return <ActivityIndicator color={V4.red} style={styles.spinner} />;

        // 몇 개를 고를지, 왜 그런지는 서버 규칙이 정한다. 한마디만 AI 가 쓴다
        const { briefing, agenda } = data;
        const pick = briefing.picks;
        const reasons = briefing.reasons;
        const connected = briefing.calendarConnected;
        return (
            <>
                <Animated.View entering={rise(0)}><CoachHero eyebrow={`Today · ${dateLabel(briefing.date)}`} title={briefing.headline} /></Animated.View>
                <Animated.View entering={rise(1)} style={styles.stats}>
                    {[
                        { n: `${briefing.pendingCount}개`, l: '남은 할 일' },
                        { n: `${pick.length}개`, l: '먼저 할 일' },
                        { n: `${briefing.currentStreak}일`, l: '현재 연속' },
                    ].map((s) => (
                        <View key={s.l} style={styles.stat}>
                            <Text style={styles.statNum}>{s.n}</Text>
                            <Text style={styles.statLabel}>{s.l}</Text>
                        </View>
                    ))}
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <Press
                        scale={0.98}
                        onPress={() => router.push({ pathname: '/coach/condition', params: { from: 'briefing' } } as any)}
                        style={styles.conditionRow}
                        accessibilityLabel="오늘 컨디션 남기기"
                    >
                        <Ionicons name="happy" size={20} color={V4.red} />
                        <Text style={styles.conditionText}>
                            {briefing.conditionScore == null
                                ? '오늘 컨디션을 알려 주면 분량을 맞춰요'
                                : `오늘 기분 '${moodLabel(briefing.conditionScore)}'에 맞췄어요`}
                        </Text>
                        <Text style={styles.link2}>{briefing.conditionScore == null ? '남기기' : '바꾸기'}</Text>
                    </Press>
                </Animated.View>

                {reasons.length > 0 && (
                    <Animated.View entering={rise(2)}>
                        <Card>
                            <CardTitle icon="sparkles" color="#B05CE0" title="왜 이렇게 판단했나요" />
                            {reasons.map((r, i) => <Reason key={r.title} {...r} last={i === reasons.length - 1} />)}
                            {briefing.eventId != null && (
                                <Press
                                    scale={0.98}
                                    onPress={() => router.push({ pathname: '/coach/answer/[eventId]', params: { eventId: String(briefing.eventId) } } as any)}
                                    accessibilityLabel="이 판단이 맞나요"
                                >
                                    <Text style={styles.link}>이 판단이 맞나요?</Text>
                                </Press>
                            )}
                        </Card>
                    </Animated.View>
                )}

                <Animated.View entering={rise(3)}>
                    <Card>
                        <CardTitle icon="calendar" color="#4D8DFF" title="오늘 일정" />
                        {connected && agenda ? (
                            <>
                                <DayBar agenda={agenda} />
                                <Text style={styles.note}>회색은 일정, 빨간 점은 캘린더에 잡힌 할 일이에요</Text>
                            </>
                        ) : (
                            <Press scale={0.98} onPress={() => router.push('/profile/calendar-settings' as any)}>
                                <Text style={styles.reasonBody}>캘린더를 연결하면 빈 시간까지 보고 할 일을 잡아 드려요.</Text>
                                <Text style={styles.link}>캘린더 연결하기</Text>
                            </Press>
                        )}
                    </Card>
                </Animated.View>

                {pick.length > 0 && (
                    <Animated.View entering={rise(4)}>
                        <Card>
                            <CardTitle icon="list" title="오늘의 순서" />
                            {pick.map((t, i) => (
                                <View key={t.taskId} style={styles.order}>
                                    <View style={styles.orderNum}><Text style={styles.orderNumText}>{i + 1}</Text></View>
                                    <View style={styles.flex}>
                                        <Text style={styles.orderTitle}>{t.title}</Text>
                                        {!!t.goalTitle && (
                                            <Text style={styles.orderGoal}>
                                                {t.goalTitle}{t.estimatedMinutes ? ` · 약 ${t.estimatedMinutes}분` : ''}
                                            </Text>
                                        )}
                                        {!!t.rationale && <Text style={styles.orderWhy}>{t.rationale}</Text>}
                                    </View>
                                </View>
                            ))}
                            <Button label="체크인하기" icon="checkmark" onPress={() => setCheckIn(true)} />
                        </Card>
                    </Animated.View>
                )}

                {!!briefing.advice && (
                    <Animated.View entering={rise(5)}>
                        <Card>
                            <CardTitle icon="chatbubble-ellipses" color="#B05CE0" title="체키의 오늘 한마디" />
                            <Text style={styles.reasonBody}>{briefing.advice}</Text>
                        </Card>
                    </Animated.View>
                )}

                <Text style={styles.foot}>{briefing.aiGenerated ? '숫자는 규칙으로 계산, 한마디는 AI 작성' : '숫자와 한마디 모두 규칙으로 계산'}</Text>
            </>
        );
    };

    return (
        <View style={styles.flex}>
            <Screen onRefresh={load} refreshing={false}>
                <CoachTabs active={0} />
                {body()}
            </Screen>
            <MainBottomNav currentTab="ai" />
            <QuickCheckInSheet visible={checkIn} onClose={() => { setCheckIn(false); load(); }} />
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    stateCard: { gap: 14 },
    stateText: { ...T.body, color: V4.ink2 },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous', padding: 12 },
    statNum: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.small, color: V4.ink2 },
    reason: { paddingVertical: 12 },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V4.line },
    reasonTitle: { ...T.bodyB, color: V4.ink, marginBottom: 3 },
    reasonBody: { ...T.body, color: V4.ink2 },
    dayBar: { height: 26, borderRadius: 8, backgroundColor: V4.surface, overflow: 'hidden' },
    busy: { position: 'absolute', top: 0, bottom: 0, backgroundColor: V4.ink4, opacity: 0.55 },
    pick: { position: 'absolute', top: 7, width: 12, height: 12, borderRadius: 6, marginLeft: -6, backgroundColor: V4.red },
    hours: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    hour: { ...T.caption, color: V4.ink3, fontVariant: ['tabular-nums'] },
    note: { ...T.small, color: V4.ink2, marginTop: 8 },
    link: { ...T.bodyB, color: V4.red, marginTop: 10 },
    conditionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 48,
        paddingHorizontal: 14,
        borderRadius: R4.md,
        borderCurve: 'continuous',
        backgroundColor: V4.redSoft,
    },
    conditionText: { ...T.bodyB, color: V4.ink, flex: 1 },
    link2: { ...T.bodyB, color: V4.red },
    order: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    orderNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center' },
    orderNumText: { ...T.caption, color: V4.red },
    orderTitle: { ...T.bodyB, color: V4.ink },
    orderGoal: { ...T.small, color: V4.ink3, marginTop: 1 },
    orderWhy: { ...T.small, color: V4.ink2, marginTop: 4 },
    foot: { ...T.caption, color: V4.ink3, textAlign: 'center' },
});
