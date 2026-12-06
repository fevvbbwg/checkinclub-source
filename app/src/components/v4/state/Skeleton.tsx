import React, { createContext, useContext, useEffect } from 'react';
import { DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
    Easing,
    SharedValue,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Aura from '@components/v4/Aura';
import { L4, R4, S4, V4 } from '@/constants/v4';

/** 한 화면의 뼈대는 같은 박자로 숨 쉬어야 한다 — 맥박 하나를 나눠 쓴다 */
const Pulse = createContext<SharedValue<number> | null>(null);

function usePulse(off = false) {
    const reduced = useReducedMotion();
    const t = useSharedValue(0);
    useEffect(() => {
        if (reduced || off) return;
        t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true);
    }, [reduced, off, t]);
    return t;
}

/** 뼈대 묶음. 안의 블록들이 같은 맥박을 쓴다 */
export function SkeletonGroup({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
    const t = usePulse();
    return (
        <Pulse.Provider value={t}>
            <View style={style} accessibilityRole="progressbar" accessibilityLabel="불러오는 중">{children}</View>
        </Pulse.Provider>
    );
}

/** 회색 면 하나 */
export function SkeletonBlock({
    width = '100%',
    height = 14,
    radius = 8,
    style,
}: {
    width?: DimensionValue;
    height?: DimensionValue;
    radius?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const shared = useContext(Pulse);
    // 묶음 밖에서 혼자 쓰일 때만 제 맥박을 돌린다
    const own = usePulse(!!shared);
    const t = shared ?? own;
    const s = useAnimatedStyle(() => ({ opacity: 1 - 0.45 * t.value }));
    return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: V4.surface2 }, s, style]} />;
}

/** 글 몇 줄 — 마지막 줄은 짧게 */
export function SkeletonLines({ lines = 3, gap = 10, height = 10 }: { lines?: number; gap?: number; height?: number }) {
    return (
        <View style={{ gap }}>
            {Array.from({ length: lines }).map((_, i) => (
                <SkeletonBlock key={i} height={height} radius={height / 2} width={i === lines - 1 ? '78%' : i % 2 ? '86%' : '100%'} />
            ))}
        </View>
    );
}

/** 흰 카드 모양 뼈대 */
export function SkeletonCard({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
    return <View style={[styles.card, S4.card, style]}>{children}</View>;
}

/** 홈의 뼈대 — 제목 · 숫자 네 칸 · 바로가기 열 칸 · 목표 카드 · 글 카드 */
export function HomeSkeleton() {
    const insets = useSafeAreaInsets();
    return (
        <View style={styles.page}>
            <Aura height={360} />
            <SkeletonGroup style={[styles.body, { paddingTop: insets.top + 24 }]}>
                <SkeletonBlock width="38%" height={14} radius={7} />
                <SkeletonBlock width="70%" height={26} radius={10} style={styles.mt10} />
                <SkeletonBlock width="52%" height={26} radius={10} style={styles.mt8} />

                <View style={[styles.row, styles.mt20]}>
                    {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} height={74} radius={18} style={styles.flex} />)}
                </View>

                <SkeletonCard style={styles.mt14}>
                    {[0, 1].map((r) => (
                        <View key={r} style={[styles.row, r > 0 && styles.mt14]}>
                            {[0, 1, 2, 3, 4].map((c) => (
                                <View key={c} style={styles.shortcut}>
                                    <SkeletonBlock width={44} height={44} radius={15} />
                                    <SkeletonBlock width={36} height={8} radius={4} />
                                </View>
                            ))}
                        </View>
                    ))}
                </SkeletonCard>

                <SkeletonBlock height={220} radius={R4.card} style={styles.mt14} />

                <SkeletonCard style={styles.mt14}>
                    <SkeletonBlock width="36%" height={14} radius={7} style={styles.mb12} />
                    <SkeletonLines lines={3} />
                </SkeletonCard>
            </SkeletonGroup>
        </View>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: V4.page, overflow: 'hidden' },
    body: { paddingHorizontal: L4.pad },
    flex: { flex: 1 },
    row: { flexDirection: 'row', gap: 8 },
    card: { backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous', padding: 16 },
    shortcut: { flex: 1, alignItems: 'center', gap: 6 },
    mt8: { marginTop: 8 },
    mt10: { marginTop: 10 },
    mt14: { marginTop: 14 },
    mt20: { marginTop: 20 },
    mb12: { marginBottom: 12 },
});
