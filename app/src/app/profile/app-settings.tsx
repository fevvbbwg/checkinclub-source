import React from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import Constants from 'expo-constants';
import { useTheme } from '@/context/ThemeContext';

import Screen from '@components/v4/Screen';
import {
    rise,
    SectionTitle,
    SettingRow,
    SettingsCard,
    Toggle,
    Value,
} from '@components/ui/profile/settings/SettingsKit';
import { T, V4 } from '@/constants/v4';

export default function AppSettingsScreen() {
    // 다크모드 스위치만 ThemeContext 에 기대고, 이 화면의 색은 v4 토큰으로 고정한다
    const { isDark, setDark } = useTheme();
    const version = Constants.expoConfig?.version ?? '1.0.0';

    const handleClearCache = () => {
        Alert.alert('이미지 캐시를 삭제할까요?', '사진을 다시 불러오느라 잠깐 느려질 수 있어요.', [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => Alert.alert('완료', '캐시를 삭제했어요.') },
        ]);
    };

    return (
        <Screen showBack title="앱 설정">
            <Animated.View entering={rise(0)}>
                <SettingsCard>
                    {/* 지금은 한국어만 지원한다 */}
                    <SettingRow first title="언어" right={<Value text="한국어" />} />
                    <SettingRow
                        title="다크모드"
                        sub="밤 테마 켜기"
                        right={<Toggle value={isDark} onValueChange={(v) => { if (v !== isDark) setDark(v); }} />}
                    />
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <SectionTitle title="저장 공간" />
            </Animated.View>
            <Animated.View entering={rise(1)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="이미지 캐시"
                        sub="사진 임시 파일"
                        right={
                            <Pressable onPress={handleClearCache} hitSlop={10} accessibilityRole="button">
                                <Text style={styles.action}>삭제</Text>
                            </Pressable>
                        }
                    />
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <SectionTitle title="앱 정보" />
            </Animated.View>
            <Animated.View entering={rise(2)}>
                <SettingsCard>
                    <SettingRow first title="버전" right={<Value text={version} />} />
                    <SettingRow title="라이선스 보기" chevron />
                </SettingsCard>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    action: { ...T.bodyB, color: V4.ink, paddingHorizontal: 6 },
});
