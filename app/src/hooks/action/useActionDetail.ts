import actionService from '@services/ActionService';
import checkInService from '@services/checkinService';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { ActionDetail, CheckInResponse } from '../../types/goal';

export const useActionDetail = (actionId: number) => {
    const [detail, setDetail] = useState<ActionDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [checkInResult, setCheckInResult] = useState<CheckInResponse | null>(null);
    const [checkInNote, setCheckInNote] = useState('');
    const [checkInPhoto, setCheckInPhoto] = useState<string | null>(null);
    const [checkingIn, setCheckingIn] = useState(false);

    const loadDetail = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await actionService.getActionDetail(actionId);
            setDetail(data);
        } catch (e: any) {
            console.log('action detail error', e?.response?.data || e);
            setError('액션 정보를 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, [actionId]);

    useFocusEffect(
        useCallback(() => {
            loadDetail();
        }, [loadDetail])
    );

    const handleCheckInPress = () => {
        if (!detail?.todayTaskId) {
            Alert.alert('알림', '오늘 이 액션에 체크인할 할 일이 없어요.');
            return;
        }
        setCheckInNote('');
        setCheckInPhoto(null);
        setModalVisible(true);
    };

    const handlePickPhoto = async () => {
        Alert.alert('사진 기능 비활성화', '현재는 이미지 선택 패키지가 없어 메모만으로 체크인할 수 있습니다.');
    };

    const handleTakePhoto = async () => {
        Alert.alert('사진 기능 비활성화', '현재는 카메라 패키지가 없어 메모만으로 체크인할 수 있습니다.');
    };

    const handlePhotoPress = () => {
        Alert.alert('인증 사진', '사진을 어떻게 추가할까요?', [
            { text: '카메라로 촬영', onPress: handleTakePhoto },
            { text: '갤러리에서 선택', onPress: handlePickPhoto },
            { text: '취소', style: 'cancel' },
        ]);
    };

    const handleCheckInSubmit = async () => {
        if (!detail?.todayTaskId) return;
        setCheckingIn(true);
        try {
            // 체크인은 액션이 아니라 오늘의 할 일(task) ID 로 한다
            const result = await checkInService.checkInWithPhoto(
                detail.todayTaskId,
                checkInNote,
                checkInPhoto
            );

            setModalVisible(false);
            setCheckInNote('');
            setCheckInPhoto(null);

            setCheckInResult(result);
        } catch (error: any) {
            const msg = error.response?.data?.message || '체크인 중 오류가 발생했습니다.';
            Alert.alert('알림', msg);
        } finally {
            setCheckingIn(false);
        }
    };

    const handleModalClose = () => {
        if (checkingIn) return;
        setModalVisible(false);
        setCheckInNote('');
        setCheckInPhoto(null);
    };

    const handleResultClose = () => {
        setCheckInResult(null);
        loadDetail();
    };

    return {
        detail,
        checkInResult,
        handleResultClose,
        loading,
        error,
        loadDetail,
        modalVisible,
        checkInNote,
        setCheckInNote,
        checkInPhoto,
        checkingIn,
        handleCheckInPress,
        handleCheckInSubmit,
        handleModalClose,
        handlePhotoPress,
    };
};
