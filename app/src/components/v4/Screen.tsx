import React from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    Extrapolation,
    interpolate,
    SharedValue,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useSharedValue,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Aura from './Aura';
import Press from './Press';
import { L4, R4, T, V4 } from '@/constants/v4';
import IconButton from './IconButton';

const BAR = 52;

/** 화면 안쪽 요소가 스크롤 위치를 읽을 수 있게 — 스크롤해서 보일 때 나타나는 Reveal 이 쓴다 */
const ScrollCtx = React.createContext<{ y: SharedValue<number>; top: number } | null>(null);
export const useScreenScroll = () => React.useContext(ScrollCtx);

/**
 * v4 화면 껍데기 — 큰 제목이 스크롤을 따라 줄어들며 사라지고,
 * 그 자리를 위쪽 바의 작은 제목이 이어받는다 (Arc 의 Scroll Morph).
 * 위로 당기면 제목이 고무처럼 살짝 커지고, 머리의 빛은 스크롤보다 느리게 따라온다.
 */
export default function Screen({
    eyebrow,
    title,
    subtitle,
    showBack = false,
    onBack,
    showBell = false,
    right,
    aura = true,
    glow = false,
    refreshing,
    onRefresh,
    children,
}: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    showBack?: boolean;
    onBack?: () => void;
    showBell?: boolean;
    /** 위쪽 바 오른쪽 슬롯 */
    right?: React.ReactNode;
    aura?: boolean;
    /** 머리의 빛을 한 단계 밝힌다 — 오늘 몫을 다 끝냈을 때 */
    glow?: boolean;
    refreshing?: boolean;
    onRefresh?: () => void;
    children?: React.ReactNode;
}) {
    const insets = useSafeAreaInsets();
    const y = useSharedValue(0);
    const top = insets.top + BAR;

    const onScroll = useAnimatedScrollHandler((e) => {
        y.value = e.contentOffset.y;
    });

    const back = onBack ?? (() =>
        router.canGoBack() ? router.back() : router.replace('/main/MainScreen' as any));

    const heroStyle = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [0, 70], [1, 0], Extrapolation.CLAMP),
        transform: [
            { translateY: interpolate(y.value, [0, 70], [0, -10], Extrapolation.CLAMP) },
            { scale: interpolate(y.value, [-140, 0, 70], [1.08, 1, 0.94], Extrapolation.CLAMP) },
        ],
    }));

    const barBg = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [30, 80], [0, 1], Extrapolation.CLAMP),
    }));

    const barTitle = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [60, 96], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(y.value, [60, 96], [8, 0], Extrapolation.CLAMP) }],
    }));

    const auraStyle = useAnimatedStyle(() => ({
        transform: [
            { translateY: y.value > 0 ? -y.value * 0.45 : 0 },
            { scale: interpolate(y.value, [-160, 0], [1.25, 1], Extrapolation.CLAMP) },
        ],
    }));

    return (
        <View style={styles.root}>
            {aura && (
                <Animated.View style={[StyleSheet.absoluteFill, auraStyle]} pointerEvents="none">
                    <Aura height={top + 320} glow={glow} />
                </Animated.View>
            )}

            <Animated.ScrollView
                onScroll={onScroll}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                contentContainerStyle={[styles.scroll, { paddingTop: top }]}
                refreshControl={
                    onRefresh
                        ? <RefreshControl
                            refreshing={!!refreshing}
                            onRefresh={onRefresh}
                            tintColor={V4.red}
                            progressViewOffset={top}
                        />
                        : undefined
                }
            >
                {(!!title || !!eyebrow) && (
                    <Animated.View style={[styles.hero, heroStyle]}>
                        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
                        {!!title && <Text style={styles.title}>{title}</Text>}
                        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
                    </Animated.View>
                )}
                <ScrollCtx.Provider value={{ y, top }}>
                    <View style={styles.body}>{children}</View>
                </ScrollCtx.Provider>
            </Animated.ScrollView>

            <View style={[styles.bar, { height: top, paddingTop: insets.top }]} pointerEvents="box-none">
                <Animated.View style={[StyleSheet.absoluteFill, barBg]} pointerEvents="none">
                    <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
                    <View style={styles.barTint} />
                    <View style={styles.barLine} />
                </Animated.View>

                <View style={styles.side}>
                    {showBack && (
                        <IconButton icon="chevron-back" onPress={back} />
                    )}
                </View>

                <Animated.Text style={[styles.barTitle, barTitle]} numberOfLines={1}>
                    {title?.replace(/\n/g, ' ')}
                </Animated.Text>

                <View style={[styles.side, styles.sideRight]}>
                    {right}
                    {showBell && (
                        <IconButton icon="notifications-outline" onPress={() => router.push('/notification/NotificationScreen' as any)} />
                    )}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    scroll: { flexGrow: 1, paddingBottom: L4.scrollBottom },

    hero: { paddingHorizontal: L4.pad, paddingTop: 4, paddingBottom: 20, transformOrigin: 'left top' },
    eyebrow: { ...T.small, color: V4.ink3 },
    title: { ...T.hero, color: V4.ink, marginTop: 6 },
    subtitle: { ...T.body, color: V4.ink2, marginTop: 8 },

    body: { paddingHorizontal: L4.pad, gap: 14 },

    bar: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 12,
    },
    barTint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.72)' },
    barLine: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        height: StyleSheet.hairlineWidth, backgroundColor: V4.line,
    },
    side: { width: 96, flexDirection: 'row', alignItems: 'center', gap: 8 },
    sideRight: { justifyContent: 'flex-end' },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, color: V4.ink },
});
