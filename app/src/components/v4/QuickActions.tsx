import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    FadeIn,
    FadeOut,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import Aura from './Aura';
import Press from './Press';
import Glass from './Glass';
import { Ease, S4, Spring, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface QuickAction {
    key: string;
    label: string;
    desc: string;
    icon: IconName;
    /** 아이콘 색 · 타일 바탕. 비우면 키에 맞는 기본 색을 쓴다 */
    color?: string;
    tint?: string;
    onPress: () => void;
}

// 기능마다 색 하나 — 코치 홈 바로가기와 같은 결
const TONE: Record<string, { icon: IconName; color: string; tint: string }> = {
    goal: { icon: 'leaf', color: '#16A085', tint: 'rgba(22,160,133,0.14)' },
    ai: { icon: 'sparkles', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)' },
    checkin: { icon: 'stats-chart', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)' },
};

const FAB = 64;

/**
 * 체크인 버튼을 길게 누르면 뜨는 바로가기 — Arc Search 의 Long Press Assistant.
 * 뒤 화면은 흐려지며 물러나고, 체크인 버튼에서 둥근 물결이 한 번 퍼지고,
 * 흰 카드들은 버튼 자리에서 아래부터 차례로 튀어나온다.
 */
export default function QuickActions({
    visible,
    actions,
    onClose,
}: {
    visible: boolean;
    actions: QuickAction[];
    onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const bottom = Math.max(insets.bottom - 6, 12);
    const reduced = useReducedMotion();

    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
            {visible && (
                <View style={StyleSheet.absoluteFill}>
                    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={StyleSheet.absoluteFill}>
                        <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, styles.dim]} />
                        <View style={styles.glow}>
                            <Aura height={520} fade={null} strength={1.4} />
                        </View>
                    </Animated.View>

                    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />

                    {!reduced && <Ripple bottom={bottom} />}

                    <View style={[styles.stack, { paddingBottom: bottom + FAB + 14 }]} pointerEvents="box-none">
                        {actions.map((a, i) => {
                            const tone = TONE[a.key];
                            const color = a.color ?? tone?.color ?? V4.red;
                            const tint = a.tint ?? tone?.tint ?? V4.redSoft;
                            return (
                                <Animated.View
                                    key={a.key}
                                    // 아래 항목이 먼저 — 버튼에서 위로 솟아오르는 순서
                                    entering={reduced ? FadeIn.duration(160) : popIn((actions.length - 1 - i) * 55)}
                                    exiting={FadeOut.duration(120)}
                                >
                                    <Press
                                        style={[styles.item, S4.float]}
                                        scale={0.96}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${a.label}, ${a.desc}`}
                                        onPress={() => {
                                            onClose();
                                            a.onPress();
                                        }}
                                    >
                                        <View style={[styles.icon, { backgroundColor: tint }]}>
                                            <Ionicons name={tone?.icon ?? a.icon} size={20} color={color} />
                                        </View>
                                        <View style={styles.flex}>
                                            <Text style={styles.label}>{a.label}</Text>
                                            <Text style={styles.desc}>{a.desc}</Text>
                                        </View>
                                    </Press>
                                </Animated.View>
                            );
                        })}
                    </View>

                    <Animated.View entering={FadeIn.duration(160)} style={[styles.fabWrap, { bottom }]}>
                        {/* 탭바의 체크 버튼이 그 자리에 그대로 남아 있는 것처럼 — 누르면 닫힌다 */}
                        <Press style={S4.red} scale={0.88} onPress={onClose} accessibilityLabel="바로가기 닫기">
                            <Glass tint={V4.red} interactive radius={FAB / 2} style={styles.fab}>
                                <Ionicons name="checkmark" size={28} color={V4.onRed} />
                            </Glass>
                        </Press>
                    </Animated.View>
                </View>
            )}
        </Modal>
    );
}

/** 체크 버튼에서 퍼지는 얇은 원 하나 — 메뉴가 어디서 나왔는지 보여 준다 */
function Ripple({ bottom }: { bottom: number }) {
    const p = useSharedValue(0);

    useEffect(() => {
        p.value = withTiming(1, { duration: 700, easing: Ease.out });
    }, [p]);

    const ring = useAnimatedStyle(() => ({
        opacity: 0.55 * (1 - p.value * 0.6),
        transform: [{ scale: 0.2 + p.value * 0.8 }],
    }));

    return (
        <View pointerEvents="none" style={[styles.rippleBox, { bottom: bottom + FAB / 2 - RING / 2 }]}>
            <Animated.View style={[styles.ring, ring]} />
        </View>
    );
}

const RING = 340;

function popIn(delay: number) {
    return () => {
        'worklet';
        return {
            initialValues: { opacity: 0, transform: [{ translateY: 40 }, { translateX: 40 }, { scale: 0.6 }] },
            animations: {
                opacity: withDelay(delay, withTiming(1, { duration: 160 })),
                transform: [
                    { translateY: withDelay(delay, withSpring(0, Spring.bouncy)) },
                    { translateX: withDelay(delay, withSpring(0, Spring.bouncy)) },
                    { scale: withDelay(delay, withSpring(1, Spring.bouncy)) },
                ],
            },
        };
    };
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    dim: { backgroundColor: 'rgba(255,255,255,0.35)' },
    // 머리의 빛을 뒤집어 바닥에 깐다 — 체크인 버튼 쪽에서 차오르는 것처럼
    glow: { position: 'absolute', left: 0, right: 0, bottom: -120, height: 520, transform: [{ rotate: '180deg' }] },
    stack: {
        position: 'absolute', left: 48, right: 16, bottom: 0,
        gap: 10,
    },
    item: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: V4.bg,
        borderRadius: 20, borderCurve: 'continuous',
        paddingVertical: 13, paddingLeft: 14, paddingRight: 18,
    },
    icon: {
        width: 42, height: 42, borderRadius: 14, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center',
    },
    label: { ...T.bodyB, fontSize: 15, color: V4.ink },
    desc: { ...T.small, color: V4.ink3, marginTop: 2 },
    fabWrap: { position: 'absolute', right: 16 },
    fab: { width: FAB, height: FAB, alignItems: 'center', justifyContent: 'center' },
    rippleBox: { position: 'absolute', right: 16 + FAB / 2 - RING / 2, width: RING, height: RING },
    ring: {
        width: RING, height: RING, borderRadius: RING / 2,
        borderWidth: 1, borderColor: V4.red,
    },
});
