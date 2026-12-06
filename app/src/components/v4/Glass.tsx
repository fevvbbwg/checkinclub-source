import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';

/** iOS 26 이상에서만 진짜 Liquid Glass. 한 번만 확인한다 */
const LIQUID = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * iOS 26 의 Liquid Glass. 지원되면 시스템 유리를 그대로 쓰고 —
 * 뒤 화면을 굴절시키고, 누르면 말랑하게 반응하고, 밝은 테두리가 빛을 따라 돈다 —
 * 지원 안 되는 기기에선 블러 + 흰 막 + 위쪽 반사 테두리로 비슷한 인상만 낸다.
 *
 * 유리는 '조작하는 것'에만 쓴다(네비 · 버튼 · 탭 · 시트). 카드 같은 내용물까지 유리로 덮으면
 * 무엇을 누르는지가 흐려지고, 한 화면에 수십 장이 깔려 무거워진다.
 */
export default function Glass({
    tint,
    clear = false,
    interactive = false,
    radius,
    style,
    children,
}: {
    /** 유리에 물드는 색 — 빨간 기본 버튼처럼 '눌러야 하는 것' */
    tint?: string;
    /** 더 투명한 유리. 빛(Aura) 위에 떠 있는 작은 버튼에 */
    clear?: boolean;
    /** 누르면 유리가 말랑하게 반응한다 (iOS 26) */
    interactive?: boolean;
    radius?: number;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}) {
    const shape = radius != null ? { borderRadius: radius } : null;

    if (LIQUID) {
        return (
            <GlassView
                glassEffectStyle={clear ? 'clear' : 'regular'}
                tintColor={tint}
                isInteractive={interactive}
                colorScheme="light"
                // 물든 유리는 바탕에도 같은 색을 깔아 둔다 — 진입 애니메이션 중에 물듦이 빠져도 색이 남는다
                style={[shape, styles.clip, tint ? { backgroundColor: withAlpha(tint, 0.88) } : null, style]}
            >
                {children}
            </GlassView>
        );
    }

    return (
        <View style={[shape, styles.clip, style]}>
            <BlurView intensity={clear ? 24 : 40} tint="light" style={StyleSheet.absoluteFill} />
            <View
                style={[
                    StyleSheet.absoluteFill,
                    shape,
                    { backgroundColor: tint ? withAlpha(tint, 0.82) : clear ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.72)' },
                ]}
            />
            {/* 위쪽 반사 테두리 — 유리 두께가 여기서 읽힌다 */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, styles.rim]} />
            {children}
        </View>
    );
}

function withAlpha(hex: string, a: number) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const hasLiquidGlass = LIQUID;

const styles = StyleSheet.create({
    clip: { overflow: 'hidden' },
    rim: {
        borderWidth: StyleSheet.hairlineWidth,
        borderTopWidth: 1,
        borderColor: 'rgba(255,255,255,0.9)',
        borderBottomColor: 'rgba(0,0,0,0.06)',
    },
});
