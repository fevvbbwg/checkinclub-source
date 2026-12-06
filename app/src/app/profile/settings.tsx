import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

import Screen from '@components/v4/Screen';
import { rise, SettingRow, SettingsCard } from '@components/ui/profile/settings/SettingsKit';
import { T, V4 } from '@/constants/v4';

const ITEMS = [
    { title: '알림 설정', sub: '푸시 알림 관리', href: '/profile/notification-settings' },
    { title: '개인정보 설정', sub: '프라이버시 관리', href: '/profile/privacy-settings' },
    { title: '캘린더 연동', sub: 'Google 캘린더 연결 및 일정 등록', href: '/profile/calendar-settings' },
    { title: '계정 관리', sub: '계정 설정 및 연동', href: '/profile/account-settings' },
    { title: '앱 설정', sub: '앱 환경 설정', href: '/profile/app-settings' },
] as const;

export default function SettingsScreen() {
    const router = useRouter();
    const version = Constants.expoConfig?.version ?? '1.0.0';

    return (
        <Screen showBack title="설정">
            <Animated.View entering={rise(0)}>
                <SettingsCard>
                    {ITEMS.map((it, i) => (
                        <SettingRow
                            key={it.href}
                            first={i === 0}
                            title={it.title}
                            sub={it.sub}
                            chevron
                            onPress={() => router.push(it.href)}
                        />
                    ))}
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Text style={styles.info}>체크인클럽 · 버전 {version}</Text>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    info: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 4 },
});
