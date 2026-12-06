import React from 'react';
import { Dimensions, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { router } from 'expo-router';
import AuthMark from './AuthMark';
import Aura from '@components/v4/Aura';
import IconButton from '@components/v4/IconButton';
import { T, V4 } from '@/constants/v4';

interface AuthScaffoldProps {
    /** 위쪽 바 가운데 작은 제목 */
    title?: string;
    /** 본문 맨 위 큰 제목. 비우면 title 을 쓴다 */
    heading?: string;
    subtitle?: string;
    showBack?: boolean;
    logoHero?: boolean;
    heroArt?: React.ReactNode;
    footer?: boolean;
    children: React.ReactNode;
}

const SW = Dimensions.get('window').width;

/**
 * 로그인 · 회원가입 · 계정 찾기의 공통 틀.
 * 첫 화면(logoHero)은 체크가 그어지는 배지와 그 둘레를 도는 점,
 * 나머지는 위쪽 바(뒤로 + 작은 제목) 아래 큰 제목과 오른쪽 배지 하나.
 */
export default function AuthScaffold({
    title,
    heading,
    subtitle,
    showBack,
    logoHero,
    heroArt,
    footer,
    children,
}: AuthScaffoldProps) {
    const insets = useSafeAreaInsets();
    const big = heading ?? title;

    return (
        <View style={styles.root}>
            <Aura height={insets.top + (logoHero ? 400 : 300)} />
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                {!logoHero && (
                    <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
                        <View style={styles.barSide}>
                            {showBack && <IconButton icon="chevron-back" onPress={() => router.back()} />}
                        </View>
                        <Text style={styles.barTitle} numberOfLines={1}>{title}</Text>
                        <View style={styles.barSide} />
                    </View>
                )}
                <ScrollView
                    contentContainerStyle={[styles.scroll, { paddingTop: logoHero ? insets.top + 28 : 12 }]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {logoHero ? (
                        <Animated.View entering={FadeInUp.springify().damping(18)} style={styles.hero}>
                            <AuthMark hero size={Math.min(SW * 0.5, 200)} />
                            <Text style={styles.wordmark}>
                                <Text style={{ color: V4.red }}>CheckIn</Text>Club
                            </Text>
                            {!!subtitle && <Text style={styles.heroSub}>{subtitle}</Text>}
                            {heroArt}
                        </Animated.View>
                    ) : (
                        <Animated.View entering={FadeInUp.springify().damping(18)} style={styles.head}>
                            <View style={styles.flex}>
                                {!!big && <Text style={styles.title}>{big}</Text>}
                                {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
                            </View>
                            <AuthMark size={64} />
                        </Animated.View>
                    )}

                    <Animated.View entering={FadeInDown.delay(120).springify().damping(18)}>
                        {children}
                    </Animated.View>

                    {footer ? <Text style={styles.footer}>© CheckInClub. All rights reserved.</Text> : null}
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },
    scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 48 },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 4, minHeight: 52 },
    barSide: { width: 56 },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, fontSize: 15, color: V4.ink },

    hero: { alignItems: 'center', marginTop: 16, marginBottom: 22 },
    wordmark: { ...T.hero, fontSize: 34, lineHeight: 42, letterSpacing: -1.4, color: V4.ink, marginTop: 14 },
    heroSub: { ...T.body, color: V4.ink2, textAlign: 'center', marginTop: 6 },

    head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14, marginBottom: 22 },
    title: { ...T.title, fontSize: 25, lineHeight: 33, color: V4.ink, marginTop: 6 },
    sub: { ...T.body, color: V4.ink2, marginTop: 8 },

    footer: { ...T.caption, color: V4.ink4, textAlign: 'center', marginTop: 28 },
});
