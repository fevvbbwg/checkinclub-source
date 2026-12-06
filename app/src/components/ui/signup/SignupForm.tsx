import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import AuthInput from '@components/ui/auth/AuthInput';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

/** 입력하는 동안 바로 보이는 조건 한 줄. 맞으면 초록 체크가 튀어나온다 */
function Rule({ ok, label }: { ok: boolean; label: string }) {
    return (
        <View style={styles.rule}>
            {ok ? (
                <Animated.View entering={ZoomIn.springify().damping(12)}>
                    <Ionicons name="checkmark-circle" size={14} color={V4.ok} />
                </Animated.View>
            ) : (
                <Ionicons name="ellipse-outline" size={14} color={V4.ink4} />
            )}
            <Text style={[styles.ruleText, ok && styles.ruleTextOn]}>{label}</Text>
        </View>
    );
}

export default function SignupForm(props: any) {
    const pw = String(props.password ?? '');
    const pwc = String(props.passwordConfirm ?? '');

    return (
        <View>
            <AuthInput
                label="아이디"
                placeholder="사용할 아이디"
                value={props.userId}
                onChangeText={props.setUserId}
                autoCapitalize="none"
            />

            <AuthInput
                label="비밀번호"
                placeholder="8자 이상"
                secureTextEntry
                value={props.password}
                onChangeText={props.setPassword}
                textContentType="none"
                autoComplete="off"
                containerStyle={styles.tight}
            />
            {pw.length > 0 && (
                <Animated.View entering={FadeIn.duration(180)} style={styles.rules}>
                    <Rule ok={pw.length >= 8} label="8자 이상" />
                </Animated.View>
            )}

            <AuthInput
                label="비밀번호 확인"
                placeholder="비밀번호 재입력"
                secureTextEntry
                value={props.passwordConfirm}
                onChangeText={props.setPasswordConfirm}
                textContentType="none"
                autoComplete="off"
                containerStyle={styles.tight}
            />
            {pwc.length > 0 && (
                <Animated.View entering={FadeIn.duration(180)} style={styles.rules}>
                    <Rule ok={pwc === pw} label={pwc === pw ? '비밀번호가 같아요' : '비밀번호가 달라요'} />
                </Animated.View>
            )}

            <AuthInput
                label="이름"
                placeholder="실명"
                value={props.userName}
                onChangeText={props.setUserName}
            />
            <AuthInput
                label="전화번호"
                placeholder="- 없이 입력"
                value={props.phone}
                onChangeText={props.setPhone}
                keyboardType="phone-pad"
            />

            <AuthInput
                label="이메일"
                placeholder="name@example.com"
                value={props.email}
                onChangeText={props.setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
            />

            <View style={styles.dateField}>
                <Text style={styles.label}>생년월일</Text>
                <Press scale={0.98} haptic="select" onPress={props.onShowDatePicker} style={styles.dateBox}>
                    <Ionicons name="calendar-outline" size={18} color={props.birthDateString ? V4.red : V4.ink3} />
                    <Text style={[styles.dateText, !props.birthDateString && styles.datePlaceholder]}>
                        {props.birthDateString || '날짜를 선택하세요'}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={V4.ink4} />
                </Press>
            </View>

            {props.showDatePicker && (
                <DateTimePicker
                    value={props.birthDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={props.onChangeDate}
                />
            )}

            {Platform.OS === 'ios' && props.showDatePicker && (
                <Button label="날짜 정하기" variant="secondary" onPress={props.onCloseDatePicker} style={styles.iosDone} />
            )}

            <Button label="완료" onPress={props.onSubmit} style={styles.submit} />

            <Press scale={0.96} haptic="none" onPress={props.moveToLogin} style={styles.loginLink}>
                <Text style={styles.loginText}>
                    이미 계정이 있나요?{'  '}
                    <Text style={styles.loginRed}>로그인</Text>
                </Text>
            </Press>
        </View>
    );
}

const styles = StyleSheet.create({
    tight: { marginBottom: 8 },
    rules: { flexDirection: 'row', gap: 12, marginLeft: 6, marginBottom: 14 },
    rule: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    ruleText: { ...T.caption, color: V4.ink3 },
    ruleTextOn: { color: V4.ok },

    dateField: { marginBottom: 16 },
    label: { ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.ink, marginBottom: 7, marginLeft: 2 },
    dateBox: {
        height: 54, borderRadius: R4.md + 4, borderCurve: 'continuous', paddingHorizontal: 18,
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.bg,
    },
    dateText: { flex: 1, ...T.body, color: V4.ink },
    datePlaceholder: { color: V4.ink4 },

    iosDone: { marginBottom: 16 },
    submit: { marginTop: 8 },

    loginLink: { alignItems: 'center', marginTop: 20, paddingVertical: 4 },
    loginText: { ...T.small, color: V4.ink3 },
    loginRed: { fontFamily: 'WantedSans-SemiBold', color: V4.red },
});
