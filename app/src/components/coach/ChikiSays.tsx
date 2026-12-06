import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Supervisor from '@components/supervisor/Supervisor';
import type { Mood } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

/** 체키가 말을 거는 말풍선 — 입력 화면 맨 위 */
export default function ChikiSays({ text, mood = 'idle', label }: { text: string; mood?: Mood; label?: string }) {
    const { supervisor } = useSupervisor();
    return (
        <View style={styles.row}>
            <Supervisor config={supervisor} size={52} mood={mood} interactive={false} />
            <View style={styles.bubble}>
                <Text style={styles.name}>{label ?? supervisor.name}</Text>
                <Text style={styles.text}>{text}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
    bubble: {
        flex: 1,
        backgroundColor: V4.surface,
        borderRadius: R4.md,
        borderCurve: 'continuous',
        borderBottomLeftRadius: 6,
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 2,
    },
    name: { ...T.caption, color: V4.ink3 },
    text: { ...T.body, color: V4.ink },
});
