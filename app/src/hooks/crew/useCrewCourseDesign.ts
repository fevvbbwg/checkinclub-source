import { useState } from 'react';
import { Alert } from 'react-native';
import actionService from '@/services/ActionService';
import goalService from '@/services/goalService';
import apiClient from '@/services/api';
import { CandidateGroup, GoalResponse } from '@/types/goal';
import { AdditionalQuestion } from '@/hooks/goal/useCreateGoal';

export type CrewCourseStep = 'survey' | 'additional' | 'generating' | 'done';

const FALLBACK_GROUP_ID = -1;

export const useCrewCourseDesign = (
    crewId: number,
    goalTitle: string,
    onSuccess: () => void
) => {
    const [step, setStep] = useState<CrewCourseStep>('survey');

    const [lifestyle, setLifestyle] = useState('');
    const [availableTime, setAvailableTime] = useState('');
    const [hardTime, setHardTime] = useState('');
    const [experienceLevel, setExperienceLevel] = useState('');
    const [pastAttempt, setPastAttempt] = useState('');
    const [motivation, setMotivation] = useState('');
    const [extraNote, setExtraNote] = useState('');

    const [additionalQuestions, setAdditionalQuestions] = useState<AdditionalQuestion[]>([]);
    const [additionalAnswers, setAdditionalAnswers] = useState<Record<string, string>>({});
    const [loadingAdditional, setLoadingAdditional] = useState(false);

    const [loading, setLoading] = useState(false);
    const [loadingCandidates, setLoadingCandidates] = useState(false);
    const [crewGoal, setCrewGoal] = useState<GoalResponse | null>(null);
    const [candidates, setCandidates] = useState<CandidateGroup[]>([]);

    const validateSurvey = () => {
        if (!lifestyle || !availableTime || !hardTime || !experienceLevel || !pastAttempt || !motivation) {
            Alert.alert('모든 항목을 선택해주세요!');
            return false;
        }
        return true;
    };

    const buildContext = () => {
        const addCtx = additionalQuestions
            .map((q) => `${q.question}: ${additionalAnswers[q.id] || '미응답'}`)
            .join('\n');
        return [extraNote, addCtx].filter(Boolean).join('\n') || null;
    };

    const handleNextToAdditional = async () => {
        if (!validateSurvey()) return;
        setLoadingAdditional(true);
        try {
            const res = await apiClient.post('/users/context/survey/additional', {
                goalTitle,
                lifestyle,
                availableTime,
                hardTime,
                experienceLevel,
                pastAttempt,
                motivation,
                extraNote: extraNote || null,
            });
            const questions: AdditionalQuestion[] = res.data?.data?.questions ?? [];
            setAdditionalQuestions(questions);
            const initAnswers: Record<string, string> = {};
            questions.forEach((q) => { initAnswers[q.id] = ''; });
            setAdditionalAnswers(initAnswers);
            setStep('additional');
        } catch {
            Alert.alert('안내', '추가 설문을 불러오지 못했어요. 기본 정보만으로 진행할게요.');
            await runGenerate();
        } finally {
            setLoadingAdditional(false);
        }
    };

    const runGenerate = async () => {
        setLoading(true);
        setStep('generating');
        try {
            const surveyData = {
                lifestyle,
                availableTime,
                hardTime,
                experienceLevel,
                pastAttempt,
                motivation,
                extraNote: buildContext(),
            };

            const actions = await actionService.designCrewCourse(crewId, surveyData);
            const goalIdFromActions = actions[0]?.goalId;
            if (!goalIdFromActions) throw new Error('goalId를 가져올 수 없어요.');

            const goal = await goalService.getMyGoalInCrew(crewId);
            setCrewGoal(goal);

            let candidates: CandidateGroup[] = [];
            try {
                candidates = await actionService.getCandidates(goalIdFromActions);
            } catch {  }

            if (candidates.length === 0) {
                try {
                    candidates = await actionService.generateCandidates(goalIdFromActions);
                } catch {  }
            }


            if (candidates.length === 0) {
                candidates = [{
                    candidateGroupId: FALLBACK_GROUP_ID,
                    setIndex: 1,
                    theme: 'AI 추천 코스',
                    description: 'AI 감독관이 설계한 최적의 레이스 코스입니다.',
                    actions: actions.map((a, idx) => ({
                        actionId: a.actionId,
                        sequenceOrder: a.sequenceOrder ?? idx + 1,
                        title: a.title,
                        description: a.description ?? '',
                        verificationGuide: a.verificationGuide ?? '',
                        recurrenceRule: a.recurrenceRule,
                        difficultyLevel: a.difficultyLevel,
                        kind: a.kind,
                        verificationMethod: a.verificationMethod,
                    })),
                }];
            }

            setCandidates(candidates);
            setStep('done');
        } catch (error: any) {
            Alert.alert('오류', error.response?.data?.message || '코스 설계 중 오류가 발생했어요.');
            setStep('survey');
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!validateSurvey()) return;
        await runGenerate();
    };

    const handleSelectAnswer = (id: string, answer: string) => {
        setAdditionalAnswers((prev) => ({ ...prev, [id]: answer }));
    };

    const handleSelectCandidates = async (candidateGroupId: number) => {
        if (!crewGoal) return;
        if (candidateGroupId !== FALLBACK_GROUP_ID) {
            await actionService.selectCandidates(crewGoal.goalId, candidateGroupId);
        }
        onSuccess();
    };

    const handleRegenerateCandidates = async () => {
        if (!crewGoal) return;
        setLoadingCandidates(true);
        try {
            let fresh: CandidateGroup[] = [];
            try {
                fresh = await actionService.generateCandidates(crewGoal.goalId);
            } catch {
                fresh = await actionService.getCandidates(crewGoal.goalId);
            }
            if (fresh.length > 0) setCandidates(fresh);
            else Alert.alert('안내', '새로운 코스를 불러올 수 없어요. 현재 코스를 사용해주세요.');
        } catch {
            Alert.alert('오류', '코스 재추천 중 문제가 발생했어요.');
        } finally {
            setLoadingCandidates(false);
        }
    };

    const reset = () => {
        setStep('survey');
        setLifestyle('');
        setAvailableTime('');
        setHardTime('');
        setExperienceLevel('');
        setPastAttempt('');
        setMotivation('');
        setExtraNote('');
        setAdditionalQuestions([]);
        setAdditionalAnswers({});
        setCrewGoal(null);
        setCandidates([]);
    };

    return {
        step,
        lifestyle, setLifestyle,
        availableTime, setAvailableTime,
        hardTime, setHardTime,
        experienceLevel, setExperienceLevel,
        pastAttempt, setPastAttempt,
        motivation, setMotivation,
        extraNote, setExtraNote,
        additionalQuestions,
        additionalAnswers,
        loadingAdditional,
        loading,
        loadingCandidates,
        crewGoal,
        candidates,
        handleNextToAdditional,
        handleGenerate,
        handleSelectAnswer,
        handleSelectCandidates,
        handleRegenerateCandidates,
        handleBackToSurvey: () => setStep('survey'),
        reset,
    };
};
