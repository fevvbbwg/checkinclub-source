import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

/**
 * 하나만 고르는 선택지. 흰 카드 오른쪽에 빈 동그라미, 고르면 카드가 연한 빨강으로 물들고
 * 동그라미가 빨갛게 채워진다. 설문 · 못 한 이유 · 재설계 이유가 같은 모양을 쓴다.
 */
export default function ChoiceCard({ label, selected, onPress, compact, disabled, soft }: {
    label: string;
    selected: boolean;
    onPress: () => void;
    compact?: boolean;
    disabled?: boolean;
    /** 흰 시트 위에 놓일 때 — 회색 면으로 */
    soft?: boolean;
}) {
    return (
        <Press
            scale={0.98}
            haptic="select"
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.card, compact && styles.compact, soft && styles.soft, selected && styles.on]}
        >
            <Text style={styles.label}>{label}</Text>
            <View style={[styles.ring, selected && styles.ringOn]}>
                {selected && <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={styles.fill} />}
            </View>
        </Press>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        minHeight: 64, paddingHorizontal: 20,
        backgroundColor: V4.bg, borderRadius: R4.card - 4, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
    },
    compact: { minHeight: 56 },
    soft: { backgroundColor: V4.surface },
    on: { backgroundColor: V4.redSoft, borderColor: V4.red },
    label: { flex: 1, ...T.bodyB, fontSize: 15, color: V4.ink },
    ring: {
        width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center',
    },
    ringOn: { borderColor: V4.red, backgroundColor: V4.redTint },
    fill: { width: 22, height: 22, borderRadius: 11, backgroundColor: V4.red },
});
