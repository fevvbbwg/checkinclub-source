import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, GestureResponderEvent, Image, Pressable, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Canvas, Group, LinearGradient, Rect, RoundedRect, vec } from '@shopify/react-native-skia';
import Animated, {
    cancelAnimation,
    Easing,
    FadeIn,
    FadeInDown,
    useAnimatedProps,
    useAnimatedStyle,
    useDerivedValue,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
    ZoomIn,
    SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Ionicons } from '@expo/vector-icons';
import Kart from '@components/race/Kart';
import { clampLevel } from '@components/race/carShapes';
import Supervisor from '@components/supervisor/Supervisor';
import { dayCounts, dayOf, longestRun, monthDay, season, successful } from '@components/signature/records';
import { useSupervisor } from '@/context/SupervisorContext';
import { VEHICLE_LEVELS } from '@/constants/vehicle';
import dashboardService from '@services/dashboardService';
import checkInService from '@services/checkinService';
import goalService from '@services/goalService';
import homeService from '@services/HomeService';
import { resolveImageUrl } from '@utils/image';
import type { CheckInFeedItem, GoalResponse } from '@/types/goal';
import { F } from '@/constants/v4';

const ATextInput = Animated.createAnimatedComponent(TextInput);
const INK = '#FFFFFF';
const SUB = '#EDE9F5';
const GOLD = '#FFD66B';
const HEAT = ['#FFFFFF14', '#7A2F5C', '#B5305F', '#F5264A', '#FF9A5C'];

type SceneKey = 'count' | 'year' | 'cars' | 'top' | 'you';
const DUR: Record<SceneKey, number> = { count: 3600, year: 4800, cars: 5000, top: 4800, you: 6000 };
const BG: Record<SceneKey, string[]> = {
    count: ['#F5264A', '#FF7A50', '#9B6BFF'],
    year: ['#120F24', '#120F24'],
    cars: ['#2A2A58', '#6B4A80', '#E58B72'],
    top: ['#120F24', '#1E1838'],
    you: ['#FF7A50', '#F5264A', '#7A4DFF'],
};

interface Recap {
    year: number;
    name: string;
    total: number;
    active: number;
    cells: number[];
    weeks: number;
    run: { start: string; days: number } | null;
    level: number;
    top: { title: string; count: number; photos: string[] } | null;
    type: { name: string; line: string };
    finish: string | null;
}

const kstToday = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

function buildRecap(history: CheckInFeedItem[], level: number, name: string, goals: GoalResponse[]): Recap {
    const today = kstToday();
    const year = Number(today.slice(0, 4));
    const mine = successful(history).filter((c) => dayOf(c).startsWith(String(year)));
    const days = dayCounts(mine);
    let total = 0;
    days.forEach((n) => { total += n; });

    // 1월 1일이 든 주의 월요일부터 오늘까지, 주를 세로 한 줄로
    const jan1 = Date.parse(`${year}-01-01T00:00:00Z`);
    const dow = (new Date(jan1).getUTCDay() + 6) % 7;
    const start = jan1 - dow * 86_400_000;
    const end = Date.parse(`${today}T00:00:00Z`);
    const weeks = Math.max(1, Math.ceil((end - start) / 86_400_000 / 7 + 1 / 7));
    const cells: number[] = [];
    for (let w = 0; w < weeks; w++) {
        for (let d = 0; d < 7; d++) {
            const t = start + (w * 7 + d) * 86_400_000;
            const key = new Date(t).toISOString().slice(0, 10);
            cells.push(t < jan1 || t > end ? -1 : Math.min(days.get(key) ?? 0, 4));
        }
    }

    const best = longestRun(days.keys());

    // 가장 많이 체크인한 목표와 그 목표의 사진 몇 장
    const byGoal = new Map<string, CheckInFeedItem[]>();
    mine.forEach((c) => {
        if (!c.goalTitle) return;
        const arr = byGoal.get(c.goalTitle) ?? [];
        arr.push(c);
        byGoal.set(c.goalTitle, arr);
    });
    let top: Recap['top'] = null;
    byGoal.forEach((arr, title) => {
        if (!top || arr.length > top.count) {
            const photos = arr
                .filter((c) => !!c.proofImageUrl)
                .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))
                .slice(0, 4)
                .map((c) => resolveImageUrl(c.proofImageUrl));
            top = { title, count: arr.length, photos };
        }
    });

    // 달마다 센 수를 앞뒤 절반으로 나눠 비교한다
    const months = Array.from({ length: 12 }, () => 0);
    mine.forEach((c) => { months[Number(dayOf(c).slice(5, 7)) - 1] += 1; });
    const first = months.findIndex((n) => n > 0);
    const last = Number(today.slice(5, 7)) - 1;
    let type = { name: '첫 시즌 레이서', line: '이제 막 출발했어요.' };
    if (first >= 0 && last - first >= 1) {
        const span = months.slice(first, last + 1);
        const half = Math.floor(span.length / 2);
        const a = span.slice(0, half).reduce((s, n) => s + n, 0) / Math.max(half, 1);
        const b = span.slice(half).reduce((s, n) => s + n, 0) / Math.max(span.length - half, 1);
        if (b > a * 1.3) type = { name: '후반 가속형', line: '갈수록 빨라지는 타입이에요.' };
        else if (a > b * 1.3) type = { name: '초반 질주형', line: '출발이 빠른 타입이에요. 뒷심은 같이 길러요.' };
        else type = { name: '꾸준형', line: '고르게 달리는 타입이에요.' };
    }

    const next = goals
        .filter((g) => g.status === 'GOAL_ACTIVE' && g.targetDate && g.targetDate.slice(0, 10) >= today)
        .sort((x, y) => x.targetDate.localeCompare(y.targetDate))[0];

    return {
        year,
        name,
        total,
        active: days.size,
        cells,
        weeks,
        run: best ? { start: best.start, days: best.days } : null,
        level,
        top,
        type,
        finish: next ? monthDay(next.targetDate.slice(0, 10)) : null,
    };
}

/** 올해 리캡 — 내 한 해를 장면 몇 개로 보여 준다. 저절로 넘어가고, 오른쪽을 누르면 다음, 왼쪽은 이전, 누르고 있으면 멈춘다 */
export default function RecapScreen() {
    const insets = useSafeAreaInsets();
    const { width: W, height: H } = useWindowDimensions();
    const reduced = useReducedMotion();
    const [data, setData] = useState<Recap | null>(null);
    const [failed, setFailed] = useState(false);
    const [i, setI] = useState(0);
    const prog = useSharedValue(0);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [dash, history, goals] = await Promise.all([
                dashboardService.getDashboard().catch(() => null),
                checkInService.getCheckInHistory(),
                goalService.getMyGoals(false).catch(() => [] as GoalResponse[]),
            ]);
            const home = homeService.peek();
            const level = clampLevel(dash?.vehicleLevel ?? home?.vehicleLevel);
            setData(buildRecap(history ?? [], level, home?.nickname || home?.username || '레이서', goals));
        } catch {
            setFailed(true);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const scenes = useMemo<SceneKey[]>(() => {
        if (!data) return [];
        if (data.total === 0) return ['count', 'you'];
        return ['count', 'year', 'cars', ...(data.top ? (['top'] as SceneKey[]) : []), 'you'];
    }, [data]);
    const key = scenes[i];

    const go = useCallback((n: number) => {
        setI((cur) => Math.max(0, Math.min(scenes.length - 1, n < 0 ? cur - 1 : cur + 1)));
    }, [scenes.length]);
    const goNext = useCallback(() => go(1), [go]);

    const run = useCallback((from: number) => {
        if (!key || reduced) return;
        cancelAnimation(prog);
        prog.value = from;
        prog.value = withTiming(1, { duration: DUR[key] * (1 - from), easing: Easing.linear }, (fin) => {
            if (fin) scheduleOnRN(goNext);
        });
    }, [key, reduced, prog, goNext]);

    useEffect(() => {
        prog.value = reduced ? 1 : 0;
        run(0);
    }, [i, key, run, reduced, prog]);

    const onPress = (e: GestureResponderEvent) => {
        go(e.nativeEvent.locationX < W * 0.33 ? -1 : 1);
    };
    const onPressIn = () => cancelAnimation(prog);
    const onPressOut = () => run(prog.value);

    const close = () => (router.canGoBack() ? router.back() : router.replace('/main/MainScreen' as any));

    if (!data) {
        return (
            <View style={[styles.root, styles.center]}>
                <StatusBar barStyle="light-content" />
                {failed ? (
                    <>
                        <Text style={styles.p}>기록을 불러오지 못했어요.</Text>
                        <Pressable onPress={load} style={styles.ghost}><Text style={styles.ghostText}>다시 시도</Text></Pressable>
                        <Pressable onPress={close} style={styles.ghost}><Text style={styles.ghostText}>닫기</Text></Pressable>
                    </>
                ) : <ActivityIndicator color={INK} />}
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" animated />
            <Animated.View key={`bg-${key}`} entering={FadeIn.duration(320)} style={StyleSheet.absoluteFill}>
                <Canvas style={StyleSheet.absoluteFill}>
                    <Rect x={0} y={0} width={W} height={H}>
                        <LinearGradient start={vec(0, 0)} end={vec(W * 0.6, H)} colors={BG[key]} />
                    </Rect>
                </Canvas>
            </Animated.View>

            <Pressable
                style={StyleSheet.absoluteFill}
                onPress={onPress}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                delayLongPress={260}
                onLongPress={() => {}}
                accessibilityRole="button"
                accessibilityLabel="다음 장면"
                accessibilityHint="왼쪽을 누르면 이전 장면으로 가요"
            >
                <View style={[styles.scene, { paddingTop: insets.top + 64, paddingBottom: insets.bottom + 28 }]} pointerEvents="box-none">
                    {key === 'count' && <CountScene key="count" d={data} W={W} H={H} />}
                    {key === 'year' && <YearScene key="year" d={data} W={W} />}
                    {key === 'cars' && <CarsScene key="cars" d={data} W={W} />}
                    {key === 'top' && <TopScene key="top" d={data} W={W} />}
                    {key === 'you' && <YouScene key="you" d={data} onReplay={() => setI(0)} onClose={close} />}
                </View>
            </Pressable>

            <View style={[styles.bars, { top: insets.top + 10 }]} pointerEvents="none">
                {scenes.map((s, n) => <Bar key={s} state={n < i ? 'done' : n === i ? 'on' : 'todo'} prog={prog} />)}
            </View>
            <Pressable onPress={close} hitSlop={12} style={[styles.close, { top: insets.top + 22 }]} accessibilityRole="button" accessibilityLabel="닫기">
                <Ionicons name="close" size={24} color={INK} />
            </Pressable>
        </View>
    );
}

function Bar({ state, prog }: { state: 'done' | 'on' | 'todo'; prog: SharedValue<number> }) {
    const fill = useAnimatedStyle(() => ({
        transform: [{ scaleX: state === 'done' ? 1 : state === 'on' ? prog.value : 0 }],
    }));
    return (
        <View style={styles.bar}>
            <Animated.View style={[styles.barFill, fill]} />
        </View>
    );
}

const rise = (n: number) => FadeInDown.delay(n * 120).duration(700).easing(Easing.bezier(0.22, 1, 0.36, 1));

/** 0 에서 목표 숫자까지 1.5초 동안 세어 올라간다. 글자를 UI 스레드에서 바꾼다 */
function CountUp({ value, style }: { value: number; style: any }) {
    const reduced = useReducedMotion();
    const n = useSharedValue(reduced ? value : 0);
    useEffect(() => {
        if (!reduced) n.value = withDelay(250, withTiming(value, { duration: 1500, easing: Easing.out(Easing.poly(4)) }));
    }, [value, reduced, n]);
    const props = useAnimatedProps(() => ({ text: String(Math.round(n.value)), defaultValue: String(Math.round(n.value)) }) as any);
    return <ATextInput editable={false} underlineColorAndroid="transparent" style={style} animatedProps={props} defaultValue={reduced ? String(value) : '0'} pointerEvents="none" />;
}

const FLY = [[8, 0], [22, 700], [38, 300], [55, 1000], [70, 500], [88, 1300], [14, 1600], [62, 1900], [80, 2200]];

function Floater({ x, delay, H }: { x: number; delay: number; H: number }) {
    const t = useSharedValue(0);
    const reduced = useReducedMotion();
    useEffect(() => {
        if (reduced) return;
        t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 3200, easing: Easing.linear }), -1, false));
    }, [t, delay, reduced]);
    const style = useAnimatedStyle(() => ({ opacity: t.value > 0 ? 1 : 0, transform: [{ translateY: -t.value * (H + 60) }] }));
    if (reduced) return null;
    return (
        <Animated.View style={[styles.fly, { left: `${x}%`, top: H }, style]}>
            <Ionicons name="checkmark" size={14} color={INK} />
        </Animated.View>
    );
}

function CountScene({ d, H }: { d: Recap; W: number; H: number }) {
    return (
        <>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {FLY.map(([x, t]) => <Floater key={x} x={x} delay={t} H={H} />)}
            </View>
            <Animated.Text entering={rise(0)} style={styles.small}>Your {d.year}</Animated.Text>
            <Animated.Text entering={rise(1)} style={styles.h2}>올해 {d.name}님은</Animated.Text>
            <Animated.View entering={rise(2)}>
                <CountUp value={d.total} style={styles.big} />
            </Animated.View>
            <Animated.Text entering={rise(3)} style={styles.h2}>{d.total > 0 ? '번 체크인했어요' : '번 체크인했어요.\n첫 체크인을 기다리고 있어요'}</Animated.Text>
        </>
    );
}

function Heat({ d, W }: { d: Recap; W: number }) {
    const reduced = useReducedMotion();
    const gap = 1.5;
    const width = W - 44;
    const cw = Math.min(10, (width - gap * (d.weeks - 1)) / d.weeks);
    const h = cw * 7 + gap * 6;
    const wipe = useSharedValue(reduced ? 1 : 0);
    useEffect(() => {
        if (!reduced) wipe.value = withDelay(300, withTiming(1, { duration: 2200, easing: Easing.bezier(0.22, 1, 0.36, 1) }));
    }, [reduced, wipe]);
    const clip = useDerivedValue(() => ({ x: 0, y: 0, width: width * wipe.value, height: h }));
    return (
        <Canvas style={{ width, height: h }}>
            <Group clip={clip}>
                {d.cells.map((lv, k) => {
                    if (lv < 0) return null;
                    const w = Math.floor(k / 7);
                    const day = k % 7;
                    return <RoundedRect key={k} x={w * (cw + gap)} y={day * (cw + gap)} width={cw} height={cw} r={1.5} color={HEAT[lv]} />;
                })}
            </Group>
        </Canvas>
    );
}

function YearScene({ d, W }: { d: Recap; W: number }) {
    const runLine = d.run && d.run.days >= 2
        ? `${season(Number(d.run.start.slice(5, 7)))}에 가장 뜨거웠어요. ${monthDay(d.run.start)}부터 ${d.run.days}일을 내리 달렸어요.`
        : '하루하루 불을 켰어요.';
    return (
        <View style={styles.middle}>
            <Animated.Text entering={rise(0)} style={styles.small}>Your year</Animated.Text>
            <Animated.Text entering={rise(1)} style={styles.h2}>올해의 <Text style={styles.em}>{d.active}일</Text>이{'\n'}불을 밝혔어요</Animated.Text>
            <Animated.View entering={rise(2)} style={styles.heat}>
                <Heat d={d} W={W} />
                <View style={styles.months}>
                    {Array.from({ length: Number(kstToday().slice(5, 7)) }, (_, m) => <Text key={m} style={styles.month}>{m + 1}월</Text>)}
                </View>
            </Animated.View>
            <Animated.Text entering={rise(3)} style={styles.p}>{runLine}</Animated.Text>
        </View>
    );
}

function CarsScene({ d, W }: { d: Recap; W: number }) {
    const { supervisor } = useSupervisor();
    const from = Math.max(1, d.level - 5);
    const list = VEHICLE_LEVELS.slice(from - 1, d.level);
    const changes = d.level - 1;
    const small = Math.min(96, (W - 44 - 16) / 3);
    return (
        <>
            <Animated.Text entering={rise(0)} style={styles.small}>Pit stop</Animated.Text>
            <Animated.Text entering={rise(1)} style={styles.h2}>{changes > 0 ? `지금까지 차가\n${changes}번 바뀌었어요` : '아직 첫 차와\n달리고 있어요'}</Animated.Text>
            <View style={styles.cars}>
                {list.map((v, n) => {
                    const last = v.level === d.level;
                    return (
                        <Animated.View
                            key={v.level}
                            entering={ZoomIn.delay(500 + n * 550).springify().damping(11)}
                            style={[styles.car, last && styles.carLast]}
                        >
                            <Kart level={v.level} width={last ? Math.min(220, W - 80) : small} still={!last} driver={last ? supervisor : null} />
                            <Text style={[styles.carName, last && styles.carNameLast]} numberOfLines={1}>{v.name}</Text>
                        </Animated.View>
                    );
                })}
            </View>
            <Animated.Text entering={rise(4)} style={styles.p}>{`${VEHICLE_LEVELS[0].name}로 시작했어요.`}</Animated.Text>
        </>
    );
}

function TopScene({ d, W }: { d: Recap; W: number }) {
    const top = d.top!;
    const pw = Math.min(150, (W - 44) / 2.2);
    return (
        <View style={styles.middle}>
            <Animated.Text entering={rise(0)} style={styles.small}>Top goal</Animated.Text>
            <Animated.Text entering={rise(1)} style={styles.h2} numberOfLines={3}>{top.title}</Animated.Text>
            <Animated.Text entering={rise(2)} style={styles.p}>올해 이 목표로 <Text style={styles.emSmall}>{top.count}번</Text> 체크인했어요.</Animated.Text>
            {top.photos.length > 0 && (
                <View style={[styles.photos, { height: pw * 1.3 + 40 }]}>
                    {top.photos.map((uri, n) => {
                        const mid = (top.photos.length - 1) / 2;
                        const off = n - mid;
                        return (
                            <Animated.View
                                key={uri + n}
                                entering={ZoomIn.delay(500 + n * 180).springify().damping(13)}
                                style={[styles.photo, { width: pw, height: pw * 1.3, left: (W - 44) / 2 - pw / 2 + off * pw * 0.42, transform: [{ rotate: `${off * 7}deg` }, { translateY: Math.abs(off) * 8 }] }]}
                            >
                                <Image source={{ uri }} style={styles.photoImg} />
                            </Animated.View>
                        );
                    })}
                </View>
            )}
        </View>
    );
}

function YouScene({ d, onReplay, onClose }: { d: Recap; onReplay: () => void; onClose: () => void }) {
    const { supervisor } = useSupervisor();
    const car = VEHICLE_LEVELS[d.level - 1];
    return (
        <View style={[styles.middle, styles.centerText]}>
            <Animated.Text entering={rise(0)} style={styles.small}>You are</Animated.Text>
            <Animated.View entering={ZoomIn.delay(150).springify().damping(12)}>
                <Supervisor config={supervisor} size={150} mood="cheer" interactive={false} />
            </Animated.View>
            <Animated.Text entering={rise(2)} style={[styles.h2, styles.h2Big]}>{d.type.name}</Animated.Text>
            <Animated.Text entering={rise(3)} style={[styles.p, styles.centerTextOnly]}>
                {d.type.line}{d.finish ? `\n${d.finish}, 결승선에서 만나요.` : ''}
            </Animated.Text>
            <Animated.View entering={rise(4)} style={styles.stats}>
                <Stat v={d.total.toLocaleString('ko-KR')} l="체크인" />
                <Stat v={`${d.run?.days ?? 0}일`} l="최장 연속" />
                <Stat v={`LV ${d.level}`} l={car.name} />
            </Animated.View>
            <Animated.View entering={rise(5)} style={styles.actions}>
                <Pressable onPress={onReplay} style={styles.ghost} accessibilityRole="button"><Text style={styles.ghostText}>처음부터 보기</Text></Pressable>
                <Pressable onPress={onClose} style={[styles.ghost, styles.solid]} accessibilityRole="button"><Text style={[styles.ghostText, styles.solidText]}>닫기</Text></Pressable>
            </Animated.View>
        </View>
    );
}

function Stat({ v, l }: { v: string; l: string }) {
    return (
        <View style={styles.stat}>
            <Text style={styles.statV}>{v}</Text>
            <Text style={styles.statL} numberOfLines={1}>{l}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#120F24' },
    center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
    scene: { flex: 1, paddingHorizontal: 22, gap: 10 },
    middle: { flex: 1, justifyContent: 'center', gap: 10 },
    centerText: { alignItems: 'center' },
    centerTextOnly: { textAlign: 'center' },
    bars: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', gap: 4 },
    bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF47', overflow: 'hidden' },
    barFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, transformOrigin: 'left center' },
    close: { position: 'absolute', right: 14, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    small: { fontFamily: F.semibold, fontSize: 13, color: INK, opacity: 0.85 },
    h2: { fontFamily: F.bold, fontSize: 27, lineHeight: 35, letterSpacing: -1, color: INK },
    h2Big: { fontSize: 34, lineHeight: 42, textAlign: 'center' },
    big: { fontFamily: F.bold, fontSize: 112, lineHeight: 124, letterSpacing: -6, color: INK, padding: 0, fontVariant: ['tabular-nums'] },
    em: { color: GOLD },
    emSmall: { color: GOLD, fontFamily: F.bold },
    p: { fontFamily: F.regular, fontSize: 14, lineHeight: 21, color: SUB },
    fly: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF47', alignItems: 'center', justifyContent: 'center' },
    heat: { marginTop: 18 },
    months: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    month: { fontFamily: F.medium, fontSize: 9.5, color: INK, opacity: 0.7 },
    cars: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', columnGap: 8, rowGap: 6 },
    car: { alignItems: 'center' },
    carLast: { width: '100%', marginTop: 8 },
    carName: { fontFamily: F.semibold, fontSize: 11, color: INK, opacity: 0.85 },
    carNameLast: { fontSize: 14, opacity: 1, fontFamily: F.bold },
    photos: { marginTop: 22 },
    photo: { position: 'absolute', borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: INK, backgroundColor: '#2A2440' },
    photoImg: { width: '100%', height: '100%' },
    stats: { flexDirection: 'row', gap: 22, marginTop: 10 },
    stat: { alignItems: 'center', maxWidth: 110 },
    statV: { fontFamily: F.bold, fontSize: 18, color: INK },
    statL: { fontFamily: F.medium, fontSize: 11, color: INK, opacity: 0.85 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
    ghost: { paddingHorizontal: 18, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: '#FFFFFF8C', alignItems: 'center', justifyContent: 'center' },
    ghostText: { fontFamily: F.bold, fontSize: 14, color: INK },
    solid: { backgroundColor: INK, borderColor: INK },
    solidText: { color: '#F5264A' },
});
