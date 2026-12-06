import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';
import Kart, { kartHeight } from '@components/race/Kart';
import { useSupervisor } from '@/context/SupervisorContext';
import { Spring, T, V4 } from '@/constants/v4';

const H = 172;
const PAD = 16;
const BAND = 26;
const CAR = 58;

type Geo = { left: number; top: number; w: number; h: number };

/**
 * 경기장 모양 트랙 위의 한 점. 출발선은 아래 가운데, 왼쪽으로 돌아 위를 지나 다시 아래로 온다.
 * 반환값의 a 는 진행 방향(라디안) — 차를 그 방향으로 돌려 세운다.
 */
function pointAt(t: number, g: Geo) {
    'worklet';
    const r = g.h / 2;
    const L = Math.max(0, g.w - g.h);
    const cx = g.left + g.w / 2;
    const cy = g.top + r;
    const arc = Math.PI * r;
    const P = 2 * L + 2 * arc;
    let d = (((t % 1) + 1) % 1) * P;

    if (d < L / 2) return { x: cx - d, y: cy + r, a: Math.PI };
    d -= L / 2;
    if (d < arc) {
        const th = Math.PI / 2 + d / r;
        return { x: cx - L / 2 + r * Math.cos(th), y: cy + r * Math.sin(th), a: th + Math.PI / 2 };
    }
    d -= arc;
    if (d < L) return { x: cx - L / 2 + d, y: cy - r, a: 0 };
    d -= L;
    if (d < arc) {
        const th = -Math.PI / 2 + d / r;
        return { x: cx + L / 2 + r * Math.cos(th), y: cy + r * Math.sin(th), a: th + Math.PI / 2 };
    }
    d -= arc;
    return { x: cx + L / 2 - d, y: cy + r, a: Math.PI };
}

/** 트랙 위를 달리는 차 한 대. 처음엔 출발선에서 제자리까지 스프링으로 달려간다 */
function RunningKart({ ratio, geo, delay, children }: { ratio: number; geo: Geo; delay: number; children: React.ReactNode }) {
    const reduced = useReducedMotion();
    const p = useSharedValue(reduced ? ratio : 0);
    const kh = kartHeight(CAR);

    useEffect(() => {
        p.value = reduced ? ratio : withDelay(delay, withSpring(ratio, Spring.gentle));
    }, [ratio, delay, reduced, p]);

    const style = useAnimatedStyle(() => {
        const pt = pointAt(p.value, geo);
        // 왼쪽으로 달릴 땐 차를 뒤집어 앞이 진행 방향을 보게 한다
        const backward = Math.cos(pt.a) < -0.01;
        const deg = ((backward ? pt.a - Math.PI : pt.a) * 180) / Math.PI;
        return {
            transform: [
                { translateX: pt.x - CAR / 2 },
                { translateY: pt.y - kh * 0.78 },
                { rotate: `${deg}deg` },
                { scaleX: backward ? -1 : 1 },
            ],
        };
    }, [geo.left, geo.top, geo.w, geo.h, kh]);

    return <Animated.View style={[styles.kart, style]}>{children}</Animated.View>;
}

/**
 * 목표 상세 머리의 트랙. 내 차는 목표 진행률만큼, 연보라 차는 기간이 흐른 만큼 가 있다 —
 * 두 차의 간격이 곧 지금 페이스다. 가운데엔 구간과 남은 날을 둔다.
 */
export default function OvalTrack({ progress, pace, level, center }: {
    /** 0~100 */
    progress: number;
    /** 0~100 — 기간이 흐른 비율 */
    pace: number;
    level?: number;
    center: React.ReactNode;
}) {
    const { supervisor } = useSupervisor();
    const [w, setW] = useState(0);
    const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

    const geo: Geo = { left: PAD + BAND / 2, top: PAD + BAND / 2 + 8, w: Math.max(0, w - (PAD + BAND / 2) * 2), h: H - (PAD + BAND / 2) * 2 - 8 };
    const clamp = (v: number) => Math.max(0, Math.min(0.999, v / 100));

    return (
        <View style={styles.wrap} onLayout={onLayout}>
            {w > 0 && (
                <>
                    <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
                        <Rect x={geo.left} y={geo.top} width={geo.w} height={geo.h} rx={geo.h / 2} stroke={V4.surface2} strokeWidth={BAND} fill="none" />
                        <Rect x={geo.left} y={geo.top} width={geo.w} height={geo.h} rx={geo.h / 2} stroke={V4.ink4} strokeWidth={1.2} strokeDasharray="4 6" fill="none" />
                        {[0, 1, 2, 3].map((i) => (
                            <Line
                                key={i}
                                x1={geo.left + geo.w / 2}
                                x2={geo.left + geo.w / 2}
                                y1={geo.top + geo.h - BAND / 2 + i * 7 + 1}
                                y2={geo.top + geo.h - BAND / 2 + i * 7 + 4}
                                stroke={V4.ink}
                                strokeWidth={2.4}
                                strokeLinecap="round"
                            />
                        ))}
                    </Svg>
                    <View style={[styles.center, { left: geo.left + BAND, right: geo.left + BAND, top: geo.top + BAND / 2, height: geo.h - BAND }]}>
                        {center}
                    </View>
                    <RunningKart ratio={clamp(pace)} geo={geo} delay={120}>
                        <Kart level={level} width={CAR} body={V4.lavender} still />
                    </RunningKart>
                    <RunningKart ratio={clamp(progress)} geo={geo} delay={220}>
                        <Kart driver={supervisor} level={level} width={CAR} still />
                    </RunningKart>
                </>
            )}
        </View>
    );
}

/** 트랙 아래 범례 — 두 차가 무엇인지 */
export function TrackLegend({ progress, pace }: { progress: number; pace: number }) {
    return (
        <View style={styles.legend}>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: V4.red }]} />
                <Text style={styles.legendText}>나 {Math.round(progress)}%</Text>
            </View>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: V4.lavender }]} />
                <Text style={styles.legendText}>기간 {Math.round(pace)}%</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { height: H, width: '100%' },
    kart: { position: 'absolute', left: 0, top: 0 },
    center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 6 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { ...T.caption, color: V4.ink2, fontVariant: ['tabular-nums'] },
});
