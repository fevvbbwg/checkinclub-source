import authService from '@services/authService';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

export const useSignup = () => {
    const [userId, setUserId] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirm, setPasswordConfirm] = useState('');
    const [userName, setUserName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');

    const [birthDate, setBirthDate] = useState(new Date());
    const [birthDateString, setBirthDateString] = useState('');
    const [showDatePicker, setShowDatePicker] = useState(false);

    const [loading, setLoading] = useState(false);

    const onChangeDate = (_: any, selectedDate?: Date) => {
        setShowDatePicker(false);
        if (selectedDate) {
            setBirthDate(selectedDate);
            const formatted = selectedDate.toLocaleDateString('ko-KR', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
            });
            setBirthDateString(formatted);
        }
    };

    const validate = (): string | null => {
        if (!userId.trim()) return '아이디를 입력해주세요';
        if (userId.length < 2) return '아이디는 2자 이상이어야 해요';
        if (!password) return '비밀번호를 입력해주세요';
        if (password.length < 8) return '비밀번호는 8자 이상이어야 해요';
        if (password !== passwordConfirm) return '비밀번호가 일치하지 않아요';
        if (!userName.trim()) return '이름을 입력해주세요';
        if (!phone.trim()) return '전화번호를 입력해주세요';
        if (!email.trim()) return '이메일을 입력해주세요';
        if (!email.includes('@')) return '올바른 이메일 형식이 아니에요';
        return null;
    };

    const handleSignup = async () => {
        const error = validate();
        if (error) {
            Alert.alert('입력 오류', error);
            return;
        }

        setLoading(true);
        try {
            await authService.signup({
                username: userId,
                password,
                email,
                phone,
                nickname: userName,
            });

            Alert.alert(
                '등록 완료! 🎉',
                '가입이 완료되었어요.\n체크인 클럽에서 첫 레이싱을 시작해볼까요?',
                [{ text: '시작하기', onPress: () => router.replace('/onboarding') }]
            );
        } catch (error: any) {
            const msg =
                error.response?.data?.message ||
                '회원가입에 실패했어요. 다시 시도해주세요';
            Alert.alert('회원가입 실패', msg);
        } finally {
            setLoading(false);
        }
    };

    const moveToLogin = () => router.replace('/login/LoginScreen');

    return {
        userId,
        setUserId,
        password,
        setPassword,
        passwordConfirm,
        setPasswordConfirm,
        userName,
        setUserName,
        phone,
        setPhone,
        email,
        setEmail,
        birthDate,
        birthDateString,
        showDatePicker,
        setShowDatePicker,
        onChangeDate,
        loading,
        handleSignup,
        moveToLogin,
    };
};
