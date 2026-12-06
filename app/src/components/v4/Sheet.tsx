import React, { useCallback, useEffect } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
    Extrapolation,
    interpolate,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { haptic } from './Press';
import { R4, Spring, V4 } from '@/constants/v4';

const { height: SH } = Dimensions.get('window');

/**
 * 바닥에서 스프링으로 올라오는 시트. 손잡이 쪽을 잡고 끌어내리면 닫힌다.
 * 뒤 화면은 시트가 올라온 만큼 흐려지고, 끌어내리는 만큼 다시 밝아진다 —
 * 시트와 배경이 따로 놀지 않고 손가락 하나에 같이 붙어 있다.
 *
 * children 은 함수로 받는다. 안쪽 닫기 버튼도 같은 퇴장 애니메이션을 타야 해서.
 */
export default function Sheet({
    visible,
    onClose,
    height = 0.82,
    children,
}: {
    visible: boolean;
    onClose: () => void;
    /** 화면 높이에 대한 비율 */
    height?: number;
    children: (close: () => void) => React.ReactNode;
}) {
    const insets = useSafeAreaInsets();
    const H = Math.round(SH * height);
    const y = useSharedValue(H);

    useEffect(() => {
        if (visible) {
            y.value = H;
            y.value = withSpring(0, Spring.bouncy);
        }
    }, [visible, H, y]);

    const close = useCallback(() => {
        y.value = withTiming(H, { duration: 220 }, (done) => {
            if (done) runOnJS(onClose)();
        });
    }, [H, onClose, y]);

    const drag = Gesture.Pan()
        .onUpdate((e) => {
            // 위로는 고무줄처럼 조금만 따라온다
            y.value = e.translationY > 0 ? e.translationY : e.translationY * 0.15;
        })
        .onEnd((e) => {
            if (e.translationY > H * 0.22 || e.velocityY > 900) {
                runOnJS(haptic)('light');
                y.value = withTiming(H, { duration: 200 }, (done) => {
                    if (done) runOnJS(onClose)();
                });
            } else {
                y.value = withSpring(0, Spring.bouncy);
            }
        });

    const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
    const backdropStyle = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [0, H], [1, 0], Extrapolation.CLAMP),
    }));

    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
            <GestureHandlerRootView style={styles.flex}>
                <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
                    <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, styles.dim]} />
                </Animated.View>
                <Pressable style={StyleSheet.absoluteFill} onPress={close} />

                <Animated.View
                    style={[
                        styles.sheet,
                        { height: H, paddingBottom: Math.max(insets.bottom, 16) },
                        sheetStyle,
                    ]}
                >
                    <GestureDetector gesture={drag}>
                        <View style={styles.grabArea}>
                            <View style={styles.grabber} />
                        </View>
                    </GestureDetector>
                    {children(close)}
                </Animated.View>
            </GestureHandlerRootView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1, justifyContent: 'flex-end' },
    dim: { backgroundColor: 'rgba(17,17,20,0.28)' },
    sheet: {
        backgroundColor: V4.bg,
        borderTopLeftRadius: R4.sheet,
        borderTopRightRadius: R4.sheet,
        paddingHorizontal: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
        elevation: 20,
    },
    // 손잡이 줄만 잡게 하면 너무 작다 — 위쪽 띠 전체가 손잡이다
    grabArea: { paddingTop: 10, paddingBottom: 12, alignItems: 'center' },
    grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: V4.surface2 },
});
