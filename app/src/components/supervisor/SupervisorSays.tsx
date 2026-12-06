import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Supervisor from './Supervisor';
import type { Mood } from './config';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

/**
 * 내 감독관이 한마디 하는 줄. 화면의 안내 문구를 감독관이 직접 말한다.
 * 문구가 바뀌면 말풍선이 새로 떠오른다.
 */
export default function SupervisorSays({
    title,
    subtitle,
    mood = 'idle',
    size = 76,
    style,
}: {
    title: string;
    subtitle?: string;
    mood?: Mood;
    size?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const { supervisor } = useSupervisor();
    return (
        <View style={[styles.row, style]}>
            <Supervisor config={supervisor} size={size} mood={mood} glow={0.5} />
            <Animated.View key={title} entering={FadeIn.duration(260)} style={styles.bubble}>
                <Text style={styles.name}>{supervisor.name}</Text>
                <Text style={styles.title}>{title}</Text>
                {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    bubble: {
        flex: 1, backgroundColor: V4.bg, borderRadius: R4.md, borderTopLeftRadius: 6,
        paddingHorizontal: 14, paddingVertical: 11,
        borderWidth: StyleSheet.hairlineWidth, borderColor: V4.line,
    },
    name: { ...T.caption, color: V4.red },
    title: { ...T.bodyB, color: V4.ink, marginTop: 2 },
    sub: { ...T.small, color: V4.ink3, marginTop: 2 },
});
