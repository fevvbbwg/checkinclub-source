import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInDown, useAnimatedProps, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import TrackDrive, { makeCurves, Sign } from '@components/signature/TrackDrive';
import { monthDay } from '@components/signature/records';
import { clampLevel } from '@components/race/carShapes';
import { haptic } from '@components/v4/Press';
import { useSupervisor } from '@/context/SupervisorContext';
import { VEHICLE_LEVELS } from '@/constants/vehicle';
import goalService from '@services/goalService';
import dashboardService from '@services/dashboardService';
import homeService from '@services/HomeService';
import type { GoalResponse } from '@/types/goal';
import { F, V4 } from '@/constants/v4';

const ATextInput = Animated.createAnimatedComponent(TextInput);
const FINISH = 150;
const INK = '#FFFFFF';
const QUARTERS = [0.25, 0.5, 0.75];

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function dday(g: GoalResponse) {
    if (g.dDayLabel) return g.dDayLabel;
    if (g.daysRemaining == null) return null;
    return g.daysRemaining > 0 ? `D-${g.daysRemaining}` : g.daysRemaining === 0 ? 'D-DAY' : null;
}

/** 목표의 코스를 원근 트랙으로 달린다. 차는 실제 달성률 지점까지 가서 멈춘다 */
export default function GoalDriveScreen() {
    const { goalId } = useLocalSearchParams<{ goalId: string }>();
    const id = Number(goalId);
    const insets = useSafeAreaInsets();
    const { width: W, height: H } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const [goal, setGoal] = useState<GoalResponse | null>(null);
    const [level, setLevel] = useState(clampLevel(homeService.peek()?.vehicleLevel));
    const [failed, setFailed] = useState(false);
    const [arrived, setArrived] = useState(false);
    const [replay, setReplay] = useState(0);

    const boost = useSharedValue(0);
    const speed = useSharedValue(0);
    const progress = useSharedValue(0);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [g, d] = await Promise.all([
                goalService.getGoal(id),
                dashboardService.getDashboard().catch(() => null),
            ]);
            setGoal(g);
            if (d?.vehicleLevel) setLevel(clampLevel(d.vehicleLevel));
        } catch {
            setFailed(true);
        }
    }, [id]);
    useEffect(() => { load(); }, [load]);

    const rate = goal ? Math.max(0, Math.min(100, Math.round(goal.completionRate ?? 0))) : 0;
    const curves = useMemo(() => makeCurves(id || 1, FINISH), [id]);

    const signs = useMemo<Sign[]>(() => {
        if (!goal) return [];
        const out: Sign[] = [];
        const dd = dday(goal);
        out.push({ seg: 3, title: '출발', sub: goal.startDate ? `${monthDay(goal.startDate.slice(0, 10))} 시작` : '출발선', right: false });
        if (dd) out.push({ seg: 9, title: dd, sub: goal.targetDate ? `${monthDay(goal.targetDate.slice(0, 10))} 결승` : '결승까지', right: true, tone: 'red' });
        const nowSeg = Math.round((FINISH * rate) / 100) + 3;
        const showNow = rate > 2 && rate < 98;
        QUARTERS.forEach((q, k) => {
            const seg = Math.round(FINISH * q);
            if (showNow && Math.abs(seg - nowSeg) < 6) return;
            out.push({ seg, title: `구간 ${k + 1}`, sub: `달성 ${q * 100}%`, right: k % 2 === 0 });
        });
        if (showNow) out.push({ seg: nowSeg, title: `지금 ${rate}%`, sub: '오늘 여기까지 왔어요', right: true, tone: 'red' });
        out.push({ seg: FINISH + 1, title: '결승', sub: short(goal.title, 11), right: false, tone: 'red' });
        return out;
    }, [goal, rate]);

    const kmh = useAnimatedProps(() => {
        const v = String(Math.round(speed.value / 40));
        return { text: v, defaultValue: v } as any;
    });
    const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0, Math.min(1, progress.value)) }] }));

    const onArrive = useCallback(() => {
        setArrived(true);
        haptic('success');
    }, []);

    const again = () => {
        setArrived(false);
        setReplay((n) => n + 1);
    };
    const back = () => (router.canGoBack() ? router.back() : router.replace('/main/MainScreen' as any));

    const section = Math.min(4, Math.floor(rate / 25) + 1);
    const car = VEHICLE_LEVELS[level - 1];

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" animated />
            {goal ? (
                <TrackDrive
                    width={W}
                    height={H}
                    curves={curves}
                    finish={FINISH}
                    target={rate / 100}
                    signs={signs}
                    level={level}
                    head={supervisor.color || '#EFE8DF'}
                    boost={boost}
                    speed={speed}
                    progress={progress}
                    replay={replay}
                    onArrive={onArrive}
                />
            ) : (
                <View style={[StyleSheet.absoluteFill, styles.center]}>
                    {failed ? (
                        <>
                            <Text style={styles.msg}>코스를 불러오지 못했어요.</Text>
                            <Pressable onPress={load} style={styles.ghost} accessibilityRole="button"><Text style={styles.ghostText}>다시 시도</Text></Pressable>
                        </>
                    ) : <ActivityIndicator color={INK} />}
                </View>
            )}

            <View style={[styles.hud, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
                <View style={styles.hudRow} pointerEvents="box-none">
                    <Pressable onPress={back} hitSlop={10} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="뒤로">
                        <Ionicons name="chevron-back" size={22} color={INK} />
                    </Pressable>
                    <View style={styles.flex} pointerEvents="none">
                        {!!goal && <Text style={styles.goalName} numberOfLines={1}>{goal.title}</Text>}
                        {!!goal && <Text style={styles.section}>구간 {section} / 4</Text>}
                    </View>
                    <View style={styles.speed} pointerEvents="none">
                        <ATextInput editable={false} style={styles.kmh} animatedProps={kmh} defaultValue="0" />
                        <Text style={styles.unit}>km/h</Text>
                    </View>
                </View>
                <View style={styles.track} pointerEvents="none">
                    <Animated.View style={[styles.trackFill, bar]} />
                </View>
                {!!goal && !arrived && <Animated.Text entering={FadeIn.delay(400)} style={styles.hint}>좌우로 끌어 보세요</Animated.Text>}
            </View>

            {!!goal && arrived && (
                <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.card, { top: insets.top + 118 }]} pointerEvents="none">
                    <Text style={styles.cardTitle}>{rate >= 100 ? '결승선에 닿았어요' : `지금 ${rate}% 지점이에요`}</Text>
                    <Text style={styles.cardSub}>
                        {rate >= 100 ? `${car.name}로 끝까지 달렸어요` : `결승까지 ${100 - rate}% 남았어요${dday(goal) ? ` · ${dday(goal)}` : ''}`}
                    </Text>
                </Animated.View>
            )}

            {!!goal && (
                <View style={[styles.foot, { paddingBottom: insets.bottom + 18 }]} pointerEvents="box-none">
                    {arrived ? (
                        <Pressable onPress={again} style={styles.boost} accessibilityRole="button">
                            <Ionicons name="refresh" size={18} color={INK} />
                            <Text style={styles.boostText}>처음부터 다시 달리기</Text>
                        </Pressable>
                    ) : (
                        <Pressable
                            onPressIn={() => { boost.value = 1; haptic('light'); }}
                            onPressOut={() => { boost.value = 0; }}
                            style={styles.boost}
                            accessibilityRole="button"
                            accessibilityLabel="누르고 있으면 부스트"
                        >
                            <Ionicons name="flash" size={18} color={INK} />
                            <Text style={styles.boostText}>눌러서 부스트</Text>
                        </Pressable>
                    )}
                    <Text style={styles.lv}>LV {level} · {car.name}</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#2A1E40' },
    center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
    flex: { flex: 1 },
    msg: { fontFamily: F.semibold, fontSize: 15, color: INK },
    hud: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16 },
    hudRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    backBtn: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
    goalName: { fontFamily: F.semibold, fontSize: 13, color: INK, opacity: 0.9 },
    section: { fontFamily: F.bold, fontSize: 20, lineHeight: 26, color: INK, letterSpacing: -0.6 },
    speed: { alignItems: 'flex-end' },
    kmh: { fontFamily: F.bold, fontSize: 36, lineHeight: 40, color: INK, padding: 0, textAlign: 'right', minWidth: 80, fontVariant: ['tabular-nums'] },
    unit: { fontFamily: F.semibold, fontSize: 12, color: INK, opacity: 0.85 },
    track: { height: 5, borderRadius: 3, backgroundColor: '#FFFFFF47', overflow: 'hidden', marginTop: 12 },
    trackFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, transformOrigin: 'left center' },
    hint: { fontFamily: F.semibold, fontSize: 12.5, color: INK, textAlign: 'center', marginTop: 10, opacity: 0.9 },
    card: { position: 'absolute', alignSelf: 'center', backgroundColor: '#FFFFFFF0', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' },
    cardTitle: { fontFamily: F.bold, fontSize: 16, color: '#14141A' },
    cardSub: { fontFamily: F.medium, fontSize: 12.5, color: '#5A5A66', marginTop: 2 },
    foot: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 8 },
    boost: {
        flexDirection: 'row', alignItems: 'center', gap: 8, height: 54, paddingHorizontal: 26, borderRadius: 27,
        backgroundColor: V4.red, shadowColor: V4.red, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
    },
    boostText: { fontFamily: F.bold, fontSize: 15, color: INK },
    lv: { fontFamily: F.semibold, fontSize: 11.5, color: INK, opacity: 0.8 },
    ghost: { paddingHorizontal: 18, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: '#FFFFFF8C', alignItems: 'center', justifyContent: 'center' },
    ghostText: { fontFamily: F.bold, fontSize: 14, color: INK },
});
