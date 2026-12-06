import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import type { ReportSummary } from '@/types/report';
import { T, V4 } from '@/constants/v4';

export type BookRect = { x: number; y: number; width: number; height: number };

const OPEN_MS = 1250;
const CLOSE_MS = 860;
const LIFTED_W = 210;

/** 시작과 끝의 속도가 0으로 이어지는 곡선. 단계가 겹쳐도 움직임이 꺾이지 않는다 */
const soft = (v: number, from: number, to: number) => {
    'worklet';
    const x = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return x * x * x * (x * (x * 6 - 15) + 10);
};

/**
 * 책장에서 리포트로 넘어가는 장면. 표지가 왼쪽 경첩을 따라 열리고, 안쪽 종이가 화면을 채운다.
 * closing 이 켜지면 같은 길을 거꾸로 되돌아가 책을 덮는다.
 */
export default function BookOpenOverlay({
    report,
    color,
    label,
    period,
    photo,
    from,
    closing,
    onOpened,
    onClosed,
}: {
    report: ReportSummary;
    color: string;
    label: string;
    period: string;
    photo?: string;
    from: BookRect;
    closing: boolean;
    onOpened: () => void;
    onClosed: () => void;
}) {
    const { width: W, height: H } = useWindowDimensions();
    const t = useSharedValue(0);

    useEffect(() => {
        if (closing) {
            t.value = withTiming(0, { duration: CLOSE_MS, easing: Easing.linear }, (done) => {
                if (done) scheduleOnRN(onClosed);
            });
        } else {
            t.value = withTiming(1, { duration: OPEN_MS, easing: Easing.linear }, (done) => {
                if (done) scheduleOnRN(onOpened);
            });
        }
    }, [closing, onClosed, onOpened, t]);

    const liftedH = (from.height / from.width) * LIFTED_W;
    const liftedX = (W - LIFTED_W) / 2 + LIFTED_W * 0.12;
    const liftedY = (H - liftedH) / 2;

    /** 책 한 권이 지금 차지하는 자리. 들어 올린 뒤 화면 전체로 커진다 */
    const box = (v: number) => {
        'worklet';
        const lift = soft(v, 0, 0.42);
        const grow = soft(v, 0.36, 1);
        const x0 = from.x + (liftedX - from.x) * lift;
        const y0 = from.y + (liftedY - from.y) * lift;
        const w0 = from.width + (LIFTED_W - from.width) * lift;
        const h0 = from.height + (liftedH - from.height) * lift;
        return {
            x: x0 * (1 - grow),
            y: y0 * (1 - grow),
            w: w0 + (W - w0) * grow,
            h: h0 + (H - h0) * grow,
        };
    };

    const dim = useAnimatedStyle(() => ({ opacity: 0.42 * soft(t.value, 0, 0.4) }));

    const paper = useAnimatedStyle(() => {
        const b = box(t.value);
        return {
            transform: [
                { translateX: b.x },
                { translateY: b.y },
                { scaleX: b.w / W },
                { scaleY: b.h / H },
            ],
        };
    });

    const content = useAnimatedStyle(() => ({ opacity: soft(t.value, 0.52, 0.86) }));

    const gutter = useAnimatedStyle(() => ({
        opacity: 0.5 * soft(t.value, 0.18, 0.5) * (1 - soft(t.value, 0.72, 1)),
    }));

    const angle = (v: number) => {
        'worklet';
        return soft(v, 0.14, 0.88) * -165;
    };

    const cover = useAnimatedStyle(() => {
        const b = box(t.value);
        return {
            opacity: 1 - soft(t.value, 0.84, 0.97),
            transform: [
                { translateX: b.x },
                { translateY: b.y + (b.h - from.height) / 2 },
                { perspective: 1100 },
                { rotateY: `${angle(t.value)}deg` },
                { scaleX: b.w / from.width },
                { scaleY: b.h / from.height },
            ],
        };
    });

    /** 90도를 넘기면 표지 안쪽 면이 보인다 */
    const inside = useAnimatedStyle(() => ({ opacity: angle(t.value) < -90 ? 1 : 0 }));

    return (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal accessibilityLabel={`${report.title} 리포트 여는 중`}>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, dim]} />

            <Animated.View renderToHardwareTextureAndroid style={[styles.paper, { width: W, height: H }, paper]}>
                <View style={{ width: W, height: H, paddingTop: H * 0.16, paddingHorizontal: 24 }}>
                    <Animated.View style={[styles.content, content]}>
                        <Text style={styles.label}>{label} 리포트 · {period}</Text>
                        <Text style={styles.title} numberOfLines={3}>{report.title}</Text>
                        {!!report.headline && <Text style={styles.headline} numberOfLines={4}>{report.headline}</Text>}
                        <Text style={styles.rate}>{report.completionRate}%</Text>
                        {[0.92, 0.78, 0.86, 0.6].map((w) => (
                            <View key={w} style={[styles.line, { width: `${w * 100}%` }]} />
                        ))}
                    </Animated.View>
                </View>
                <Animated.View pointerEvents="none" style={[styles.gutter, gutter]} />
            </Animated.View>

            <Animated.View renderToHardwareTextureAndroid style={[styles.cover, { width: from.width, height: from.height, backgroundColor: color }, cover]}>
                {!!photo && <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />}
                <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Rect x={0} y={0} width={from.width} height={from.height}>
                        <LinearGradient start={vec(0, 0)} end={vec(0, from.height)} colors={[`${color}D0`, `${color}00`, 'rgba(15,12,30,0.82)']} positions={[0, 0.42, 1]} />
                    </Rect>
                </Canvas>
                <Text style={styles.coverLabel}>{label} 리포트</Text>
                <Text style={styles.coverTitle} numberOfLines={2}>{report.title}</Text>
                <View style={styles.flex} />
                <Text style={styles.coverRate}>{report.completionRate}%</Text>
                <Text style={styles.coverPeriod}>{period}</Text>
                <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, inside]}>
                    <View style={styles.insidePaper} />
                </Animated.View>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    dim: { backgroundColor: '#0B0B10' },
    paper: { position: 'absolute', left: 0, top: 0, overflow: 'hidden', backgroundColor: V4.page, borderTopRightRadius: 8, transformOrigin: 'left top' },
    content: { gap: 10 },
    label: { ...T.caption, color: V4.red },
    title: { ...T.title, color: V4.ink },
    headline: { ...T.bodyB, color: V4.ink2 },
    rate: { ...T.numLg, color: V4.ink, marginTop: 8, fontVariant: ['tabular-nums'] },
    line: { height: 12, borderRadius: 6, backgroundColor: V4.surface2, marginTop: 4 },
    gutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 24, backgroundColor: '#000000' },
    cover: {
        position: 'absolute', left: 0, top: 0, padding: 11, overflow: 'hidden',
        borderTopRightRadius: 8, transformOrigin: 'left center',
    },
    coverLabel: { ...T.caption, fontSize: 10, color: '#FFFFFF' },
    coverTitle: { ...T.bodyB, fontSize: 15, lineHeight: 19, color: '#FFFFFF', marginTop: 2 },
    coverRate: { ...T.num, fontSize: 30, lineHeight: 34, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
    coverPeriod: { ...T.caption, fontSize: 10, color: '#FFFFFF' },
    insidePaper: { flex: 1, margin: 5, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)' },
});
