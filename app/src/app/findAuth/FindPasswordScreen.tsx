import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import AuthScaffold from '@components/ui/auth/AuthScaffold';
import AuthInput from '@components/ui/auth/AuthInput';
import Button from '@components/v4/Button';
import authService from '@services/authService';

// 비밀번호 재설정: 아이디·전화번호 확인 → 가입 이메일로 받은 인증번호 입력 → 새 비밀번호
export default function FindPasswordScreen() {
    const [userId, setUserId] = useState('');
    const [phone, setPhone] = useState('');
    const [code, setCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    const [sending, setSending] = useState(false);

    const errorMessage = (error: any, fallback: string) => {
        if (error.response?.status === 429) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
        return error.response?.data?.message || fallback;
    };

    const handleSendCode = async () => {
        if (!userId || !phone) {
            Alert.alert('알림', '아이디와 전화번호를 입력해주세요.');
            return;
        }
        if (!/^[0-9]{10,11}$/.test(phone)) {
            Alert.alert('알림', '올바른 전화번호를 입력해주세요. (- 제외)');
            return;
        }
        setSending(true);
        try {
            await authService.sendPasswordResetCode({ userId, phone });
            setCodeSent(true);
            Alert.alert('인증번호 발송', '정보가 맞다면 가입하신 이메일로 인증번호를 보냈어요. 5분 안에 입력해 주세요.');
        } catch (error: any) {
            Alert.alert('오류', errorMessage(error, '인증번호를 보내지 못했어요.'));
        } finally {
            setSending(false);
        }
    };

    const handleResetPassword = async () => {
        if (!code || !newPassword) {
            Alert.alert('알림', '인증번호와 새 비밀번호를 입력해주세요.');
            return;
        }
        if (newPassword.length < 8) {
            Alert.alert('알림', '비밀번호는 8자 이상이어야 해요.');
            return;
        }
        try {
            const result = await authService.resetPassword({ userId, phone, code, newPassword });
            if (result) {
                Alert.alert('재설정 완료', '비밀번호가 성공적으로 변경되었습니다.', [
                    { text: '확인', onPress: () => router.replace('/login/LoginScreen') },
                ]);
            }
        } catch (error: any) {
            Alert.alert('오류', errorMessage(error, '정보 또는 인증번호가 올바르지 않습니다.'));
        }
    };

    return (
        <AuthScaffold
            title="비밀번호 재설정"
            heading="새 비밀번호를 정해요"
            showBack
        >
            <AuthInput
                label="아이디"
                placeholder="가입 시 사용한 아이디"
                value={userId}
                onChangeText={setUserId}
                autoCapitalize="none"
                editable={!codeSent}
            />

            <AuthInput
                label="전화번호"
                placeholder="- 없이 입력"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                editable={!codeSent}
                containerStyle={codeSent ? undefined : { marginBottom: 20 }}
            />

            {!codeSent ? (
                <Button
                    label={sending ? '보내는 중…' : '이메일로 인증번호 받기'}
                    onPress={handleSendCode}
                    disabled={sending}
                />
            ) : (
                <>
                    <AuthInput
                        label="인증번호"
                        placeholder="이메일로 받은 6자리"
                        keyboardType="number-pad"
                        maxLength={6}
                        value={code}
                        onChangeText={setCode}
                    />

                    <AuthInput
                        label="새 비밀번호"
                        placeholder="8자 이상"
                        secureTextEntry
                        value={newPassword}
                        onChangeText={setNewPassword}
                        containerStyle={{ marginBottom: 20 }}
                    />

                    <Button label="비밀번호 변경하기" onPress={handleResetPassword} />
                    <Button
                        label="인증번호 다시 받기"
                        variant="ghost"
                        onPress={handleSendCode}
                        disabled={sending}
                    />
                </>
            )}
        </AuthScaffold>
    );
}
