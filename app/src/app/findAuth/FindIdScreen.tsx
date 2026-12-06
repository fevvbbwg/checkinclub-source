import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import AuthScaffold from '@components/ui/auth/AuthScaffold';
import AuthInput from '@components/ui/auth/AuthInput';
import Button from '@components/v4/Button';
import authService from '@services/authService';

export default function FindIdScreen() {
    const [userName, setUserName] = useState('');
    const [phone, setPhone] = useState('');

    const handleFindId = async () => {
        if (!userName || !phone) {
            Alert.alert('알림', '이름과 전화번호를 모두 입력해주세요.');
            return;
        }

        const phoneRegex = /^[0-9]{10,11}$/;
        if (!phoneRegex.test(phone)) {
            Alert.alert('알림', '올바른 전화번호를 입력해주세요. (- 제외)');
            return;
        }

        try {
            const foundUsername = await authService.findId({ userName, phone });
            Alert.alert('아이디 찾기 성공', `회원님의 아이디는 [ ${foundUsername} ] 입니다.`, [
                { text: '로그인하기', onPress: () => router.replace('/login/LoginScreen') },
            ]);
        } catch (error: any) {
            const msg = error.response?.data?.message || '회원 정보를 찾을 수 없습니다.';
            Alert.alert('오류', msg);
        }
    };

    return (
        <AuthScaffold
            title="아이디 찾기"
            heading="가입 정보를 알려 주세요"
            showBack
        >
            <AuthInput
                label="이름"
                placeholder="가입 시 등록한 이름"
                value={userName}
                onChangeText={setUserName}
            />

            <AuthInput
                label="전화번호"
                placeholder="- 없이 입력"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                containerStyle={{ marginBottom: 20 }}
            />

            <Button label="아이디 찾기" onPress={handleFindId} />
        </AuthScaffold>
    );
}
