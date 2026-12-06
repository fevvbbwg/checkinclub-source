import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Supervisor from '@components/supervisor/Supervisor';
import type { Mood } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import MorphText from '@components/v4/MorphText';
import { T, V4 } from '@/constants/v4';

/** 오늘 달성률에 따라 붙는 이름 */
export function chikiState(percent: number, total: number): { title: string; mood: Mood } {
    if (total === 0) return { title: '오늘은 쉬는 날', mood: 'idle' };
    if (percent >= 100) return { title: '오늘 완주!', mood: 'cheer' };
    if (percent >= 70) return { title: '기분 좋음', mood: 'happy' };
    if (percent > 0) return { title: '일어나는 중', mood: 'idle' };
    return { title: '잠자는 중', mood: 'sleepy' };
}

/**
 * 살아 있는 감독관. 오늘 달성률만큼 몸 안에 물결이 차오르고,
 * 끌면 고개와 눈이 따라오고, 톡 치면 웃으며 하트가 떠오른다. 다 채우면 제자리에서 깡충 뛴다.
 */
export default function LiveChiki({ done, total, size = 220, style }: {
    done: number;
    total: number;
    size?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const { supervisor } = useSupervisor();
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const { title, mood } = chikiState(percent, total);

    return (
        <View style={[styles.wrap, style]}>
            <Text style={styles.eyebrow}>오늘 달성률이 {supervisor.name} 안에 차올라요</Text>
            <Text style={styles.title}>{title}</Text>
            <Supervisor config={supervisor} size={size} mood={mood} alive fill={total > 0 ? done / total : 0} glow={percent / 100} style={styles.char} />
            <View style={styles.numRow}>
                <MorphText value={percent} style={styles.num} />
                <Text style={styles.unit}>%</Text>
                <Text style={styles.of}>  {done} / {total}</Text>
            </View>
            <Text style={styles.hint}>눌러 보세요. 끌면 눈이 따라와요</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignItems: 'center' },
    eyebrow: { ...T.small, color: V4.ink3, alignSelf: 'flex-start' },
    title: { ...T.title, color: V4.ink, alignSelf: 'flex-start', marginTop: 4 },
    char: { marginTop: 4 },
    numRow: { flexDirection: 'row', alignItems: 'baseline' },
    num: { ...T.num, color: V4.ink, fontVariant: ['tabular-nums'] },
    unit: { ...T.bodyB, color: V4.ink },
    of: { ...T.small, color: V4.ink3 },
    hint: { ...T.small, color: V4.ink3, marginTop: 6 },
});
