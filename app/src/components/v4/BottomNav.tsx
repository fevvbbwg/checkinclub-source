import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Glass from './Glass';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import QuickCheckInSheet from '@components/common/QuickCheckInSheet';
import Press, { haptic } from './Press';
import QuickActions from './QuickActions';
import { R4, S4, Spring, T, V4 } from '@/constants/v4';

export type NavTab = 'home' | 'crew' | 'checkin' | 'ai' | 'profile' | 'dashboard';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { key: NavTab; label: string; icon: IconName; iconOn: IconName; path: string }[] = [
    { key: 'home', label: '홈', icon: 'home-outline', iconOn: 'home', path: '/main/MainScreen' },
    { key: 'crew', label: '크루', icon: 'people-outline', iconOn: 'people', path: '/crew/FindCrewScreen' },
    { key: 'ai', label: 'AI 코치', icon: 'sparkles-outline', iconOn: 'sparkles', path: '/coach' },
    { key: 'profile', label: '프로필', icon: 'person-outline', iconOn: 'person', path: '/profile/ProfileScreen' },
];

const PAD = 6;

/**
 * 탭을 바꾸면 화면이 replace 되면서 네비도 새로 마운트된다.
 * 그래도 알약이 이전 칸에서 미끄러져 오도록 마지막 위치를 모듈에 기억해 둔다.
 */
let lastIndex = -1;

/** 바닥에서 떠 있는 캡슐 네비 + 오른쪽의 빨간 체크인 버튼. 체크인 버튼은 길게 누르면 바로가기가 열린다. */
export default function BottomNav({ currentTab }: { currentTab: NavTab }) {
    const insets = useSafeAreaInsets();
    const [quickVisible, setQuickVisible] = useState(false);
    const [actionsVisible, setActionsVisible] = useState(false);
    const [width, setWidth] = useState(0);
    const index = TABS.findIndex((t) => t.key === currentTab);
    const seg = width > 0 ? (width - PAD * 2) / TABS.length : 0;
    const x = useSharedValue(0);

    useEffect(() => {
        if (seg <= 0 || index < 0) return;
        const from = lastIndex >= 0 ? lastIndex : index;
        x.value = from * seg;
        x.value = withSpring(index * seg, Spring.bouncy);
        lastIndex = index;
    }, [index, seg, x]);

    const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

    const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

    return (
        <>
            <View
                style={[styles.wrap, { paddingBottom: Math.max(insets.bottom - 6, 12) }]}
                pointerEvents="box-none"
            >
                {/* 탭 바와 체크인 버튼 모두 Liquid Glass — 아래로 지나가는 화면이 굴절돼 비친다 */}
                <Glass interactive radius={R4.full} style={[styles.capsule, S4.float]}>
                    <View style={styles.capsuleInner} onLayout={onLayout}>
                        {seg > 0 && index >= 0 && (
                            <Animated.View pointerEvents="none" style={[styles.pill, { width: seg }, pill]} />
                        )}

                        {TABS.map((tab, i) => {
                            const on = i === index;
                            return (
                                <Press
                                    key={tab.key}
                                    style={styles.tab}
                                    scale={0.86}
                                    haptic="select"
                                    onPress={() => { if (!on) router.replace(tab.path as any); }}
                                >
                                    <Ionicons name={on ? tab.iconOn : tab.icon} size={21} color={on ? V4.red : V4.ink3} />
                                    <Text style={[styles.label, { color: on ? V4.red : V4.ink3 }]}>{tab.label}</Text>
                                </Press>
                            );
                        })}
                    </View>
                </Glass>

                <Press
                    style={[styles.fabWrap, S4.red]}
                    scale={0.88}
                    haptic="medium"
                    onPress={() => setQuickVisible(true)}
                    onLongPress={() => {
                        haptic('medium');
                        setActionsVisible(true);
                    }}
                    delayLongPress={320}
                >
                    <Glass tint={V4.red} interactive radius={H / 2} style={styles.fab}>
                        <Ionicons name="checkmark" size={28} color={V4.onRed} />
                    </Glass>
                </Press>
            </View>

            <QuickCheckInSheet visible={quickVisible} onClose={() => setQuickVisible(false)} />
            <QuickActions
                visible={actionsVisible}
                onClose={() => setActionsVisible(false)}
                actions={[
                    { key: 'goal', label: '새 목표 만들기', desc: 'AI가 루틴까지 짜 드려요', icon: 'flag-outline', onPress: () => router.push('/goal/create/CreateGoalScreen' as any) },
                    { key: 'ai', label: 'AI 코치에게 묻기', desc: '지금 고민을 바로 털어놓기', icon: 'sparkles-outline', onPress: () => router.push('/aiChat/AIChattingScreen' as any) },
                    { key: 'checkin', label: '빠른 체크인', desc: '오늘 할 일 바로 인증', icon: 'checkmark-circle-outline', onPress: () => setQuickVisible(true) },
                ]}
            />
        </>
    );
}

const H = 64;

const styles = StyleSheet.create({
    wrap: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingHorizontal: 16, zIndex: 30,
    },
    capsule: { flex: 1, height: H, borderRadius: R4.full },
    capsuleInner: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: PAD, backgroundColor: V4.bg },
    pill: {
        position: 'absolute', top: PAD, bottom: PAD, left: PAD,
        borderRadius: R4.full, backgroundColor: 'rgba(240,40,60,0.12)',
    },
    tab: { flex: 1, height: H - PAD * 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
    label: { ...T.caption, fontSize: 11 },
    fabWrap: { width: H, height: H, borderRadius: H / 2 },
    fab: { width: H, height: H, alignItems: 'center', justifyContent: 'center' },
});
