import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import aiService from '@services/AiSupervisorService';
import reportService from '@services/reportService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import MainBottomNav from '@components/common/MainButtonNav';
import { CardTitle, CoachHero } from '@components/coach/CoachTabs';
import type { AIRecommendationResponse } from '@/types/goal';
import type { ReportSummary } from '@/types/report';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(40 + i * 70).springify().damping(18);

const ITEMS: { icon: IconName; label: string; color: string; tint: string; href: string }[] = [
    { icon: 'sunny', label: 'AI 브리핑', color: '#E8A317', tint: 'rgba(232,163,23,0.15)', href: '/coach/briefing' },
    { icon: 'sparkles', label: 'AI 분석', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)', href: '/coach/analysis' },
    { icon: 'construct', label: '재설계', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: '/ai/AiRecommendationScreen' },
    { icon: 'document-text', label: '리포트', color: '#F5264A', tint: 'rgba(245,38,74,0.12)', href: '/report/shelf' },
    { icon: 'chatbubble-ellipses', label: '대화', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)', href: '/aiChat/AIChattingScreen' },
    { icon: 'happy', label: '컨디션', color: '#E8A317', tint: 'rgba(232,163,23,0.15)', href: '/coach/condition' },
    { icon: 'flag', label: '상황 모드', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)', href: '/coach/situation' },
    { icon: 'mic', label: '코칭 스타일', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: '/coach/style' },
    { icon: 'trending-up', label: '완주 전망', color: '#F5264A', tint: 'rgba(245,38,74,0.12)', href: '/coach/forecast' },
    { icon: 'git-branch', label: '만약 플랜', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)', href: '/coach/what-if' },
    { icon: 'refresh-circle', label: '주간 회고', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)', href: '/coach/retrospect' },
];
const ASK = ['오늘 뭐부터 할까?', '왜 재설계가 필요해?', '이번 주 요약', '쉬어도 될까?'];

function Row({ icon, color, tint, title, sub, onPress }: {
    icon: IconName; color: string; tint: string; title: string; sub?: string | null; onPress: () => void;
}) {
    return (
        <Press scale={0.98} onPress={onPress} style={styles.row} accessibilityLabel={title}>
            <View style={[styles.rowIcon, { backgroundColor: tint }]}><Ionicons name={icon} size={19} color={color} /></View>
            <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
                {!!sub && <Text style={styles.rowSub} numberOfLines={2}>{sub}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={16} color={V4.ink3} />
        </Press>
    );
}

export default function CoachHomeScreen() {
    const [reports, setReports] = useState<ReportSummary[]>([]);
    const [recs, setRecs] = useState<AIRecommendationResponse[]>([]);

    useFocusEffect(useCallback(() => {
        reportService.getMyReports().then(setReports).catch(() => setReports([]));
        aiService.getPendingRecommendations().then((l) => setRecs(l ?? [])).catch(() => setRecs([]));
    }, []));

    const open = (id: number) => router.push({ pathname: '/report/[reportId]', params: { reportId: String(id) } });
    const weekly = reports.find((r) => r.type === 'WEEKLY');
    const plan = reports.find((r) => r.type === 'CALENDAR');
    const interventions = new Set(recs.map((r) => r.interventionId)).size;
    const fresh = interventions > 0 || !!weekly || !!plan;

    return (
        <View style={styles.flex}>
            <Screen>
                <Animated.View entering={rise(0)}><CoachHero eyebrow="AI coach" title={'체키가 오늘도\n분석해 뒀어요'} /></Animated.View>

                <Animated.View entering={rise(1)}>
                    <Card padding={12} style={styles.grid}>
                        {ITEMS.map((it) => (
                            <Press key={it.label} scale={0.9} onPress={() => router.push(it.href as any)} style={styles.item} accessibilityLabel={it.label}>
                                <View style={[styles.tile, { backgroundColor: it.tint }]}><Ionicons name={it.icon} size={21} color={it.color} /></View>
                                <Text style={styles.label} numberOfLines={1}>{it.label}</Text>
                            </Press>
                        ))}
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <Card>
                        <Row
                            icon="person-circle"
                            color="#B05CE0"
                            tint="rgba(176,92,224,0.14)"
                            title="체키가 아는 나"
                            sub="체키가 알고 있는 내 패턴을 보고 고쳐요"
                            onPress={() => router.push('/coach/me' as any)}
                        />
                    </Card>
                </Animated.View>

                {fresh && (
                    <Animated.View entering={rise(2)}>
                        <Card>
                            <CardTitle icon="notifications" title="새로 도착했어요" />
                            {interventions > 0 && (
                                <Row icon="sparkles" color="#8B6CFF" tint="rgba(139,108,255,0.14)" title={`재설계 제안 ${interventions}건`} sub={recs[0]?.recommendedTitle} onPress={() => router.push('/ai/AiRecommendationScreen' as any)} />
                            )}
                            {!!weekly && (
                                <Row icon="document-text" color={V4.red} tint="rgba(245,38,74,0.12)" title={weekly.title} sub={[weekly.personaName, `달성률 ${weekly.completionRate}%`].filter(Boolean).join(' · ')} onPress={() => open(weekly.reportId)} />
                            )}
                            {!!plan && (
                                <Row icon="calendar" color="#4D8DFF" tint="rgba(77,141,255,0.14)" title={plan.title} sub={plan.headline} onPress={() => open(plan.reportId)} />
                            )}
                        </Card>
                    </Animated.View>
                )}

                <Animated.View entering={rise(3)}>
                    <Card>
                        <CardTitle icon="chatbubble-ellipses" color="#8B6CFF" title="물어보기" />
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.asks}>
                            {ASK.map((q) => (
                                <Press key={q} scale={0.96} onPress={() => router.push({ pathname: '/aiChat/AIChattingScreen', params: { draft: q } } as any)} style={styles.ask}>
                                    <Text style={styles.askText}>{q}</Text>
                                </Press>
                            ))}
                        </ScrollView>
                    </Card>
                </Animated.View>
            </Screen>
            <MainBottomNav currentTab="ai" />
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
    item: { width: '25%', alignItems: 'center', gap: 5 },
    tile: { width: 44, height: 44, borderRadius: 15, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    label: { ...T.caption, fontSize: 10.5, color: V4.ink, letterSpacing: -0.3 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
    rowIcon: { width: 40, height: 40, borderRadius: 13, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink2, marginTop: 1 },
    asks: { gap: 8 },
    ask: { backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 10 },
    askText: { ...T.small, color: V4.ink },
});
