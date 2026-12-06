import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Glass from './Glass';
import Press from './Press';
import { R4, T, V4 } from '@/constants/v4';

/**
 * 필터 칩 — 유리 알약. 고른 칩만 먹색이 물든 유리가 되고 글자가 하얘진다.
 * 가로로 흐르는 줄에 여러 개가 놓이므로 평소엔 투명한 유리로 가볍게 둔다.
 */
export default function Chip({
    label,
    count,
    active,
    onPress,
    style,
}: {
    label: string;
    /** 이름 옆에 붙는 작은 숫자 — 항목 개수 */
    count?: number;
    active: boolean;
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <Press scale={0.92} haptic="select" onPress={onPress} style={style}>
            <Glass tint={active ? V4.ink : undefined} interactive radius={R4.full} style={styles.chip}>
                {/* 유리 물듦은 애니메이션 중인 부모 안에서 가끔 빠진다 — 고른 칩은 먹색 면을 직접 깔아 둔다 */}
                {active && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fillOn]} />}
                <Text style={[styles.text, active && styles.textOn]} numberOfLines={1}>
                    {label}
                    {count != null && <Text style={[styles.count, active && styles.countOn]}>{`  ${count}`}</Text>}
                </Text>
            </Glass>
        </Press>
    );
}

const styles = StyleSheet.create({
    chip: { paddingHorizontal: 16, paddingVertical: 9, maxWidth: 220 },
    fillOn: { backgroundColor: V4.ink, opacity: 0.9, borderRadius: R4.full },
    text: { ...T.small, color: V4.ink2 },
    textOn: { fontFamily: 'WantedSans-SemiBold', color: V4.bg },
    count: { ...T.caption, color: V4.ink4 },
    countOn: { color: 'rgba(255,255,255,0.7)' },
});
