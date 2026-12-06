import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import reportService from '@services/reportService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import MainBottomNav from '@components/common/MainButtonNav';
import { CardTitle, CoachHero, CoachTabs, Evidence } from '@components/coach/CoachTabs';
import type { ReportDetail, ReportInsight } from '@/types/report';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(40 + i * 60).springify().damping(18);
const period = (a: string, b: string) => `${a.slice(5).replace('-', '.')} – ${b.slice(5).replace('-', '.')}`;

type Factor = ReportInsight & { good: boolean };

function FactorRow({ factor, last }: { factor: Factor; last: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <Animated.View layout={LinearTransition.springify().damping(20)} style={!last && styles.divider}>
            <Press scale={0.99} haptic="select" onPress={() => setOpen((v) => !v)} style={styles.factorHead} accessibilityState={{ expanded: open }}>
                <Text style={[styles.factorTitle, styles.flex]}>{factor.title}</Text>
                <Ionicons name={factor.good ? 'checkmark-circle' : 'alert-circle'} size={14} color={factor.good ? V4.ok : '#B26A00'} />
                <Text style={[styles.status, { color: factor.good ? V4.ok : '#B26A00' }]}>{factor.good ? '좋음' : '주의'}</Text>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={15} color={V4.ink3} />
            </Press>
            {open && (
                <Animated.View entering={FadeInDown.duration(180)} style={styles.factorBody}>
                    <Text style={styles.text}>{factor.detail}</Text>
                    {!!factor.evidence && <Evidence text={factor.evidence} />}
                </Animated.View>
            )}
        </Animated.View>
    );
}

export default function AnalysisScreen() {
    const [report, setReport] = useState<ReportDetail | null>(null);
    const [state, setState] = useState<'loading' | 'empty' | 'error' | 'ready'>('loading');
    const [making, setMaking] = useState(false);

    const load = useCallback(async () => {
        try {
            const list = await reportService.getMyReports();
            const latest = list.find((r) => r.type === 'WEEKLY');
            if (!latest) {
                setReport(null);
                setState('empty');
                return;
            }
            setReport(await reportService.getReport(latest.reportId));
            setState('ready');
        } catch {
            setState('error');
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const makeNew = async () => {
        setMaking(true);
        try {
            setReport(await reportService.generateWeekly());
            setState('ready');
        } catch {
            Alert.alert('분석을 만들지 못했어요', '잠시 후 다시 시도해 주세요.');
        } finally {
            setMaking(false);
        }
    };

    const body = () => {
        if (state === 'loading') return <ActivityIndicator color={V4.red} style={styles.spinner} />;
        if (state === 'error' || state === 'empty' || !report) {
            return (
                <Card padding={20} style={styles.stateCard}>
                    <Text style={styles.text}>
                        {state === 'error' ? '분석을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.' : '아직 주간 분석이 없어요. 이번 주 기록으로 첫 분석을 만들어 볼까요?'}
                    </Text>
                    {state === 'error'
                        ? <Button label="다시 시도" onPress={load} />
                        : <Button label={making ? 'AI가 분석하는 중...' : '첫 분석 만들기'} loading={making} onPress={makeNew} />}
                </Card>
            );
        }

        const { summary, content: c } = report;
        const s = c.stats;
        const delta = s.prevCompletionRate == null ? null : s.completionRate - s.prevCompletionRate;
        const factors: Factor[] = [
            ...c.weaknesses.map((f) => ({ ...f, good: false })),
            ...c.strengths.map((f) => ({ ...f, good: true })),
            ...(c.profile?.tendencies ?? []).map((f) => ({ ...f, good: false })),
        ];
        const best = Math.max(...c.dayRates.map((d) => d.rate), 1);

        return (
            <>
                <Animated.View entering={rise(0)}>
                    <CoachHero eyebrow={`Weekly insight · ${period(summary.periodStart, summary.periodEnd)}`} title={c.headline || summary.title} />
                </Animated.View>

                <Animated.View entering={rise(1)}>
                    <Card>
                        {!!c.persona?.name && (
                            <Text style={styles.persona}>{c.persona.name}{c.persona.tagline ? ` · ${c.persona.tagline}` : ''}</Text>
                        )}
                        <View style={styles.stats}>
                            {[
                                { n: `${s.completionRate}%`, l: '달성률' },
                                { n: `${s.completedTasks}/${s.totalTasks}`, l: '완료한 할 일' },
                                { n: `${s.activeDays}/${s.periodDays}일`, l: '움직인 날' },
                            ].map((x) => (
                                <View key={x.l} style={styles.stat}>
                                    <Text style={styles.statNum}>{x.n}</Text>
                                    <Text style={styles.statLabel}>{x.l}</Text>
                                </View>
                            ))}
                        </View>
                        <View style={styles.statFoot}>
                            <Text style={styles.small}>
                                {delta == null ? '비교할 지난 리포트가 없어요' : delta === 0 ? '지난 리포트와 같아요' : `지난 리포트보다 ${Math.abs(delta)}% ${delta > 0 ? '상승' : '하락'}`}
                            </Text>
                            <Press onPress={makeNew} disabled={making} hitSlop={10}>
                                <Text style={styles.action}>{making ? '만드는 중...' : '새 분석 만들기'}</Text>
                            </Press>
                        </View>
                    </Card>
                </Animated.View>

                {factors.length > 0 && (
                    <Animated.View entering={rise(2)}>
                        <Card>
                            <CardTitle icon="sparkles" color="#B05CE0" title="요인별 진단" />
                            {factors.map((f, i) => <FactorRow key={`${f.title}-${i}`} factor={f} last={i === factors.length - 1} />)}
                        </Card>
                    </Animated.View>
                )}

                {c.dayRates.length > 0 && (
                    <Animated.View entering={rise(3)}>
                        <Card>
                            <CardTitle icon="bar-chart" color="#4D8DFF" title="요일별 달성률" />
                            <View style={styles.days}>
                                {c.dayRates.map((d) => {
                                    const top = d.rate === best;
                                    return (
                                        <View key={d.day} style={styles.day} accessibilityLabel={`${d.day}요일 ${d.rate}퍼센트, 할 일 ${d.total}개`}>
                                            <Text style={styles.dayRate}>{d.rate}%</Text>
                                            <View style={styles.dayTrack}>
                                                <View style={[styles.dayFill, { height: `${Math.max(d.rate, 3)}%` }, top && styles.dayFillTop]} />
                                            </View>
                                            <Text style={styles.dayLabel}>{d.day}</Text>
                                            <Text style={styles.dayCount}>{d.total}개</Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </Card>
                    </Animated.View>
                )}

                {c.goalFits.length > 0 && (
                    <Animated.View entering={rise(4)}>
                        <Card>
                            <CardTitle icon="flag" color={V4.coral} title="목표별 진단" />
                            {c.goalFits.map((g, i) => (
                                <View key={g.goalId} style={styles.goal}>
                                    <View style={styles.goalRow}>
                                        <Text style={[styles.goalTitle, styles.flex]} numberOfLines={1}>{g.title}</Text>
                                        <Text style={styles.small}>{g.rate}% · {g.total}개</Text>
                                    </View>
                                    <Progress percent={g.rate} height={6} delay={200 + i * 80} />
                                </View>
                            ))}
                            {!!c.fitSummary && <Text style={styles.small}>{c.fitSummary}</Text>}
                        </Card>
                    </Animated.View>
                )}

                {!!c.prescription?.title && (
                    <Animated.View entering={rise(5)}>
                        <Card tone="red">
                            <Text style={styles.rxLabel}>AI 처방</Text>
                            <Text style={styles.rxTitle}>{c.prescription.title}</Text>
                            <Text style={styles.text}>{c.prescription.detail}</Text>
                            <View style={styles.rxMeta}>
                                {!!c.prescription.frequency && <Evidence text={c.prescription.frequency} source="빈도" />}
                                {!!c.prescription.timeSlot && <Evidence text={c.prescription.timeSlot} source="시간대" />}
                            </View>
                            {c.missions.map((m) => (
                                <View key={m} style={styles.mission}>
                                    <Ionicons name="checkmark-circle" size={15} color={V4.red} />
                                    <Text style={[styles.text, styles.flex]}>{m}</Text>
                                </View>
                            ))}
                            <Button label="감독관과 조정하기" variant="secondary" icon="chatbubble-ellipses-outline" onPress={() => router.push('/aiChat/AIChattingScreen' as any)} style={styles.rxBtn} />
                        </Card>
                    </Animated.View>
                )}

                <Animated.View entering={rise(6)}>
                    <Card>
                        <CardTitle icon="server-outline" color={V4.ink2} title="이 분석에 쓴 데이터" />
                        <View style={styles.source}><Text style={styles.small}>체크인 기록</Text><Text style={styles.sourceValue}>{s.checkinCount}건 · {s.activeDays}일</Text></View>
                        <View style={styles.source}><Text style={styles.small}>설문</Text><Text style={styles.sourceValue}>{c.profile?.surveyDone ? '완료' : '없음'}</Text></View>
                        <View style={styles.source}><Text style={styles.small}>캘린더</Text><Text style={styles.sourceValue}>{c.profile?.calendarConnected ? '바쁜 시간만' : '연결 안 됨'}</Text></View>
                        <Text style={styles.foot}>{c.aiGenerated ? '숫자는 규칙으로 계산, 문장은 AI 작성' : '숫자와 문장 모두 규칙으로 작성'}</Text>
                        <Button
                            label="리포트 전문 보기"
                            variant="secondary"
                            onPress={() => router.push({ pathname: '/report/[reportId]', params: { reportId: String(summary.reportId) } })}
                        />
                    </Card>
                </Animated.View>
            </>
        );
    };

    return (
        <View style={styles.flex}>
            <Screen onRefresh={load} refreshing={false}>
                <CoachTabs active={1} />
                {body()}
            </Screen>
            <MainBottomNav currentTab="ai" />
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    stateCard: { gap: 14 },
    text: { ...T.body, color: V4.ink2 },
    small: { ...T.small, color: V4.ink2 },
    persona: { ...T.bodyB, color: V4.red, marginBottom: 10 },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous', padding: 11 },
    statNum: { ...T.num, fontSize: 19, lineHeight: 24, color: V4.ink, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.caption, color: V4.ink2, marginTop: 1 },
    statFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
    action: { ...T.bodyB, color: V4.ink },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V4.line },
    factorHead: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 48 },
    factorTitle: { ...T.bodyB, color: V4.ink },
    status: { ...T.caption, marginRight: 4 },
    factorBody: { paddingBottom: 12 },
    days: { flexDirection: 'row', gap: 6 },
    day: { flex: 1, alignItems: 'center', gap: 4 },
    dayRate: { ...T.caption, fontSize: 10, color: V4.ink2, fontVariant: ['tabular-nums'] },
    dayTrack: { width: '100%', maxWidth: 26, height: 96, justifyContent: 'flex-end', borderRadius: 7, backgroundColor: V4.surface, overflow: 'hidden' },
    dayFill: { width: '100%', borderRadius: 7, backgroundColor: V4.ink4 },
    dayFillTop: { backgroundColor: V4.red },
    dayLabel: { ...T.caption, color: V4.ink },
    dayCount: { ...T.caption, fontSize: 10, color: V4.ink3 },
    goal: { gap: 7, marginBottom: 14 },
    goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    goalTitle: { ...T.bodyB, color: V4.ink },
    rxLabel: { ...T.caption, color: V4.red },
    rxTitle: { ...T.title, fontSize: 19, lineHeight: 25, color: V4.ink, marginVertical: 6 },
    rxMeta: { marginBottom: 10 },
    mission: { flexDirection: 'row', gap: 7, marginTop: 6 },
    rxBtn: { marginTop: 14 },
    source: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
    sourceValue: { ...T.bodyB, fontSize: 12, color: V4.ink },
    foot: { ...T.caption, color: V4.ink3, marginVertical: 10 },
});
