import homeService from '@services/HomeService';
import checkInService from '@services/checkinService';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { DashboardResponse, TodayTask } from '../../types/goal';


interface UseMainProps {
    isLoaded: boolean;
}

export const useMain = ({isLoaded, } : UseMainProps) => {
    const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [modalVisible, setModalVisible] = useState(false);
    const [selectedTask, setSelectedTask] = useState<TodayTask | null>(null);

    const [checkInNote, setCheckInNote] = useState('');
    const [checkInPhoto, setCheckInPhoto] = useState<string | null>(null);
    const [valueReported, setValueReported] = useState('');

    const [checkingIn, setCheckingIn] = useState(false);
    const [checkInResult, setCheckInResult] = useState<{
        aiFeedback?: string; currentStreak?: number; distanceEarned?: number;
        expGained?: number; isVehicleUpgraded?: boolean; newVehicleLevel?: number; newVehicleName?: string; remainingTodayTasks?: number; paceDown?: boolean; goalCompletionRate?: number; actionTitle?: string;
        totalExp?: number; checkInId?: number; todayDone?: number; todayTotal?: number;
    } | null>(null);
    const [currentDate, setCurrentDate] = useState('');

    useEffect(() => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        setCurrentDate(`${year}.${month}.${day}.`);
    }, []);

    const loadDashboard = useCallback(async () => {
        try {
            setLoading(true);
            const data = await homeService.getDashboard();
            setDashboard(data);
            setLoadError(null);
        } catch (error: any) {
            console.log('home load error', error);
            setLoadError(error?.response?.data?.message || '잠시 후 다시 시도해 주세요.');
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            if (isLoaded) void loadDashboard();
        }, [isLoaded, loadDashboard])
    );

    const resetCheckInForm = () => {
        setSelectedTask(null);
        setCheckInNote('');
        setCheckInPhoto(null);
        setValueReported('');
    };

    const handleCheckInPress = (task: TodayTask) => {
        setSelectedTask(task);
        setCheckInNote('');
        setCheckInPhoto(null);
        setValueReported('');
        setModalVisible(true);
    };

    const handlePickPhoto = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('권한 필요', '사진 접근 권한이 필요해요');
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.7,
            });
            if (!result.canceled) setCheckInPhoto(result.assets[0].uri);
        } catch (error) {
            Alert.alert('오류', '사진을 불러오지 못했어요.');
        }
    };

    const handleTakePhoto = async () => {
        try {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('권한 필요', '카메라 접근 권한이 필요해요');
                return;
            }
            const result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.7,
            });
            if (!result.canceled) setCheckInPhoto(result.assets[0].uri);
        } catch (error) {
            Alert.alert('오류', '사진 촬영에 실패했어요.');
        }
    };

    const handlePhotoPress = () => {
        Alert.alert('인증 사진', '사진을 어떻게 추가할까요?', [
            { text: '카메라로 촬영', onPress: handleTakePhoto },
            { text: '갤러리에서 선택', onPress: handlePickPhoto },
            { text: '취소', style: 'cancel' },
        ]);
    };

    const handleCheckInSubmit = async () => {
        if (!selectedTask) return;
        const method = selectedTask.verificationMethod;

        const requiresPhoto = ['PHOTO_ONLY', 'PHOTO_TEXT', 'NUMERIC_PHOTO'].includes(method);
        const requiresText = ['TEXT_ONLY', 'PHOTO_TEXT'].includes(method);
        const requiresNumeric = ['NUMERIC_ONLY', 'NUMERIC_PHOTO'].includes(method);

        if (requiresPhoto && !checkInPhoto) {
            Alert.alert('입력 필요', '인증 사진을 추가해 주세요.');
            return;
        }
        if (requiresText && !checkInNote.trim()) {
            Alert.alert('입력 필요', '오늘 기록을 입력해 주세요.');
            return;
        }
        if (requiresNumeric && (!valueReported.trim() || Number.isNaN(Number(valueReported)))) {
            Alert.alert('입력 필요', '올바른 측정값을 입력해 주세요.');
            return;
        }

        setCheckingIn(true);
        try {
            const parsedValue = requiresNumeric ? Number(valueReported) : undefined;

            // @services/checkinService가 아래의 폼데이터 스펙을 만족해야 합니다.
            const result = await checkInService.checkInWithPhoto(
                selectedTask.taskId,
                checkInNote,
                checkInPhoto,
                parsedValue
            );

            // 오늘 진행은 홈이 이미 받아 둔 오늘 할 일 목록에 방금 보낸 한 건을 더해 센다
            const list = dashboard?.todayTasks ?? [];
            const sentId = selectedTask.taskId;
            const todayDone = list.filter(t => t.status === 'COMPLETED' || t.taskId === sentId).length;

            setModalVisible(false);
            resetCheckInForm();
            setCheckInResult({
                aiFeedback: result.aiFeedback,
                currentStreak: result.currentStreak,
                distanceEarned: result.distanceEarned,
                expGained: result.expGained,
                isVehicleUpgraded: result.isVehicleUpgraded,
                newVehicleLevel: result.newVehicleLevel,
                newVehicleName: result.newVehicleName,
                remainingTodayTasks: result.remainingTodayTasks,
                paceDown: result.paceDown,
                goalCompletionRate: result.goalCompletionRate,
                actionTitle: result.actionTitle,
                totalExp: result.totalExp,
                checkInId: result.checkInId,
                todayDone: list.length > 0 ? todayDone : undefined,
                todayTotal: list.length > 0 ? list.length : undefined,
            });
        } catch (error: any) {
            Alert.alert('알림', error?.response?.data?.message || '체크인 중 오류가 발생했어요');
        } finally {
            setCheckingIn(false);
        }
    };

    const handleResultClose = () => {
        setCheckInResult(null);
        loadDashboard();
    };

    const handleModalClose = () => {
        if (checkingIn) return;
        setModalVisible(false);
        resetCheckInForm();
    };

    const todayTasks: TodayTask[] = dashboard?.todayTasks ?? [];

    const todayActions = todayTasks.map(task => ({
        ...task,
        actionId: task.taskId,
        actionTitle: task.title,
        isDoneToday: task.status === 'COMPLETED'
    }));

    const completedCount = todayTasks.filter(task => task.status === 'COMPLETED').length;
    const totalCount = todayTasks.length;
    const completionPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
        currentDate,
        dashboard: dashboard ? {
            ...dashboard,
            todayActions,
            todayCompletedCount: completedCount,
            todayTotalCount: totalCount,
        } : null,
        loading,
        loadError,
        completionPercent,
        loadDashboard,
        getGaugeWidth: (percent: number) => `${Math.min(Number(percent), 100)}%` as any,
        moveToCreateGoal: () => router.push('/goal/create/CreateGoalScreen'),

        checkInResult,
        handleResultClose,

        modalVisible,
        selectedTask,               // ⭐ 추가: MainView(props.selectedTask) 빨간 줄 방지 및 데이터 연동
        selectedAction: selectedTask, // 기존 MainForm 호환성 유지

        checkInNote,
        setCheckInNote,
        valueReported,
        setValueReported,

        checkInPhoto,
        checkingIn,

        handleCheckInPress,
        handleCheckInSubmit,
        handleModalClose,
        handlePhotoPress,
    };
};
