import React, { useEffect, useMemo, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import {
    Blur,
    Canvas,
    Circle,
    CornerPathEffect,
    Fill,
    FractalNoise,
    Group,
    ImageShader,
    Line,
    LinearGradient,
    Oval,
    Path,
    PathOp,
    RadialGradient,
    Shader,
    Skia,
    SkPath,
    vec,
} from '@shopify/react-native-skia';
import {
    cancelAnimation,
    Easing,
    runOnJS,
    useDerivedValue,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { haptic } from '@components/v4/Press';
import { SHAPES, ShapeDef } from './shapes';
import { INFLATE, MATERIAL, bakeHeight, rgb } from './inflate';
import { shadeOf } from './config';
import type { Mood, SupervisorConfig } from './config';

const BOX = 200;
const INK = '#26262B';
const CHECK_RED = '#E84A55';

function mix(hex: string, to: string, t: number) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
const lighten = (c: string, t: number) => mix(c, '#FFFFFF', t);

// 살아 있는 모드 — 몸 안에 차오르는 물결 두 겹과 쓰다듬으면 떠오르는 하트
const WAVE_A = Skia.Path.MakeFromSVGString('M-200 0q25-14 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0V220H-200z')!;
const WAVE_B = Skia.Path.MakeFromSVGString('M-200 6q25 12 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0V220H-200z')!;
const HEART = Skia.Path.MakeFromSVGString('M0 3C-1.5-1-7-1.2-7 3.2-7 6.6-2.6 9.4 0 11.4 2.6 9.4 7 6.6 7 3.2 7-1.2 1.5-1 0 3Z')!;
const HEARTS = [{ x: 78, d: 0 }, { x: 118, d: 0.07 }, { x: 96, d: 0.14 }, { x: 132, d: 0.21 }, { x: 70, d: 0.28 }];
const darken = (c: string, t: number) => mix(c, '#000000', t);

/** 같은 감독관은 매번 같은 털 모양이어야 한다 — 시드 고정 난수 */
function rng(seed: number) {
    let s = seed;
    return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
}

/** 몸통 + 귀 같은 덧붙임을 한 덩어리 패스로 */
function buildShape(def: ShapeDef): SkPath {
    let path = Skia.Path.MakeFromSVGString(def.path)!;
    for (const part of def.parts ?? []) {
        const extra = Skia.Path.MakeFromSVGString(part);
        if (!extra) continue;
        path = Skia.Path.MakeFromOp(path, extra, PathOp.Union) ?? path;
    }
    return path;
}

/**
 * 털. 실루엣 둘레를 따라 짧은 털 가닥을 바깥으로 세운다.
 * 가닥 하나하나를 그리지 않고 밝기 세 단계 묶음의 패스로 합쳐 그린다.
 */
function useFur(path: SkPath, key: string, fluff: number) {
    return useMemo(() => {
        const light = Skia.PathBuilder.Make();
        const mid = Skia.PathBuilder.Make();
        const dark = Skia.PathBuilder.Make();
        const built = () => ({ light: light.build(), mid: mid.build(), dark: dark.build() });
        if (!path || fluff <= 0) return built();
        const it = Skia.ContourMeasureIter(path, true, 1);
        const r = rng(key.length * 31 + 7);
        // 길면 성게가 된다. 짧고 촘촘하게 — 실루엣만 보송하게 흐트러뜨린다
        const len = 3 + fluff * 5.5;
        let contour = it.next();
        while (contour) {
            const total = contour.length();
            const n = Math.floor(total / 1.6);
            // 합친 패스는 감긴 방향이 제각각이다 — 법선이 안쪽을 보면 뒤집는다
            const [p0, t0] = contour.getPosTan(total * 0.25);
            const flip = path.contains(p0.x + t0.y * 3, p0.y - t0.x * 3) ? -1 : 1;
            for (let i = 0; i < n; i++) {
                const [p, t] = contour.getPosTan((i / n) * total + r() * 2);
                const nx = t.y * flip;
                const ny = -t.x * flip;
                const l = len * (0.6 + r() * 0.7);
                const tilt = (r() - 0.5) * 1.4;
                const k = r();
                const target = k > 0.66 ? light : k > 0.33 ? mid : dark;
                target.moveTo(p.x - nx * 4, p.y - ny * 4);
                target.lineTo(p.x + (nx + t.x * tilt) * l, p.y + (ny + t.y * tilt) * l);
            }
            contour = it.next();
        }
        return built();
    }, [path, key, fluff]);
}

/** 질감별 몸통 그라디언트. 입체(clay)는 명암 폭을 가장 넓게 잡아 덩어리감을 만든다 */
function bodyGradient(texture: SupervisorConfig['texture'], c: string) {
    if (texture === 'jelly') return { colors: [lighten(c, 0.3), c, darken(c, 0.16)], pos: [0, 0.5, 1], r: 160 };
    if (texture === 'clay') return { colors: [lighten(c, 0.22), lighten(c, 0.04), darken(c, 0.08), darken(c, 0.26)], pos: [0, 0.32, 0.7, 1], r: 170 };
    return { colors: [lighten(c, 0.1), c, darken(c, 0.12)], pos: [0, 0.5, 1], r: 175 };
}

export default function Supervisor({
    config,
    mood = 'idle',
    size = 120,
    fluff = 0.5,
    glow = 0.3,
    interactive = true,
    still = false,
    alive = false,
    fill,
    style,
}: {
    config: SupervisorConfig;
    mood?: Mood;
    size?: number;
    /** 털 길이 0~1 — 연속 기록이 쌓일수록 길어진다 */
    fluff?: number;
    /** 볼 홍조 · 더듬이 빛 0~1 */
    glow?: number;
    interactive?: boolean;
    /** 목록 속 작은 미리보기 — 숨쉬기 · 깜빡임 · 두리번을 끄고 정지 화면만 그린다 */
    still?: boolean;
    /** 켜면 눈이 끄는 쪽을 따라보고, 톡 치면 하트가 떠오르며 웃는다. 기본은 꺼짐 */
    alive?: boolean;
    /** 0~1. 주면 그만큼 몸 안에 물결이 차오른다 — 오늘 달성률 */
    fill?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const [petting, setPetting] = useState(false);
    const shape = SHAPES[config.shape] ?? SHAPES.round;
    const body = config.color || '#EFE8DF';
    // 어두운 몸에선 검은 눈이 묻힌다 — 밝기를 보고 눈 · 입 색을 뒤집는다
    const lum = (() => {
        const n = parseInt(body.slice(1), 16);
        return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    })();
    const ink = lum < 0.4 ? '#F4F1EC' : INK;
    const tint = shadeOf(body) ?? darken(body, 0.3);
    const texture = config.texture;
    const fur = texture === 'fur';
    const sleepy = mood === 'sleepy';
    const happy = mood === 'happy' || mood === 'cheer' || petting;
    const grad = bodyGradient(texture, body);

    const skPath = useMemo(() => buildShape(shape), [shape]);
    const strands = useFur(skPath, config.shape, fur ? fluff : 0);
    const heightMap = useMemo(() => bakeHeight(skPath), [skPath]);
    const mat = MATERIAL[texture] ?? MATERIAL.clay;
    const baseRgb = useMemo(() => rgb(body), [body]);
    const shadeRgb = useMemo(() => rgb(shadeOf(body) ?? darken(body, 0.35)), [body]);

    // ── 움직임 ──
    const breath = useSharedValue(0);
    const blink = useSharedValue(1);
    const hop = useSharedValue(0);
    const squash = useSharedValue(0);
    // 고개 — 혼자 둘러보는 값과 손가락으로 끄는 값을 더한다
    const look = useSharedValue(0);
    const dragX = useSharedValue(0);
    const dragY = useSharedValue(0);
    const level = useSharedValue(fill ?? 0);
    const wave = useSharedValue(0);
    const hearts = useSharedValue(0);
    const hasFill = fill != null;

    // 달성률이 바뀌면 물이 출렁이며 그 높이로 차오른다
    useEffect(() => {
        if (fill == null) return;
        const to = Math.max(0, Math.min(1, fill));
        level.value = reduced || still ? to : withSpring(to, { damping: 14, stiffness: 70 });
    }, [fill, reduced, still, level]);

    useEffect(() => {
        if (!hasFill || still || reduced) return;
        wave.value = 0;
        wave.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1, false);
        return () => cancelAnimation(wave);
    }, [hasFill, still, reduced, wave]);

    useEffect(() => {
        if (!petting) return;
        const t = setTimeout(() => setPetting(false), 900);
        return () => clearTimeout(t);
    }, [petting]);

    useEffect(() => {
        if (still) return;
        breath.value = withRepeat(
            withTiming(1, { duration: sleepy ? 3200 : 2200, easing: Easing.inOut(Easing.sin) }),
            -1,
            true,
        );
    }, [breath, sleepy, still]);

    // 깜빡임 — 일정하면 기계 같다. 3~5초 사이에서 가끔 두 번 연달아
    useEffect(() => {
        if (sleepy || still) return;
        let alive = true;
        let timer: ReturnType<typeof setTimeout>;
        const loop = () => {
            if (!alive) return;
            const twice = Math.random() < 0.25;
            blink.value = twice
                ? withSequence(withTiming(0.1, { duration: 70 }), withTiming(1, { duration: 90 }), withTiming(0.1, { duration: 70 }), withTiming(1, { duration: 110 }))
                : withSequence(withTiming(0.1, { duration: 80 }), withTiming(1, { duration: 120 }));
            timer = setTimeout(loop, 2800 + Math.random() * 2400);
        };
        timer = setTimeout(loop, 1200);
        return () => { alive = false; clearTimeout(timer); };
    }, [blink, sleepy, still]);

    // 가만히 있을 때도 가끔 고개를 돌려 옆을 본다
    useEffect(() => {
        if (sleepy || still) { look.value = withTiming(0); return; }
        let alive = true;
        let timer: ReturnType<typeof setTimeout>;
        const loop = () => {
            if (!alive) return;
            const to = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.4);
            look.value = withSequence(withSpring(to, { damping: 14, stiffness: 90 }), withDelay(1100, withSpring(0, { damping: 16, stiffness: 80 })));
            timer = setTimeout(loop, 4200 + Math.random() * 3000);
        };
        timer = setTimeout(loop, 2400);
        return () => { alive = false; clearTimeout(timer); };
    }, [look, sleepy, still]);

    const jump = (height: number) => {
        'worklet';
        squash.value = withSequence(withTiming(1, { duration: 90 }), withSpring(0, { damping: 9, stiffness: 260 }));
        hop.value = withSequence(
            withDelay(70, withTiming(height, { duration: 220, easing: Easing.out(Easing.quad) })),
            withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }),
        );
    };

    // 신나면 제자리에서 계속 깡충
    useEffect(() => {
        if (mood !== 'cheer' || still) return;
        jump(26);
        const t = setInterval(() => jump(22), 900);
        return () => clearInterval(t);
    }, [mood]);

    const yaw = useDerivedValue(() => Math.max(-1, Math.min(1, look.value + dragX.value)));
    const pitch = useDerivedValue(() => Math.max(-1, Math.min(1, dragY.value)));

    const bodyTransform = useDerivedValue(() => {
        const b = breath.value;
        const s = squash.value;
        const y = yaw.value;
        return [
            { translateY: -hop.value },
            { rotate: y * 0.05 },
            { scaleX: 1 + 0.012 * b + 0.1 * s - Math.abs(y) * 0.025 },
            { scaleY: (sleepy ? 0.97 : 1) + 0.024 * b - 0.12 * s },
        ];
    });

    // 얼굴은 몸보다 앞에 있으니 더 크게 움직이고, 돌아간 쪽으로 살짝 눌린다 — 회전으로 읽히는 핵심
    const faceTransform = useDerivedValue(() => [
        { translateX: yaw.value * 13 },
        { translateY: pitch.value * 8 },
        { scaleX: 1 - Math.abs(yaw.value) * 0.12 },
    ]);
    // 반사광은 빛을 따라 제자리에 남으니 몸이 도는 반대로 밀린다
    const shineTransform = useDerivedValue(() => [
        { translateX: -yaw.value * 7 },
        { translateY: -pitch.value * 5 },
    ]);
    const crownTransform = useDerivedValue(() => [
        { translateX: yaw.value * 9 },
        { translateY: pitch.value * 3 },
    ]);
    const eyeTransform = useDerivedValue(() => [{ scaleY: blink.value }]);
    // 살아 있는 모드에선 눈동자가 끄는 쪽으로 한 번 더 따라간다
    const pupilTransform = useDerivedValue(() => (alive ? [{ translateX: dragX.value * 5 }, { translateY: dragY.value * 4 }] : []));

    const bounds = useMemo(() => skPath.getBounds(), [skPath]);
    const fillTop = bounds.y + 6;
    const fillBottom = bounds.y + bounds.height;
    const waveA = useDerivedValue(() => [
        { translateX: wave.value * 100 },
        { translateY: fillBottom + 12 - level.value * (fillBottom - fillTop + 12) },
    ]);
    const waveB = useDerivedValue(() => [
        { translateX: -((wave.value * 1.45) % 1) * 100 },
        { translateY: fillBottom + 12 - level.value * (fillBottom - fillTop + 12) },
    ]);
    const heartOpacity = useDerivedValue(() => (hearts.value > 0 && hearts.value < 1 ? 1 : 0));

    // 고개를 돌리면 빛이 표면 위를 미끄러진다 — 몸은 돌고 조명은 제자리에 있으니까
    const uniforms = useDerivedValue(() => ({
        base: baseRgb,
        shade: shadeRgb,
        light: [-0.55 - yaw.value * 0.55, -0.75 - pitch.value * 0.45],
        spec: mat.spec,
        shin: mat.shin,
        rim: mat.rim,
        depth: mat.depth,
    }));

    const shadowTransform = useDerivedValue(() => {
        const k = 1 - hop.value / 80;
        return [{ translateX: -yaw.value * 4 }, { scaleX: k }, { scaleY: k }];
    });
    const shadowOpacity = useDerivedValue(() => 0.18 * (1 - hop.value / 60));

    const fy = shape.faceY;
    const ex = shape.half;
    const clay = texture === 'clay';

    const canvas = (
        <Canvas style={{ width: size, height: size }}>
            {/* 더듬이 · 고깔모자가 머리 위로 솟으니 위쪽을 비워 두고 조금 줄여 그린다 */}
            <Group transform={[{ scale: size / BOX }, { translateX: 14 }, { translateY: 26 }, { scale: 0.86 }]}>
                {/* 바닥 그림자 — 입체일수록 진하고 좁게 붙는다 */}
                <Group origin={vec(100, 190)} transform={shadowTransform} opacity={shadowOpacity}>
                    <Oval x={46} y={182} width={108} height={14} color="#000000">
                        <Blur blur={clay ? 4 : 6} />
                    </Oval>
                    {clay && (
                        <Oval x={66} y={184} width={68} height={8} color="#000000" opacity={0.8}>
                            <Blur blur={2} />
                        </Oval>
                    )}
                </Group>

                <Group origin={vec(100, 186)} transform={bodyTransform}>
                    <Group transform={crownTransform}>
                        <Antenna top={shape.top} color={mix(body, tint, 0.55)} glow={happy ? 1 : glow} />
                    </Group>

                    {/* 몸 아래 가까운 그림자 — 바닥 그림자와 별개로, 몸이 땅에서 살짝 떠 있게 */}
                    <Group transform={[{ translateY: 7 }]} opacity={0.14}>
                        <Path path={skPath} color="#000000">
                            <Blur blur={9} />
                        </Path>
                    </Group>

                    {fur && (
                        <Group opacity={0.92}>
                            <Blur blur={1} />
                            <Path path={strands.dark} color={mix(body, tint, 0.35)} style="stroke" strokeWidth={3.4} strokeCap="round" />
                            <Path path={strands.mid} color={body} style="stroke" strokeWidth={3.4} strokeCap="round" />
                            <Path path={strands.light} color={lighten(body, 0.1)} style="stroke" strokeWidth={3} strokeCap="round" />
                        </Group>
                    )}

                    {/* 몸통 — 왼쪽 위에서 빛이 들어오는 둥근 면 */}
                    <Path path={skPath}>
                        {shape.corner > 0 && <CornerPathEffect r={shape.corner} />}
                        {heightMap ? (
                            <Shader source={INFLATE} uniforms={uniforms}>
                                <ImageShader image={heightMap} fit="fill" rect={{ x: 0, y: 0, width: 200, height: 200 }} />
                            </Shader>
                        ) : (
                            <RadialGradient c={vec(72, 70)} r={grad.r} colors={grad.colors} positions={grad.pos} />
                        )}
                    </Path>

                    <Group clip={skPath}>
                        {hasFill && (
                            <>
                                <Group transform={waveA} opacity={0.5}>
                                    <Path path={WAVE_A}>
                                        <LinearGradient start={vec(0, 0)} end={vec(0, 200)} colors={['#FF7A50', '#F5264A']} />
                                    </Path>
                                </Group>
                                <Group transform={waveB} opacity={0.85}>
                                    <Path path={WAVE_B}>
                                        <LinearGradient start={vec(0, 0)} end={vec(0, 200)} colors={['#FF7A50', '#F5264A']} />
                                    </Path>
                                </Group>
                            </>
                        )}
                        {fur && (
                            <Fill blendMode="softLight" opacity={0.35}>
                                <FractalNoise freqX={0.32} freqY={0.18} octaves={4} />
                            </Fill>
                        )}
                        {texture === 'jelly' && (
                            // 젤리는 속이 비치는 덩어리 — 바닥 쪽이 빛을 머금어 밝아진다
                            <Oval x={44} y={152} width={112} height={44} color={lighten(body, 0.4)} opacity={0.45}>
                                <Blur blur={14} />
                            </Oval>
                        )}
                        {clay && (
                            // 손으로 빚은 표면의 잔결
                            <Fill blendMode="softLight" opacity={0.14}>
                                <FractalNoise freqX={0.9} freqY={0.9} octaves={2} />
                            </Fill>
                        )}
                    </Group>

                    {/* 반사광 — 젤리는 또렷하게, 입체는 넓고 부드럽게, 털은 흐리게 */}
                    <Group transform={shineTransform}>
                        {fur && (
                            <Oval x={52} y={shape.top + 14} width={52} height={30} color="#FFFFFF" opacity={0.22}>
                                <Blur blur={12} />
                            </Oval>
                        )}
                        {texture === 'jelly' && (
                            <>
                                <Oval x={54} y={shape.top + 14} width={46} height={24} color="#FFFFFF" opacity={0.5}>
                                    <Blur blur={7} />
                                </Oval>
                                <Circle cx={66} cy={shape.top + 22} r={3} color="#FFFFFF" opacity={0.75} />
                            </>
                        )}
                        {clay && (
                            <Oval x={56} y={shape.top + 16} width={40} height={20} color="#FFFFFF" opacity={0.22}>
                                <Blur blur={8} />
                            </Oval>
                        )}
                    </Group>

                    {/* 얼굴 — 볼 · 눈 · 입 · 안경 · 나비넥타이가 한 덩어리로 돈다 */}
                    <Group origin={vec(100, fy)} transform={faceTransform}>
                        {happy && (
                            <>
                                <Oval x={100 - ex - 24} y={fy + 14} width={22} height={11} color="#F08A8A" opacity={0.18 + 0.12 * glow}>
                                    <Blur blur={5} />
                                </Oval>
                                <Oval x={100 + ex + 2} y={fy + 14} width={22} height={11} color="#F08A8A" opacity={0.18 + 0.12 * glow}>
                                    <Blur blur={5} />
                                </Oval>
                            </>
                        )}

                        {sleepy ? (
                            <>
                                <Path path={`M${100 - ex - 8} ${fy + 2} Q${100 - ex} ${fy + 8} ${100 - ex + 8} ${fy + 2}`} style="stroke" strokeWidth={3.2} strokeCap="round" color={ink} />
                                <Path path={`M${100 + ex - 8} ${fy + 2} Q${100 + ex} ${fy + 8} ${100 + ex + 8} ${fy + 2}`} style="stroke" strokeWidth={3.2} strokeCap="round" color={ink} />
                            </>
                        ) : happy ? (
                            <>
                                <Path path={`M${100 - ex - 8} ${fy + 4} Q${100 - ex} ${fy - 6} ${100 - ex + 8} ${fy + 4}`} style="stroke" strokeWidth={3.6} strokeCap="round" color={ink} />
                                <Path path={`M${100 + ex - 8} ${fy + 4} Q${100 + ex} ${fy - 6} ${100 + ex + 8} ${fy + 4}`} style="stroke" strokeWidth={3.6} strokeCap="round" color={ink} />
                            </>
                        ) : (
                            <Group origin={vec(100, fy)} transform={eyeTransform}>
                                <Group transform={pupilTransform}>
                                    <Eye cx={100 - ex} cy={fy} ink={ink} socket={clay ? mix(body, tint, 0.5) : null} />
                                    <Eye cx={100 + ex} cy={fy} ink={ink} socket={clay ? mix(body, tint, 0.5) : null} />
                                </Group>
                            </Group>
                        )}

                        {(config.face === 'mouth' || happy) && !sleepy && (
                            <Path
                                path={
                                    happy
                                        ? `M92 ${fy + 16} Q100 ${fy + 27} 108 ${fy + 16} Z`
                                        : `M93 ${fy + 17} Q100 ${fy + 23} 107 ${fy + 17}`
                                }
                                style={happy ? 'fill' : 'stroke'}
                                strokeWidth={3}
                                strokeCap="round"
                                color={ink}
                            />
                        )}
                        {sleepy && <Circle cx={100} cy={fy + 20} r={3} color={ink} opacity={0.75} />}

                        <FaceWear config={config} fy={fy} ex={ex} />
                    </Group>

                    <Group transform={crownTransform}>
                        <Hat hat={config.hat} top={shape.top} />
                    </Group>
                </Group>

                {alive && (
                    <Group opacity={heartOpacity}>
                        {HEARTS.map((h) => <Heart key={h.x} x={h.x} delay={h.d} p={hearts} top={shape.top} />)}
                    </Group>
                )}
            </Group>
        </Canvas>
    );

    // 목록 속 미리보기는 터치를 감싼 칸에 넘긴다 — 캔버스가 삼키면 칸이 안 눌린다
    if (!interactive) return <View style={style} pointerEvents="none">{canvas}</View>;

    // 끌면 고개가 손가락 쪽으로 돌아가고, 놓으면 스프링으로 돌아온다. 톡 치면 깡충
    const pan = Gesture.Pan()
        .onUpdate((e) => {
            dragX.value = Math.max(-1, Math.min(1, e.translationX / 70));
            dragY.value = Math.max(-1, Math.min(1, e.translationY / 70));
        })
        .onEnd(() => {
            dragX.value = withSpring(0, { damping: 9, stiffness: 160 });
            dragY.value = withSpring(0, { damping: 9, stiffness: 160 });
        });
    const tap = Gesture.Tap().onEnd(() => {
        runOnJS(haptic)('light');
        jump(30);
        if (alive) {
            hearts.value = 0;
            hearts.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) });
            scheduleOnRN(setPetting, true);
        }
    });

    return (
        <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
            <View style={style}>{canvas}</View>
        </GestureDetector>
    );
}

/** 쓰다듬으면 머리 위로 떠올랐다 사라지는 하트 하나 */
function Heart({ x, delay, p, top }: { x: number; delay: number; p: { value: number }; top: number }) {
    const transform = useDerivedValue(() => {
        const t = Math.max(0, Math.min(1, (p.value - delay) / (1 - delay)));
        return [{ translateX: x }, { translateY: top + 70 - t * 90 }, { scale: 0.6 + t * 0.7 }];
    });
    const opacity = useDerivedValue(() => {
        const t = Math.max(0, Math.min(1, (p.value - delay) / (1 - delay)));
        return t < 0.2 ? t * 5 : 1 - (t - 0.2) / 0.8;
    });
    return (
        <Group transform={transform} opacity={opacity}>
            <Path path={HEART} color={CHECK_RED} />
        </Group>
    );
}

function Eye({ cx, cy, ink, socket }: { cx: number; cy: number; ink: string; socket: string | null }) {
    return (
        <>
            {/* 입체 질감에선 눈이 살짝 파묻힌 자리가 보여야 박혀 있는 구슬이 된다 */}
            {socket && (
                <Oval x={cx - 9} y={cy - 11} width={18} height={22} color={socket} opacity={0.3}>
                    <Blur blur={3} />
                </Oval>
            )}
            {/* 구슬 아래로 지는 작은 그림자 — 박혀 있는 게 아니라 얹혀 있는 둥근 알 */}
            <Oval x={cx - 6} y={cy - 6} width={12} height={16} color="#000000" opacity={0.18}>
                <Blur blur={1.6} />
            </Oval>
            <Oval x={cx - 6} y={cy - 8} width={12} height={16}>
                <RadialGradient
                    c={vec(cx - 1.5, cy - 4)}
                    r={11}
                    colors={ink === INK ? ['#55555E', ink, '#000000'] : ['#FFFFFF', ink, '#CFC8BE']}
                    positions={[0, 0.55, 1]}
                />
            </Oval>
            <Circle cx={cx + 2} cy={cy - 3.6} r={2.3} color={ink === INK ? '#FFFFFF' : INK} opacity={ink === INK ? 0.95 : 0.3} />
            <Circle cx={cx - 2} cy={cy + 4} r={1} color="#FFFFFF" opacity={ink === INK ? 0.5 : 0} />
        </>
    );
}

/**
 * 시그니처 — 머리 위로 솟은 더듬이 끝의 체크 표시.
 * 기록이 좋을수록 체크가 빛난다.
 */
function Antenna({ top, color, glow }: { top: number; color: string; glow: number }) {
    // 줄기가 그대로 꺾여 체크가 된다 — 스티커처럼 얹은 아이콘이 아니라 몸의 일부
    const base = top + 8;
    const stalk = `M100 ${base} C99 ${top - 4} 97 ${top - 10} 96 ${top - 16}`;
    const check = `M96 ${top - 16} L102 ${top - 10} L114 ${top - 30}`;
    const all = `${stalk} L102 ${top - 10} L114 ${top - 30}`;
    return (
        <Group>
            {glow > 0.15 && (
                <Path path={all} style="stroke" strokeWidth={11} strokeCap="round" strokeJoin="round" color={CHECK_RED} opacity={0.22 * glow}>
                    <Blur blur={6} />
                </Path>
            )}
            {/* 관 — 어두운 바탕 위에 밝은 줄을 왼쪽 위로 비켜 얹어 둥근 단면으로 읽히게 */}
            <Path path={stalk} style="stroke" strokeWidth={5} strokeCap="round" color={color} />
            <Path path={stalk} style="stroke" strokeWidth={1.6} strokeCap="round" color="#FFFFFF" opacity={0.35} transform={[{ translateX: -0.9 }]} />
            <Path path={check} style="stroke" strokeWidth={5.6} strokeCap="round" strokeJoin="round" color={mix(CHECK_RED, '#000000', 0.18)} />
            <Path path={check} style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" color={CHECK_RED} transform={[{ translateX: -0.4 }, { translateY: -0.5 }]} />
            <Path path={check} style="stroke" strokeWidth={1.4} strokeCap="round" strokeJoin="round" color="#FFFFFF" opacity={0.55} transform={[{ translateX: -0.8 }, { translateY: -1.3 }]} />
            {/* 끝의 구슬 */}
            <Circle cx={114} cy={top - 30} r={4.2}>
                <RadialGradient c={vec(112.6, top - 31.6)} r={5} colors={['#FF8A92', CHECK_RED, mix(CHECK_RED, '#000000', 0.3)]} positions={[0, 0.5, 1]} />
            </Circle>
            <Circle cx={112.8} cy={top - 31.6} r={1.3} color="#FFFFFF" opacity={0.9} />
        </Group>
    );
}

function Hat({ hat, top }: { hat: SupervisorConfig['hat']; top: number }) {
    if (hat === 'beanie') {
        return (
            <Group>
                <Path path={`M60 ${top + 22} Q100 ${top - 36} 140 ${top + 22} Z`} color="#D8CBBB" />
                {/* 밴드는 머리 곡선을 따라 휘어야 얹힌 게 아니라 씌워진 걸로 보인다 */}
                <Path path={`M54 ${top + 22} Q100 ${top + 2} 146 ${top + 22} L146 ${top + 32} Q100 ${top + 14} 54 ${top + 32} Z`} color="#BFAF9C">
                    <CornerPathEffect r={5} />
                </Path>
                <Circle cx={100} cy={top - 12} r={8} color="#EFE8DF" />
            </Group>
        );
    }
    if (hat === 'party') {
        return (
            <Group>
                <Path path={`M80 ${top + 10} L100 ${top - 40} L120 ${top + 10} Z`} color="#C8BCDB">
                    <CornerPathEffect r={4} />
                </Path>
                <Line p1={vec(88, top - 6)} p2={vec(112, top - 2)} color="#FFFFFF" strokeWidth={3} opacity={0.7} />
                <Line p1={vec(84, top + 4)} p2={vec(116, top + 8)} color="#FFFFFF" strokeWidth={3} opacity={0.7} />
                <Circle cx={100} cy={top - 42} r={6} color="#E3B3A6" />
            </Group>
        );
    }
    if (hat === 'crown') {
        return (
            <Path
                path={`M74 ${top + 10} L70 ${top - 18} L86 ${top - 4} L100 ${top - 26} L114 ${top - 4} L130 ${top - 18} L126 ${top + 10} Z`}
                color="#E2C27A"
            >
                <CornerPathEffect r={3} />
            </Path>
        );
    }
    return null;
}

function FaceWear({ config, fy, ex }: { config: SupervisorConfig; fy: number; ex: number }) {
    return (
        <Group>
            {config.glasses === 'round' && (
                <Group>
                    <Circle cx={100 - ex} cy={fy} r={15} style="stroke" strokeWidth={3} color={INK} />
                    <Circle cx={100 + ex} cy={fy} r={15} style="stroke" strokeWidth={3} color={INK} />
                    <Line p1={vec(100 - ex + 15, fy - 2)} p2={vec(100 + ex - 15, fy - 2)} strokeWidth={3} color={INK} />
                </Group>
            )}
            {config.glasses === 'shades' && (
                <Group>
                    <Path path={`M${100 - ex - 17} ${fy - 10} L${100 - ex + 15} ${fy - 10} L${100 - ex + 12} ${fy + 10} L${100 - ex - 14} ${fy + 10} Z`} color={INK}>
                        <CornerPathEffect r={6} />
                    </Path>
                    <Path path={`M${100 + ex - 15} ${fy - 10} L${100 + ex + 17} ${fy - 10} L${100 + ex + 14} ${fy + 10} L${100 + ex - 12} ${fy + 10} Z`} color={INK}>
                        <CornerPathEffect r={6} />
                    </Path>
                    <Line p1={vec(100 - ex + 14, fy - 7)} p2={vec(100 + ex - 14, fy - 7)} strokeWidth={3} color={INK} />
                    <Line p1={vec(100 - ex - 8, fy - 5)} p2={vec(100 - ex - 2, fy - 5)} strokeWidth={2} color="#FFFFFF" opacity={0.6} />
                </Group>
            )}
            {config.bowTie && (
                <Group>
                    <Path path={`M100 ${fy + 46} L84 ${fy + 38} L84 ${fy + 56} Z`} color={CHECK_RED}>
                        <CornerPathEffect r={4} />
                    </Path>
                    <Path path={`M100 ${fy + 46} L116 ${fy + 38} L116 ${fy + 56} Z`} color={CHECK_RED}>
                        <CornerPathEffect r={4} />
                    </Path>
                    <Circle cx={100} cy={fy + 46} r={4.5} color={darken(CHECK_RED, 0.2)} />
                </Group>
            )}
        </Group>
    );
}
