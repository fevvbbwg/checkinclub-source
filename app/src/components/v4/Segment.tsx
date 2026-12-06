import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Press from './Press';
import Glass from './Glass';
import { R4, S4, Spring, T, V4 } from '@/constants/v4';

const PAD = 4;

/**
 * 유리 홈에 흰 알약 하나. 알약은 칸을 건너 미끄러지면서 한 번 살짝 넘친다.
 * 넘칠 때 늘어나 보이도록 이동하는 동안만 가로로 조금 늘린다.
 */
export default function Segment({
    tabs,
    active,
    onChange,
    style,
}: {
    tabs: string[];
    active: number;
    onChange: (i: number) => void;
    style?: StyleProp<ViewStyle>;
}) {
    const [width, setWidth] = useState(0);
    const seg = width > 0 ? (width - PAD * 2) / tabs.length : 0;
    const x = useSharedValue(0);
    const stretch = useSharedValue(1);
    const first = React.useRef(true);

    useEffect(() => {
        if (seg <= 0) return;
        if (first.current) {
            x.value = active * seg;
            first.current = false;
            return;
        }
        x.value = withSpring(active * seg, Spring.bouncy);
        stretch.value = 1.12;
        stretch.value = withSpring(1, Spring.bouncy);
    }, [active, seg, x, stretch]);

    const pill = useAnimatedStyle(() => ({
        transform: [{ translateX: x.value }, { scaleX: stretch.value }],
    }));

    const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

    return (
        <Glass radius={R4.full} style={[styles.wrap, style]}>
            <View style={styles.inner} onLayout={onLayout}>
                {seg > 0 && (
                    <Animated.View pointerEvents="none" style={[styles.pill, S4.card, { width: seg }, pill]} />
                )}
                {tabs.map((t, i) => (
                    <Press
                        key={t}
                        style={styles.tab}
                        scale={0.92}
                        haptic="select"
                        onPress={() => onChange(i)}
                    >
                        <Text style={[styles.text, i === active && styles.textOn]} numberOfLines={1}>{t}</Text>
                    </Press>
                ))}
            </View>
        </Glass>
    );
}

const styles = StyleSheet.create({
    // 홈은 유리, 그 안을 흰 알약이 미끄러진다 — iOS 26 의 분할 컨트롤처럼
    wrap: { borderRadius: R4.full },
    inner: { flexDirection: 'row', padding: PAD },
    pill: {
        position: 'absolute',
        top: PAD,
        bottom: PAD,
        left: PAD,
        backgroundColor: V4.bg,
        borderRadius: R4.full,
    },
    tab: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
    text: { ...T.small, color: V4.ink3 },
    textOn: { fontFamily: 'WantedSans-SemiBold', color: V4.ink },
});
