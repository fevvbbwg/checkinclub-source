import React from 'react';
import { Circle, Group, LinearGradient, Oval, Path, RadialGradient, RoundedRect, Transforms3d, vec } from '@shopify/react-native-skia';
import type { DerivedValue } from 'react-native-reanimated';
import { CAR_SPECS, clampLevel } from '@components/race/carShapes';

function mix(hex: string, to: string, t: number) {
    const a = parseInt(hex.slice(1, 7), 16);
    const b = parseInt(to.slice(1, 7), 16);
    const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

const BODY = 'M-74 22C-76 2-58-4-40-4L40-4C58-4 76 2 74 22 74 38 62 42 46 42L-46 42C-62 42-74 38-74 22Z';
const DOME = 'M-40 4C-40-34-20-44 0-44 20-44 40-34 40 4Z';
const CHECK = 'M-4-45L0-40 8-50';
const SHINE = 'M-28-16Q-24-30-12-36';
const FLAME_L = 'M-41 40L-27 40-34 64Z';
const FLAME_R = 'M27 40L41 40 34 64Z';

/**
 * 뒤에서 본 내 차. 차체 색은 지금 레벨의 차, 머리 색은 내 감독관의 몸 색이다.
 * 원점이 차 가운데라 바깥에서 위치 · 기울기만 넘겨 주면 된다.
 */
export default function RearKart({ level, head, transform, flame, lamp }: {
    level: number;
    head: string;
    transform: DerivedValue<Transforms3d>;
    /** 0~1 배기 불꽃 */
    flame: DerivedValue<number>;
    /** 0~1 미등 밝기 */
    lamp: DerivedValue<number>;
}) {
    const body = CAR_SPECS[clampLevel(level)].color;
    return (
        <Group transform={transform}>
            <Oval x={-78} y={43} width={156} height={18} color="#1E1028" opacity={0.26} />
            <RoundedRect x={-70} y={26} width={28} height={26} r={10} color="#2A2A34" />
            <RoundedRect x={42} y={26} width={28} height={26} r={10} color="#2A2A34" />
            <Group opacity={flame}>
                <Path path={FLAME_L} color="#FFB020" />
                <Path path={FLAME_R} color="#FFB020" />
            </Group>
            <Circle cx={0} cy={-20} r={20}>
                <RadialGradient c={vec(-6, -34)} r={30} colors={[mix(head, '#FFFFFF', 0.45), head, mix(head, '#000000', 0.15)]} />
            </Circle>
            <Path path={CHECK} style="stroke" strokeWidth={3.5} strokeCap="round" strokeJoin="round" color="#F5264A" />
            <Path path={DOME}>
                <LinearGradient start={vec(-34, -52)} end={vec(34, 0)} colors={['#FFFFFF80', '#DDF1FF1F', '#FFFFFF47']} />
            </Path>
            <Path path={DOME} style="stroke" strokeWidth={1.5} color="#FFFFFF" opacity={0.6} />
            <Path path={SHINE} style="stroke" strokeWidth={3} strokeCap="round" color="#FFFFFF" opacity={0.85} />
            <Path path={BODY}>
                <LinearGradient start={vec(0, -8)} end={vec(0, 40)} colors={[mix(body, '#FFFFFF', 0.35), body, mix(body, '#3A1030', 0.3)]} positions={[0, 0.5, 1]} />
            </Path>
            <Path path="M-54 4L54 4" style="stroke" strokeWidth={3.5} color="#FFFFFF" opacity={0.5} />
            {[-52, 52].map((x) => (
                <Group key={x}>
                    <Circle cx={x} cy={20} r={12} color="#FFD66B" opacity={0.3} />
                    <Circle cx={x} cy={20} r={7} color="#FFE8B0" />
                    <Circle cx={x} cy={20} r={7} color="#FFFFFF" opacity={lamp} />
                </Group>
            ))}
        </Group>
    );
}
