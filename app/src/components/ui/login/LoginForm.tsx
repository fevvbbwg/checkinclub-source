import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AuthInput from '@components/ui/auth/AuthInput';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

export default function LoginForm(props: any) {
    return (
        <View>
            <AuthInput
                icon="profile"
                label="아이디"
                placeholder="아이디를 입력하세요"
                value={props.userId}
                onChangeText={props.setUserId}
                autoCapitalize="none"
            />

            <AuthInput
                icon="lock"
                label="비밀번호"
                placeholder="비밀번호를 입력하세요"
                secureTextEntry
                value={props.password}
                onChangeText={props.setPassword}
                containerStyle={styles.lastInput}
            />

            <Button label="로그인" onPress={props.handleLogin} />

            <View style={styles.linkRow}>
                <Press scale={0.94} haptic="none" onPress={props.moveToFindId}>
                    <Text style={styles.link}>아이디 찾기</Text>
                </Press>
                <Press scale={0.94} haptic="none" onPress={props.moveToFindPassword}>
                    <Text style={styles.link}>비밀번호 찾기</Text>
                </Press>
                <Press scale={0.94} haptic="none" onPress={props.moveToSignUp}>
                    <Text style={[styles.link, styles.linkRed]}>회원가입</Text>
                </Press>
            </View>

            <Text style={styles.divider}>또는</Text>

            {/* 소셜 버튼은 각 서비스의 색을 지킨다 — 카카오 노랑은 바꾸면 못 알아본다 */}
            <Press scale={0.97} onPress={props.handleKakaoLogin} style={[styles.social, styles.kakao]}>
                <Text style={[styles.socialLabel, { color: '#191600' }]}>카카오로 시작하기</Text>
            </Press>

            <Press scale={0.97} onPress={props.handleGoogleLogin} style={[styles.social, styles.google]}>
                <Text style={styles.socialLabel}>Google로 시작하기</Text>
            </Press>
        </View>
    );
}

const styles = StyleSheet.create({
    lastInput: { marginBottom: 22 },

    linkRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 18, marginTop: 16 },
    link: { ...T.small, fontSize: 13, color: V4.ink2, paddingVertical: 4 },
    linkRed: { fontFamily: 'WantedSans-SemiBold', color: V4.red },

    divider: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 16, marginBottom: 14 },

    social: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        height: 50, borderRadius: R4.full, marginBottom: 10,
    },
    kakao: { backgroundColor: '#FEE500' },
    google: { backgroundColor: V4.surface },
    socialLabel: { ...T.btn, fontSize: 15, color: V4.ink },
});
