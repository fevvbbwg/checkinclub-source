import React, { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Canvas, Circle, Group, LinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import Animated, {
    Easing,
    useAnimatedStyle,
    useDerivedValue,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import Kart, { kartGround } from '@components/race/Kart';
import type { SupervisorConfig } from '@components/supervisor/config';
import { R4, T } from '@/constants/v4';

/** 시각별 하늘 세 겹(위 · 가운데 · 지평선). 사이 시각은 섞는다 */
const K: [number, number[], number[], number[]][] = [
    [0, [10, 10, 32], [20, 18, 55], [40, 30, 80]],
    [5, [20, 18, 55], [50, 35, 100], [110, 60, 120]],
    [6, [32, 30, 74], [120, 70, 130], [255, 150, 120]],
    [8, [120, 190, 240], [190, 225, 245], [255, 225, 190]],
    [12, [70, 150, 240], [135, 200, 250], [215, 240, 250]],
    [17, [90, 130, 220], [250, 170, 140], [255, 205, 140]],
    [19, [60, 40, 120], [220, 80, 130], [255, 150, 100]],
    [21, [20, 18, 55], [50, 35, 100], [110, 60, 120]],
    [24, [10, 10, 32], [20, 18, 55], [40, 30, 80]],
];

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export function dayPhase(h: number): DayPhase {
    if (h >= 5 && h < 8) return 'dawn';
    if (h >= 8 && h < 17) return 'day';
    if (h >= 17 && h < 20) return 'dusk';
    return 'night';
}

/** 하늘이 어두워 흰 글자가 필요한 시각 */
export const skyIsDark = (h: number) => h < 7.4 || h > 17.2;

const hourNow = () => {
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
};

export function timeLabel(h: number) {
    const H = Math.floor(h) % 24;
    const m = Math.floor((h % 1) * 60);
    return `${H < 12 ? '오전' : '오후'} ${H % 12 || 12}:${String(m).padStart(2, '0')}`;
}

function skyColors(v: number) {
    'worklet';
    let a = K[0];
    let b = K[1];
    for (let i = 0; i < K.length - 1; i++) {
        if (v >= K[i][0] && v <= K[i + 1][0]) { a = K[i]; b = K[i + 1]; break; }
    }
    const t = (v - a[0]) / (b[0] - a[0] || 1);
    const out: string[] = [];
    for (let k = 1; k <= 3; k++) {
        const ca = a[k] as number[];
        const cb = b[k] as number[];
        out.push(`rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`);
    }
    return out;
}

const nightOf = (v: number) => {
    'worklet';
    return Math.max(0, Math.min(1, v < 7 ? 7 - v : (v - 18.5) / 2));
};

// 도시 실루엣 · 창문 · 별은 320 × 300 상자 기준으로 그리고 아래에 맞춰 늘린다
const CITY = Skia.Path.MakeFromSVGString('M0 300V222h26v-26h34v34h24v-48h40v38h22v-22h36v32h22v-50h38v44h30v-14h28v90z')!;
const WINDOWS = (() => {
    const b = Skia.PathBuilder.Make();
    [[34, 206], [46, 206], [34, 222], [92, 194], [106, 194], [92, 210], [106, 226], [150, 226], [164, 214], [208, 190], [222, 206], [208, 222], [270, 228], [286, 214]]
        .forEach(([x, y]) => b.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, 6, 8), 1, 1)));
    return b.build();
})();
const STARS: [number, number, number][] = [[30, 30, 1.2], [70, 70, 1], [110, 24, 1.4], [160, 60, 1], [205, 30, 1.2], [250, 76, 1], [290, 40, 1.4], [140, 100, 1], [50, 120, 1]];

/**
 * 하루를 담은 하늘. 지금 시각의 하늘색 · 해와 달 · 도시 불빛을 그린다.
 * 처음 보일 때 몇 시간 전 하늘에서 지금으로 흘러온다. 그 뒤로는 1분마다 조용히 따라간다.
 */
export function DaySky({ width, height, hour, intro = true }: {
    width: number;
    height: number;
    /** 비우면 지금 시각 */
    hour?: number;
    intro?: boolean;
}) {
    const reduced = useReducedMotion();
    const target = hour ?? hourNow();
    const v = useSharedValue(intro && !reduced ? Math.max(5, target - 4) : target);

    useEffect(() => {
        v.value = reduced
            ? target
            : withTiming(target, { duration: v.value === target ? 0 : 1800, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    }, [target, reduced, v]);

    const s = width / 320;
    const offY = height - 300 * s;

    const colors = useDerivedValue(() => skyColors(v.value));
    const night = useDerivedValue(() => nightOf(v.value));
    const windows = useDerivedValue(() => Math.min(1, Math.max(0, Math.min(1, (v.value - 16.5) / 2.5)) + (v.value < 6.5 ? 0.6 : 0)));

    // 낮엔 해가 동쪽에서 서쪽으로 호를 그리고, 밤 8시 반부터는 달이 뜬다
    const orb = useDerivedValue(() => {
        const h = v.value;
        const isN = h >= 20.3 || h < 5;
        if (isN) {
            const hh = h < 5 ? h + 24 : h;
            const m = Math.min(1, (hh - 20.3) / 8.7);
            return { x: 60 + m * 200, y: 150 - Math.sin(m * Math.PI) * 60, moon: 1 };
        }
        const d = Math.max(0, Math.min(1, (h - 6) / 14));
        return { x: 20 + d * 280, y: 262 - Math.sin(d * Math.PI) * 130, moon: 0 };
    });
    const orbC = useDerivedValue(() => vec(orb.value.x, orb.value.y));
    const orbColor = useDerivedValue(() => (orb.value.moon ? '#F2EEFF' : v.value < 8 || v.value > 17 ? '#FFD9A0' : '#FFF3C4'));
    const haloColor = useDerivedValue(() => (orb.value.moon ? '#DCD2FF2E' : '#FFF0BE47'));
    const cityColor = useDerivedValue(() => {
        const dk = Math.round(45 + (1 - night.value) * 70);
        return `rgba(${dk},${Math.round(dk * 0.82)},${dk + 30},0.92)`;
    });
    const roadColor = useDerivedValue(() => {
        const dk = Math.round(45 + (1 - night.value) * 70);
        return `rgb(${Math.round(dk * 0.7)},${Math.round(dk * 0.6)},${dk})`;
    });

    return (
        <Canvas style={{ width, height }} pointerEvents="none">
            <Rect x={0} y={0} width={width} height={height}>
                <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={colors} positions={[0, 0.55, 1]} />
            </Rect>
            <Group transform={[{ translateY: offY }, { scale: s }]}>
                <Group opacity={night}>
                    {STARS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} color="#FFFFFF" />)}
                </Group>
                <Circle c={orbC} r={46} color={haloColor} />
                <Circle c={orbC} r={26} color={orbColor} />
                <Path path={CITY} color={cityColor} />
                <Path path={WINDOWS} color="#FFD66B" opacity={windows} />
                <Rect x={0} y={276} width={320} height={24} color={roadColor} />
            </Group>
        </Canvas>
    );
}

/**
 * 홈 머리에 놓는 하늘 카드. 시각 · 제목 · 내 차가 하늘 위에 얹힌다.
 * 제목 문구는 홈이 이미 가진 문장을 그대로 받는다.
 */
export default function DaySkyCard({ title, level, driver, height = 230, style }: {
    title: string;
    level?: number;
    driver?: SupervisorConfig | null;
    height?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const [w, setW] = useState(0);
    const [hour, setHour] = useState(hourNow);
    const reduced = useReducedMotion();
    const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));

    // 1분마다 시각을 다시 읽는다
    useEffect(() => {
        const t = setInterval(() => setHour(hourNow()), 60_000);
        return () => clearInterval(t);
    }, []);

    const dark = skyIsDark(hour);
    const ink = dark ? '#FFFFFF' : '#14141A';

    // 하늘이 흘러오는 동안 차가 오른쪽에서 들어와 멈춘다
    const enter = useSharedValue(reduced ? 1 : 0);
    useEffect(() => {
        if (!reduced) enter.value = withTiming(1, { duration: 1600, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    }, [reduced, enter]);
    const carStyle = useAnimatedStyle(() => ({
        opacity: enter.value < 0.05 ? enter.value * 20 : 1,
        transform: [{ translateX: (1 - enter.value) * -140 }],
    }));
    const [driving, setDriving] = useState(!reduced);
    useEffect(() => {
        if (!driving) return;
        const t = setTimeout(() => setDriving(false), 1700);
        return () => clearTimeout(t);
    }, [driving]);

    const roadTop = useMemo(() => (w ? height - (300 - 276) * (w / 320) : height), [w, height]);
    const kartW = 92;

    return (
        <View style={[styles.card, { height, backgroundColor: dark ? '#141237' : '#5A8FE0' }, style]} onLayout={onLayout}>
            {w > 0 && <View style={StyleSheet.absoluteFill}><DaySky width={w} height={height} hour={hour} /></View>}
            <View style={styles.text}>
                <Text style={[styles.time, { color: ink }]}>{timeLabel(hour)}</Text>
                <Text style={[styles.title, { color: ink }]} numberOfLines={2}>{title}</Text>
            </View>
            {w > 0 && level != null && (
                <Animated.View pointerEvents="none" style={[styles.kart, { top: roadTop + 14 - kartGround(level, kartW), left: w * 0.3 }, carStyle]}>
                    <Kart level={level} driver={driver} width={kartW} still={!driving} />
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: { borderRadius: R4.card, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#5A8FE0' },
    text: { paddingHorizontal: 20, paddingTop: 18, gap: 6 },
    time: { ...T.caption, fontSize: 12 },
    title: { ...T.title },
    kart: { position: 'absolute' },
});
