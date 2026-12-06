import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import crewService, { CrewJoinResponse } from '@services/CrewService';

type Step = 'survey' | 'done';

export const useCrewJoin = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const crewId = Number(params.id);

    const [crewDetail, setCrewDetail] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [step, setStep] = useState<Step>('survey');
    const [joinResult, setJoinResult] = useState<CrewJoinResponse | null>(null);

    const [lifestyle, setLifestyle] = useState('');
    const [availableTime, setAvailableTime] = useState('');
    const [hardTime, setHardTime] = useState('');
    const [experienceLevel, setExperienceLevel] = useState('');
    const [pastAttempt, setPastAttempt] = useState('');
    const [motivation, setMotivation] = useState('');

    const loadCrewDetail = useCallback(async () => {
        if (!crewId || Number.isNaN(crewId)) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await crewService.getCrewDetail(crewId);
            setCrewDetail(data);
        } catch (e) {
            console.log('가입 크루 상세 조회 실패:', e);
            setError('크루 정보를 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, [crewId]);

    useEffect(() => {
        loadCrewDetail();
    }, [loadCrewDetail]);

    const crewInfo = {
        title: crewDetail?.name ?? crewDetail?.crewName ?? '크루',
        crewGoal: crewDetail?.crewGoal ?? '',
        memberCount: crewDetail?.currentMembersCount ?? crewDetail?.members?.length ?? 0,
        maxMembers: crewDetail?.maxMembers ?? 0,
        desc: crewDetail?.description ?? '설명이 없습니다.',
        coverImageUrl: crewDetail?.coverImageUrl,
        startDate: crewDetail?.startDate ?? '',
    };

    const handleBack = () => {
        if (step === 'done') {
            setStep('survey');
        } else {
            router.back();
        }
    };

    const handleJoinSubmit = async () => {
        if (!crewId || Number.isNaN(crewId)) {
            Alert.alert('오류', '크루 정보를 확인할 수 없어요.');
            return;
        }
        if (!lifestyle || !availableTime || !hardTime || !experienceLevel || !pastAttempt || !motivation) {
            Alert.alert('알림', '모든 질문에 답변해주세요.');
            return;
        }

        setSubmitting(true);
        try {
            const result = await crewService.joinCrew(crewId, {
                survey: { lifestyle, availableTime, hardTime, experienceLevel, pastAttempt, motivation },
            });
            setJoinResult(result);
            setStep('done');
        } catch (error) {
            console.error('크루 가입 실패:', error);
            Alert.alert('가입 실패', '크루 가입에 실패했어요. 잠시 후 다시 시도해주세요.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleGoToMyCrew = () => {
        router.replace({
            pathname: '/crew/DetailCrewScreen',
            params: { id: String(crewId) },
        });
    };

    return {
        crewInfo,
        hasCrew: !!crewDetail,
        loading,
        error,
        loadCrewDetail,
        submitting,
        step,
        joinResult,
        lifestyle,
        setLifestyle,
        availableTime,
        setAvailableTime,
        hardTime,
        setHardTime,
        experienceLevel,
        setExperienceLevel,
        pastAttempt,
        setPastAttempt,
        motivation,
        setMotivation,
        handleBack,
        handleJoinSubmit,
        handleGoToMyCrew,
    };
};
