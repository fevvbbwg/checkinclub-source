import { useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import crewService from '@services/CrewService';

const formatDateToYmd = (date: Date) => date.toISOString().split('T')[0];

export const useCreateCrew = () => {
    const [currentStep, setCurrentStep] = useState(1);

    const [crewName, setCrewName] = useState('');
    const [description, setDescription] = useState('');
    const [crewGoal, setCrewGoal] = useState('');
    const [trackTheme, setTrackTheme] = useState<string>('');
    const [maxMembers, setMaxMembers] = useState(30);
    const [coverImageUri, setCoverImageUri] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [recruitStartDate, setRecruitStartDate] = useState<Date>(new Date());
    const [recruitEndDate, setRecruitEndDate] = useState<Date | null>(null);

    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);

    const [isPublic, setIsPublic] = useState(true);

    const handleNextStep = () => {
        if (currentStep === 1) {
            if (!crewGoal.trim()) {
                Alert.alert('알림', '크루 목표를 입력해주세요!');
                return;
            }
        }
        if (currentStep === 2) {
            if (!recruitEndDate) {
                Alert.alert('알림', '모집 종료일을 선택해주세요!');
                return;
            }
        }
        if (currentStep === 3) {
            if (!startDate || !endDate) {
                Alert.alert('알림', '활동 시작일과 종료일을 모두 선택해주세요!');
                return;
            }
        }
        if (currentStep < 3) {
            setCurrentStep(currentStep + 1);
        }
    };

    const handlePrevStep = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        } else {
            router.back();
        }
    };

    const handleImagePick = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('권한 필요', '사진 앨범 접근 권한이 필요합니다.');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
            setCoverImageUri(result.assets[0].uri);
        }
    };

    const handleCreateCrew = async () => {
        if (!recruitEndDate || !startDate || !endDate) {
            Alert.alert('알림', '모든 날짜를 입력해주세요.');
            return;
        }

        setIsSubmitting(true);
        try {
            let finalCoverImageUrl: string | undefined;
            if (coverImageUri) {
                finalCoverImageUrl = await crewService.uploadCrewImage(coverImageUri);
            }

            const result = await crewService.createCrew({
                name: crewGoal.trim(),
                description: description || undefined,
                crewGoal: crewGoal.trim(),
                isPublic,
                crewType: "SQUAD",
                maxMembers,
                coverImageUrl: finalCoverImageUrl,
                recruitStartDate: formatDateToYmd(recruitStartDate),
                recruitEndDate: formatDateToYmd(recruitEndDate),
                startDate: formatDateToYmd(startDate),
                endDate: formatDateToYmd(endDate),
                trackTheme: trackTheme || undefined,
            });

            Alert.alert(
                '모집 시작! 🏁',
                `'${crewGoal.trim()}' 크루 모집이 시작되었습니다!`,
                [
                    {
                        text: '확인',
                        onPress: () => {
                            router.replace('/crew/FindCrewScreen');
                        },
                    },
                ]
            );
        } catch (error) {
            console.error('크루 생성 에러:', error);
            Alert.alert('에러', '크루 생성 중 오류가 발생했습니다.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        currentStep,
        crewName,
        setCrewName,
        description,
        setDescription,
        crewGoal,
        setCrewGoal,
        trackTheme,
        setTrackTheme,
        maxMembers,
        setMaxMembers,
        recruitStartDate,
        setRecruitStartDate,
        recruitEndDate,
        setRecruitEndDate,
        startDate,
        setStartDate,
        endDate,
        setEndDate,
        isPublic,
        setIsPublic,
        coverImageUri,
        handleImagePick,
        isSubmitting,
        handleNextStep,
        handlePrevStep,
        handleCreateCrew,
    };
};
