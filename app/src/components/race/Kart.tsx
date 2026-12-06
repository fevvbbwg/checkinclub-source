import React, { useEffect, useMemo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import {
    Blur,
    Canvas,
    Circle,
    Group,
    LinearGradient,
    Oval,
    Path,
    RadialGradient,
    RoundedRect,
    Skia,
    vec,
} from '@shopify/react-native-skia';
import Animated, {
    Easing,
    SharedValue,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import Supervisor from '@components/supervisor/Supervisor';
import type { SupervisorConfig } from '@components/supervisor/config';
import { CAR_SPECS, CarLayer, CarWheel, clampLevel } from './carShapes';
import { useMyVehicleColor } from '@services/vehicleService';

const W = 200;
const H = 122;
const LEFT = 4;
const TOP = 12;

/** 감독관의 몸통이 Supervisor 상자에서 차지하는 비율 */
const BODY_RATIO = 130.7 / 200;
const BODY_BOTTOM = 0.9125;
const HEAD_ASPECT = 1.22;

const LOCKED_BODY = '#C9C5D2';

/** 카트 위쪽에서 노면까지의 거리. 트랙 위에 바퀴를 맞출 때 쓴다 */
export function kartGround(level: number | undefined, width: number) {
    return ((CAR_SPECS[clampLevel(level)].ground + TOP) / W) * width;
}

export const kartHeight = (width: number) => (H / W) * width;

function mix(hex: string, to: string, t: number) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

const boundsCache = new Map<string, { x: number; y: number; width: number; height: number }>();
function boundsOf(d: string) {
    let b = boundsCache.get(d);
    if (!b) {
        b = Skia.Path.MakeFromSVGString(d)?.getBounds() ?? { x: 0, y: 0, width: 1, height: 1 };
        boundsCache.set(d, b);
    }
    return b;
}

function Layer({ l, color }: { l: CarLayer; color: string }) {
    switch (l.t) {
        case 'body': {
            const b = boundsOf(l.d);
            return (
                <>
                    <Path path={l.d}>
                        <LinearGradient
                            start={vec(0, b.y)}
                            end={vec(0, b.y + b.height)}
                            colors={[mix(color, '#FFFFFF', 0.3), color, mix(color, '#3A1030', 0.26)]}
                            positions={[0, 0.5, 1]}
                        />
                    </Path>
                    {!!l.hl && <Path path={l.hl} style="stroke" strokeWidth={3.5} strokeCap="round" color="#FFFFFF" opacity={0.5} />}
                </>
            );
        }
        case 'dome': {
            const b = boundsOf(l.d);
            return (
                <>
                    <Path path={l.d}>
                        <LinearGradient
                            start={vec(b.x, b.y)}
                            end={vec(b.x + b.width, b.y + b.height)}
                            colors={['rgba(255,255,255,0.5)', 'rgba(221,241,255,0.12)', 'rgba(255,255,255,0.28)']}
                            positions={[0, 0.5, 1]}
                        />
                    </Path>
                    <Path path={l.d} style="stroke" strokeWidth={1.5} color="#FFFFFF" opacity={0.6} />
                    {!!l.hl && <Path path={l.hl} style="stroke" strokeWidth={3} strokeCap="round" color="#FFFFFF" opacity={0.85} />}
                </>
            );
        }
        case 'stroke':
            return <Path path={l.d} style="stroke" strokeWidth={l.w} strokeCap="round" color={l.color} opacity={l.opacity ?? 1} />;
        case 'fill':
            return <Path path={l.d} color={l.color} />;
        case 'rect':
            return <RoundedRect x={l.x} y={l.y} width={l.w} height={l.h} r={l.r} color={l.color} />;
        case 'dot':
            return <Circle cx={l.x} cy={l.y} r={l.r} color={l.color} />;
        case 'lamp': {
            const r = l.r ?? 4;
            return (
                <>
                    <Circle cx={l.x} cy={l.y} r={r + 3} color="#FFF1B8" opacity={0.35} />
                    <Circle cx={l.x} cy={l.y} r={r} color="#FFF6D2" />
                </>
            );
        }
        case 'glow':
            return <Oval x={l.cx - l.rx} y={l.cy - l.ry} width={l.rx * 2} height={l.ry * 2} color={color} opacity={0.5} />;
    }
}

const KNOBS = Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5);

function Wheel({ w, squeeze, spin }: { w: CarWheel; squeeze: number; spin: SharedValue<{ rotate: number }[]> }) {
    const hub = w.r * 0.46;
    const bolt = Math.max(hub * 0.2, 1.1);
    return (
        <Group transform={[{ translateX: w.cx }, { scaleX: 1 / squeeze }, { translateX: -w.cx }]}>
            {w.knob && KNOBS.map((a) => (
                <Group key={a} origin={vec(w.cx, w.cy)} transform={[{ rotate: a }]}>
                    <RoundedRect x={w.cx - 2.4} y={w.cy - w.r - 2} width={4.8} height={5} r={2} color="#3A3A46" />
                </Group>
            ))}
            <Circle cx={w.cx} cy={w.cy} r={w.r}>
                <RadialGradient c={vec(w.cx - w.r * 0.2, w.cy - w.r * 0.3)} r={w.r * 1.5} colors={['#555562', '#23232C']} />
            </Circle>
            <Circle cx={w.cx} cy={w.cy} r={hub} color={w.hub ?? '#EDEDF2'} />
            <Group origin={vec(w.cx, w.cy)} transform={spin}>
                <Circle cx={w.cx + hub * 0.5} cy={w.cy} r={bolt} color="#3A3A46" opacity={0.55} />
                <Circle cx={w.cx - hub * 0.5} cy={w.cy} r={bolt} color="#3A3A46" opacity={0.55} />
            </Group>
            <Group origin={vec(w.cx - w.r * 0.34, w.cy - w.r * 0.46)} transform={[{ rotate: -0.49 }]}>
                <Oval x={w.cx - w.r * 0.64} y={w.cy - w.r * 0.62} width={w.r * 0.6} height={w.r * 0.32} color="#FFFFFF" opacity={0.16} />
            </Group>
        </Group>
    );
}

/**
 * 레벨마다 다른 차. 체키는 차체 뒤에 앉고, 쿠페부터는 유리 돔 안에 탄다.
 * driver 를 빼면 빈 차, locked 면 아직 못 받은 회색 차로 그린다.
 */
export default function Kart({
    driver,
    level = 1,
    width = 150,
    body,
    delay = 0,
    still = false,
    locked = false,
    style,
}: {
    driver?: SupervisorConfig | null;
    /** VehicleLevel 1~10 */
    level?: number;
    width?: number;
    /** 차체 색. 비우면 내 차는 고른 색, 그 밖엔 그 레벨의 기본 색 */
    body?: string;
    delay?: number;
    still?: boolean;
    locked?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const spec = CAR_SPECS[clampLevel(level)];
    // 감독관이 탄 차는 내 차다. 다른 레이서는 body 를 따로 넘긴다
    const mine = useMyVehicleColor(!!driver && body == null);
    const color = locked ? LOCKED_BODY : body ?? (driver ? mine : undefined) ?? spec.color;
    const stay = still || locked;
    const k = width / W;
    const K = spec.squeeze;

    const spin = useSharedValue(0);
    const bump = useSharedValue(0);

    useEffect(() => {
        if (stay) return;
        spin.value = withRepeat(withTiming(1, { duration: 420, easing: Easing.linear }), -1, false);
        bump.value = withDelay(
            delay,
            withRepeat(
                withSequence(
                    withTiming(-1.6, { duration: 180, easing: Easing.out(Easing.quad) }),
                    withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }),
                    withTiming(0, { duration: 260 }),
                ),
                -1,
                false,
            ),
        );
    }, [stay, spin, bump, delay]);

    const wheelSpin = useDerivedValue(() => [{ rotate: spin.value * Math.PI * 2 }]);
    const bodyLift = useDerivedValue(() => [{ translateY: bump.value }]);
    const driverLift = useAnimatedStyle(() => ({ transform: [{ translateY: bump.value * k }] }));

    const seat = useMemo(() => {
        const { x, y, s } = spec.head;
        const inner = s * 0.86;
        const cx = 104 + (x + s / 2 - 104) * K;
        const bottom = y + 0.7 * HEAD_ASPECT * (s - inner) + HEAD_ASPECT * inner;
        const size = (inner / BODY_RATIO) * k;
        return { size, left: (cx - LEFT) * k - size / 2, top: (bottom + TOP) * k - BODY_BOTTOM * size };
    }, [spec, K, k]);

    const placed = [{ scale: k }, { translateX: -LEFT }, { translateY: TOP }];
    const squeezed = [{ translateX: 104 }, { scaleX: K }, { translateX: -104 }];
    const canvasStyle = { width, height: H * k };

    return (
        <View style={[canvasStyle, style]}>
            {!!spec.back && (
                <Canvas style={StyleSheet.flatten([styles.layer, canvasStyle])}>
                    <Group transform={placed}>
                        <Group transform={squeezed}>
                            {spec.back.map((l, i) => <Layer key={i} l={l} color={color} />)}
                            {spec.backWheels?.map((w) => <Wheel key={w.cx} w={w} squeeze={K} spin={wheelSpin} />)}
                        </Group>
                    </Group>
                </Canvas>
            )}

            {!!driver && !locked && (
                <Animated.View style={[styles.layer, { left: seat.left, top: seat.top }, driverLift]}>
                    <Supervisor config={driver} size={seat.size} mood="happy" glow={0.4} interactive={false} still={stay} />
                </Animated.View>
            )}

            <Canvas style={StyleSheet.flatten([styles.layer, canvasStyle])}>
                <Group transform={placed}>
                    <Group transform={squeezed}>
                        {!!spec.shadow && (
                            <Oval x={spec.shadow.x - spec.shadow.w} y={100.5} width={spec.shadow.w * 2} height={9} color="#2A1830" opacity={0.16}>
                                <Blur blur={2} />
                            </Oval>
                        )}
                        <Group transform={bodyLift}>
                            {spec.layers.map((l, i) => <Layer key={i} l={l} color={color} />)}
                        </Group>
                        {spec.wheels.map((w) => <Wheel key={w.cx} w={w} squeeze={K} spin={wheelSpin} />)}
                    </Group>
                </Group>
            </Canvas>
        </View>
    );
}

const styles = StyleSheet.create({
    layer: { position: 'absolute', left: 0, top: 0 },
});
