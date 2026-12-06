import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    SharedValue,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSpring,
} from 'react-native-reanimated';
import { Canvas, DashPathEffect, Path, RoundedRect } from '@shopify/react-native-skia';

import Kart, { kartHeight } from '@components/race/Kart';
import { RACERS } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import { Spring, T, V4 } from '@/constants/v4';

const VW = 288;
const VH = 170;

export type TrackRacer = {
    key: string | number;
    name: string;
    /** 0~100 */
    rate: number;
    seed: number;
    me?: boolean;
    level?: number;
};

/** 경기장 모양 트랙 위의 한 점. 아래 가운데(출발선)에서 시작해 오른쪽으로 돈다 */
function trackPoint(p: number, w: number) {
    'worklet';
    const s0 = w / VW;
    const h = w * (VH / VW);
    const m = 20 * s0;
    const r = h / 2 - m;
    const cx1 = m + r;
    const cx2 = w - m - r;
    const cy = h / 2;
    const L = cx2 - cx1;
    const total = 2 * L + 2 * Math.PI * r;
    let s = (((p % 1) + 1) % 1) * total;
    const half = L / 2;
    if (s < half) return { x: w / 2 + s, y: cy + r };
    s -= half;
    const arc = Math.PI * r;
    if (s < arc) {
        const t = s / r;
        return { x: cx2 + r * Math.sin(t), y: cy + r * Math.cos(t) };
    }
    s -= arc;
    if (s < L) return { x: cx2 - s, y: cy - r };
    s -= L;
    if (s < arc) {
        const t = s / r;
        return { x: cx1 - r * Math.sin(t), y: cy - r * Math.cos(t) };
    }
    s -= arc;
    return { x: cx1 + s, y: cy + r };
}

/**
 * 크루 트랙. 멤버마다 달성률만큼 트랙을 돈 자리에 카트가 선다.
 * 처음 그려질 때 모두 출발선에서 출발해 스프링으로 제자리까지 달려간다.
 */
export default function CrewTrack({
    racers,
    caption,
    headline,
}: {
    racers: TrackRacer[];
    caption: string;
    headline: string;
}) {
    const [w, setW] = useState(0);
    const h = w * (VH / VW);
    const s0 = w / VW;

    return (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h || 180 }}>
            {w > 0 && (
                <>
                    <Canvas style={StyleSheet.absoluteFill}>
                        <RoundedRect
                            x={20 * s0}
                            y={20 * s0}
                            width={w - 40 * s0}
                            height={h - 40 * s0}
                            r={h / 2 - 20 * s0}
                            color={V4.surface}
                            style="stroke"
                            strokeWidth={26 * s0}
                        />
                        <RoundedRect
                            x={20 * s0}
                            y={20 * s0}
                            width={w - 40 * s0}
                            height={h - 40 * s0}
                            r={h / 2 - 20 * s0}
                            color={V4.ink4}
                            style="stroke"
                            strokeWidth={1}
                        >
                            <DashPathEffect intervals={[5 * s0, 7 * s0]} />
                        </RoundedRect>
                        <Path path={startLine(w, h, s0)} color={V4.ink} style="stroke" strokeWidth={3}>
                            <DashPathEffect intervals={[4, 4]} />
                        </Path>
                    </Canvas>

                    <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
                        <Text style={styles.caption}>{caption}</Text>
                        <Text style={styles.headline} numberOfLines={1}>{headline}</Text>
                    </View>

                    {[...racers]
                        .sort((a, b) => a.rate - b.rate)
                        .map((r, i) => (
                            <Racer key={r.key} racer={r} width={w} index={i} />
                        ))}
                </>
            )}
        </View>
    );
}

function startLine(w: number, h: number, s0: number) {
    const y = h - 20 * s0;
    return `M ${w / 2} ${y - 14 * s0} L ${w / 2} ${y + 16 * s0}`;
}

function Racer({ racer, width, index }: { racer: TrackRacer; width: number; index: number }) {
    const reduced = useReducedMotion();
    const { supervisor } = useSupervisor();
    const target = Math.max(0, Math.min(100, racer.rate)) / 100 * 0.97;
    const p = useSharedValue(reduced ? target : 0);

    useEffect(() => {
        if (reduced) { p.value = target; return; }
        p.value = withDelay(160 + index * 90, withSpring(target, Spring.gentle));
    }, [index, p, reduced, target]);

    const kw = width * 0.19;
    const kh = kartHeight(kw);
    const anim = useKartPose(p, width, kw, kh);
    const racerConfig = RACERS[Math.abs(racer.seed) % RACERS.length];

    return (
        <Animated.View style={[styles.kart, { width: kw, height: kh }, anim]} pointerEvents="none">
            <Kart
                driver={racer.me ? supervisor : racerConfig}
                level={racer.level ?? 5}
                body={racer.me ? undefined : racerConfig.color}
                width={kw}
                still={reduced}
            />
        </Animated.View>
    );
}

function useKartPose(p: SharedValue<number>, width: number, kw: number, kh: number) {
    return useAnimatedStyle(() => {
        const a = trackPoint(p.value, width);
        const b = trackPoint(p.value + 0.004, width);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const flip = dx < 0;
        const deg = (Math.atan2(dy, flip ? -dx : dx) * 180) / Math.PI;
        return {
            transform: [
                { translateX: a.x - kw / 2 },
                { translateY: a.y - kh * 0.62 },
                { scaleX: flip ? -1 : 1 },
                { rotate: `${deg}deg` },
            ],
        };
    });
}

const styles = StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 70 },
    caption: { ...T.caption, fontSize: 12.5, color: V4.ink3 },
    headline: { ...T.title, fontSize: 25, lineHeight: 31, color: V4.ink, marginTop: 2 },
    kart: { position: 'absolute', left: 0, top: 0 },
});
