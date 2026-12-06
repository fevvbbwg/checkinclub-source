import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Sheet from '@components/v4/Sheet';
import Supervisor from '@components/supervisor/Supervisor';
import HoloMedal, { METAL, MedalGlyph, MedalTier } from '@components/signature/HoloMedal';
import { comeback, dayCounts, longestRun } from '@components/signature/records';
import { clampLevel } from '@components/race/carShapes';
import { useSupervisor } from '@/context/SupervisorContext';
import dashboardService from '@services/dashboardService';
import goalService from '@services/goalService';
import checkInService from '@services/checkinService';
import type { CheckInFeedItem, GoalResponse } from '@/types/goal';
import { T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type MedalGoal = GoalResponse & { medalType?: string | null };

const ORDER: MedalTier[] = ['PLATINUM', 'GOLD', 'SILVER', 'BRONZE'];
const STREAK_STEPS = [7, 14, 30, 60, 100];
const CHECKIN_STEPS = [10, 50, 100, 500, 1000];
const num = (n: number) => n.toLocaleString('ko-KR');

type Badge =
    | { key: string; kind: 'medal'; tier: MedalTier; title: string; sub: string; on: true; goal: MedalGoal }
    | { key: string; kind: 'icon'; icon: IconName; color: string; title: string; sub: string; on: boolean };

interface Data {
    goals: MedalGoal[];
    history: CheckInFeedItem[];
    best: number;
    total: number;
    level: number;
}

function period(g: GoalResponse) {
    const f = (d?: string) => (d ? d.slice(0, 10).replace(/-/g, '.') : '');
    return [f(g.startDate), f(g.targetDate)].filter(Boolean).join(' – ');
}

/** 메달 · 배지 도감 — 목표에서 받은 메달과 기록으로 여는 배지. 숫자는 모두 내 기록에서 센다 */
export default function MedalsScreen() {
    const { supervisor } = useSupervisor();
    const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
    const [data, setData] = useState<Data | null>(null);
    const [open, setOpen] = useState<MedalGoal | null>(null);

    const load = useCallback(async () => {
        setState('loading');
        try {
            const [dash, mine, archived, history] = await Promise.all([
                dashboardService.getDashboard().catch(() => null),
                goalService.getMyGoals(true).catch(() => [] as GoalResponse[]),
                goalService.getArchivedGoals().catch(() => [] as GoalResponse[]),
                checkInService.getCheckInHistory().catch(() => [] as CheckInFeedItem[]),
            ]);
            if (!dash && !mine.length && !history.length) throw new Error('empty');
            const byId = new Map<number, MedalGoal>();
            [...mine, ...archived].forEach((g) => byId.set(g.goalId, g as MedalGoal));
            const days = dayCounts(history ?? []);
            const run = longestRun(days.keys());
            let total = 0;
            days.forEach((n) => { total += n; });
            setData({
                goals: [...byId.values()],
                history: history ?? [],
                best: Math.max(dash?.bestStreak ?? 0, run?.days ?? 0),
                total: total || dash?.successCount || 0,
                level: clampLevel(dash?.vehicleLevel),
            });
            setState('ready');
        } catch {
            setState('error');
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const view = useMemo(() => (data ? build(data) : null), [data]);

    return (
        <Screen showBack title="메달 · 배지 도감">
            {state === 'loading' && <ActivityIndicator color={V4.red} style={styles.spinner} />}
            {state === 'error' && (
                <Card padding={20} style={styles.failed}>
                    <Text style={styles.failedText}>도감을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            )}
            {state === 'ready' && view && (
                <>
                    <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.summary}>
                        <Card style={styles.sumCard}>
                            <Ionicons name="medal" size={20} color="#E8A317" />
                            <Text style={styles.sumNum}>{view.earned}개</Text>
                            <Text style={styles.sumLabel}>획득</Text>
                        </Card>
                        <Card style={styles.sumCard}>
                            <Ionicons name="radio-button-on" size={20} color={V4.red} />
                            <Text style={styles.sumNum}>{view.trying}개</Text>
                            <Text style={styles.sumLabel}>도전 중</Text>
                        </Card>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(70).springify().damping(18)}>
                        <Card padding={12} style={styles.grid}>
                            {view.badges.map((b, i) => (
                                <Animated.View key={b.key} entering={ZoomIn.delay(160 + i * 50).springify().damping(13)} style={styles.cellWrap}>
                                    <Press
                                        scale={0.92}
                                        disabled={b.kind !== 'medal'}
                                        onPress={() => b.kind === 'medal' && setOpen(b.goal)}
                                        style={styles.cell}
                                        accessibilityLabel={`${b.title}, ${b.sub}${b.on ? '' : ', 아직 못 받았어요'}`}
                                    >
                                        {b.kind === 'medal' ? (
                                            <MedalGlyph tier={b.tier} size={44} />
                                        ) : (
                                            <View style={[styles.badge, { backgroundColor: b.on ? `${b.color}22` : V4.surface }]}>
                                                <Ionicons name={b.icon} size={24} color={b.on ? b.color : V4.ink4} />
                                            </View>
                                        )}
                                        <Text style={[styles.cellTitle, !b.on && styles.cellTitleOff]} numberOfLines={1}>{b.title}</Text>
                                        <Text style={styles.cellSub} numberOfLines={1}>{b.sub}</Text>
                                    </Press>
                                </Animated.View>
                            ))}
                        </Card>
                    </Animated.View>

                    {!!view.line && (
                        <Animated.View entering={FadeInDown.delay(140).springify().damping(18)}>
                            <Card style={styles.says}>
                                <Supervisor config={supervisor} size={52} mood="happy" interactive={false} still />
                                <View style={styles.flex}>
                                    <Text style={styles.saysName}>{supervisor.name}</Text>
                                    <Text style={styles.saysText}>{view.line}</Text>
                                </View>
                            </Card>
                        </Animated.View>
                    )}
                    {view.medals.length > 0 && <Text style={styles.hint}>메달을 누르면 기울이고 뒤집어 볼 수 있어요</Text>}
                </>
            )}

            <Sheet visible={!!open} onClose={() => setOpen(null)} height={0.7}>
                {() => open && <MedalDetail goal={open} />}
            </Sheet>
        </Screen>
    );
}

function MedalDetail({ goal }: { goal: MedalGoal }) {
    const tier = (goal.medalType as MedalTier) ?? 'GOLD';
    const rate = Math.round(goal.completionRate ?? 0);
    return (
        <View style={styles.detail}>
            <Text style={styles.detailEyebrow}>{METAL[tier].en}</Text>
            <Text style={styles.detailTitle} numberOfLines={2}>{goal.title}</Text>
            <View style={styles.detailMedal}>
                <HoloMedal
                    tier={tier}
                    size={240}
                    value={`${rate}%`}
                    back={{
                        eyebrow: period(goal) || undefined,
                        title: METAL[tier].label,
                        body: goal.progressMessage || undefined,
                        foot: goal.crewName ? `${goal.crewName} 크루와 완주` : undefined,
                    }}
                />
            </View>
            <Text style={styles.hint}>끌면 기울고 빛이 움직여요. 누르면 뒤집혀요</Text>
        </View>
    );
}

function build(d: Data) {
    const medals = d.goals
        .filter((g) => g.medalType && (ORDER as string[]).includes(g.medalType))
        .sort((a, b) => ORDER.indexOf(a.medalType as MedalTier) - ORDER.indexOf(b.medalType as MedalTier));

    const badges: Badge[] = medals.map((g) => ({
        key: `m${g.goalId}`, kind: 'medal' as const, tier: g.medalType as MedalTier, title: METAL[g.medalType as MedalTier].label, sub: g.title, on: true as const, goal: g,
    }));
    if (medals.length === 0) {
        badges.push({ key: 'm-none', kind: 'icon', icon: 'medal', color: '#E8A317', title: '첫 메달', sub: '목표를 끝까지 달리면', on: false });
    }

    const days = dayCounts(d.history);
    const run = longestRun(days.keys());
    if (d.best > 0) {
        const month = run && run.days === d.best ? `${Number(run.end.slice(5, 7))}월` : '최장 기록';
        badges.push({ key: 'best', kind: 'icon', icon: 'flame', color: V4.coral, title: `연속 ${d.best}일`, sub: month, on: true });
    }
    const nextStreak = STREAK_STEPS.find((s) => s > d.best);
    if (nextStreak) badges.push({ key: 'streak-next', kind: 'icon', icon: 'flash', color: '#FFB020', title: `연속 ${nextStreak}일`, sub: `최장 ${d.best}일`, on: false });

    const doneCheckin = [...CHECKIN_STEPS].reverse().find((s) => d.total >= s);
    if (doneCheckin) badges.push({ key: 'ck-done', kind: 'icon', icon: 'radio-button-on', color: V4.red, title: `체크인 ${num(doneCheckin)}회`, sub: '달성', on: true });
    const nextCheckin = CHECKIN_STEPS.find((s) => d.total < s);
    if (nextCheckin) badges.push({ key: 'ck-next', kind: 'icon', icon: 'radio-button-on', color: V4.red, title: `체크인 ${num(nextCheckin)}회`, sub: `${num(d.total)} / ${num(nextCheckin)}`, on: false });

    const crewDone = d.goals.some((g) => !!g.crewId && g.status === 'COMPLETED');
    badges.push({ key: 'crew', kind: 'icon', icon: 'people', color: '#4D8DFF', title: '크루 완주', sub: crewDone ? '달성' : '아직', on: crewDone });

    badges.push({ key: 'lv', kind: 'icon', icon: 'car-sport', color: V4.red, title: 'LV 10', sub: d.level >= 10 ? '달성' : `LV ${d.level}`, on: d.level >= 10 });

    const cb = comeback(days.keys());
    badges.push({ key: 'comeback', kind: 'icon', icon: 'sparkles', color: '#8B6CFF', title: '복귀 성공', sub: cb.done ? '2주 연속' : cb.best > 0 ? `${cb.best} / 14일` : '쉰 뒤 2주 연속', on: cb.done });

    const earned = badges.filter((b) => b.on).length;
    const trying = badges.length - earned;

    // 감독관 한마디 — 가장 가까운 다음 목표를 숫자로만 말한다
    let line = '';
    if (nextStreak && d.best > 0) {
        line = `연속 ${nextStreak}일까지 ${nextStreak - d.best}일 남은 적이 있어요.`;
        if (run && run.days === d.best) line += ` ${Number(run.end.slice(5, 7))}월엔 ${d.best}일을 해냈어요.`;
    } else if (nextCheckin) {
        line = `체크인 ${num(nextCheckin)}회까지 ${num(nextCheckin - d.total)}번 남았어요.`;
    }

    return { badges, medals, earned, trying, line };
}

const styles = StyleSheet.create({
    spinner: { marginTop: 80 },
    failed: { gap: 14 },
    failedText: { ...T.body, color: V4.ink2 },
    flex: { flex: 1 },
    summary: { flexDirection: 'row', gap: 10 },
    sumCard: { flex: 1, gap: 6 },
    sumNum: { ...T.num, color: V4.ink, marginTop: 4 },
    sumLabel: { ...T.small, color: V4.ink3 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, paddingVertical: 18 },
    cellWrap: { width: '33.333%' },
    cell: { alignItems: 'center', gap: 3, paddingHorizontal: 4 },
    badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    cellTitle: { ...T.bodyB, fontSize: 13, color: V4.ink, marginTop: 6 },
    cellTitleOff: { color: V4.ink2 },
    cellSub: { ...T.caption, color: V4.ink3 },
    says: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    saysName: { ...T.caption, color: V4.red },
    saysText: { ...T.body, color: V4.ink, marginTop: 2 },
    hint: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 4 },
    detail: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
    detailEyebrow: { ...T.small, color: V4.ink3 },
    detailTitle: { ...T.title, color: V4.ink, textAlign: 'center', marginTop: 4 },
    detailMedal: { marginVertical: 18, alignItems: 'center' },
});
