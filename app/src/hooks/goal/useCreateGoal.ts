import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import actionService from '../../services/ActionService';
import goalService from '../../services/goalService';
import { CandidateGroup, GoalResponse, GoalValidationResponse } from '../../types/goal';
import apiClient from '@services/api';
import { goalDraft } from '@utils/goalDraft';

export const SURVEY_OPTIONS = {
    lifestyle: [
        { value: 'OFFICE_WORKER', label: '직장인' },
        { value: 'STUDENT', label: '학생' },
        { value: 'FREELANCER', label: '자유직' },
        { value: 'OTHER', label: '기타' },
    ],
    availableTime: [
        { value: 'UNDER_30M', label: '30분 미만' },
        { value: 'UNDER_1H', label: '30분~1시간' },
        { value: 'OVER_1H', label: '1시간 이상' },
    ],
    hardTime: [
        { value: 'MORNING', label: '아침' },
        { value: 'LUNCH', label: '점심' },
        { value: 'EVENING', label: '저녁' },
        { value: 'WEEKEND', label: '주말' },
    ],
    experienceLevel: [
        { value: 'BEGINNER', label: '초보' },
        { value: 'SOMETIMES', label: '가끔' },
        { value: 'REGULAR', label: '규칙적' },
    ],
    pastAttempt: [
        { value: 'NONE', label: '없음' },
        { value: 'FAILED', label: '시도했지만 실패' },
        { value: 'SUCCEEDED', label: '성공한 적 있음' },
    ],
    motivation: [
        { value: 'HEALTH', label: '건강 체력' },
        { value: 'STUDY', label: '학습 자기계발' },
        { value: 'CAREER', label: '커리어 일' },
        { value: 'OTHER', label: '기타' },
    ],
};

export interface AdditionalQuestion {
    id: string;
    question: string;
    options: string[];
    allowCustomInput?: boolean;
}


type Step = 'input' | 'validate' | 'survey' | 'additional' | 'generating' | 'done';

const formatDateToYmd = (date: Date) => {
    return date.toISOString().split('T')[0];
};

export const useCreateGoal = () => {
    const params = useLocalSearchParams<{ initialUserContext?: string }>();

    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('');
    const [categories, setCategories] = useState<string[]>([]);
    const [startDate, setStartDate] = useState<Date | null>(new Date());
    const [targetDate, setTargetDate] = useState<Date | null>(null);
    const [userContext, setUserContext] = useState(params.initialUserContext ?? '');

    useEffect(() => {
        goalService.getCategories().then(setCategories).catch(() => setCategories([]));
    }, []);

    const [lifestyle, setLifestyle] = useState('');
    const [availableTime, setAvailableTime] = useState('');
    const [hardTime, setHardTime] = useState('');
    const [experienceLevel, setExperienceLevel] = useState('');
    const [pastAttempt, setPastAttempt] = useState('');
    const [motivation, setMotivation] = useState('');

    useEffect(() => {
        goalDraft.load().then((d) => {
            if (!d) return;
            setCategory((c) => c || d.category);
            setAvailableTime((t) => t || d.availableTime);
        });
    }, []);

    const [additionalQuestions, setAdditionalQuestions] = useState<AdditionalQuestion[]>([]);
    const [additionalAnswers, setAdditionalAnswers] = useState<Record<string, string>>({});
    const [loadingAdditional, setLoadingAdditional] = useState(false);

    const [loading, setLoading] = useState(false);
    const [loadingCandidates, setLoadingCandidates] = useState(false);
    const [step, setStep] = useState<Step>('input');
    const [goal, setGoal] = useState<GoalResponse | null>(null);
    const [candidates, setCandidates] = useState<CandidateGroup[]>([]);

    const [validation, setValidation] = useState<GoalValidationResponse | null>(null);
    const [validating, setValidating] = useState(false);
    const [lastContext, setLastContext] = useState('');

    const validateGoalInput = () => {
        if (!title.trim()) {
            Alert.alert('목표를 입력해주세요!');
            return false;
        }

        if (!startDate) {
            Alert.alert('시작일을 선택해주세요!');
            return false;
        }

        if (!targetDate) {
            Alert.alert('마감일을 선택해주세요!');
            return false;
        }

        const start = new Date(startDate);
        const end = new Date(targetDate);

        start.setHours(0, 0, 0, 0);
        end.setHours(0, 0, 0, 0);

        if (start.getTime() > end.getTime()) {
            Alert.alert('시작일은 마감일보다 늦을 수 없어요!');
            return false;
        }

        return true;
    };

    const validateSurvey = () => {
        if (!lifestyle || !availableTime || !hardTime || !experienceLevel || !pastAttempt || !motivation) {
            Alert.alert('모든 항목을 선택해주세요!');
            return false;
        }
        return true;
    };

    const buildAdditionalContext = () => {
        return additionalQuestions
            .map((q) => `${q.question}: ${additionalAnswers[q.id] || '미응답'}`)
            .join('\n');
    };

    const handleNextToSurvey = () => {
        if (!validateGoalInput()) return;
        setStep('survey');
    };

    const handleValidateGoal = async () => {
        if (!validateGoalInput()) return;
        setValidating(true);
        try {
            const res = await goalService.validateGoal({
                title: title.trim(),
                startDate: formatDateToYmd(startDate!),
                targetDate: formatDateToYmd(targetDate!),
                userContext: userContext || undefined,
            });
            setValidation(res);
            setStep('validate');
        } catch (e) {
            console.warn('목표 검증 호출 실패, 안내 후 검증 화면 표시:', e);
            setValidation({
                isValid: false,
                score: 0,
                principleChecks: [],
                refinedGoal: {
                    title: title.trim(),
                    rationale: 'AI 점검을 잠시 불러오지 못했어요. 목표에 숫자와 기한을 직접 넣어 구체화해보세요.',
                },
                clarifyingQuestion: '이 목표를 숫자로 측정한다면 어떤 단위와 목표치인가요?',
            });
            setStep('validate');
        } finally {
            setValidating(false);
        }
    };

    const applyRefinedGoal = () => {
        const refined = validation?.refinedGoal?.title;
        if (refined && refined.trim()) {
            setTitle(refined.trim());
        }
    };

    const proceedToSurvey = () => setStep('survey');

    const handleNextToAdditional = async () => {
        if (!validateSurvey()) return;

        setLoadingAdditional(true);

        try {
            const res = await apiClient.post('/users/context/survey/additional', {
                goalTitle: title.trim(),
                lifestyle,
                availableTime,
                hardTime,
                experienceLevel,
                pastAttempt,
                motivation,
                extraNote: userContext || null,
            });

            const questions: AdditionalQuestion[] = res.data?.data?.questions ?? [];
            setAdditionalQuestions(questions);

            const initAnswers: Record<string, string> = {};
            questions.forEach((q) => {
                initAnswers[q.id] = '';
            });
            setAdditionalAnswers(initAnswers);

            setStep('additional');
        } catch (e) {
            console.warn('추가 설문 생성 실패:', e);
            Alert.alert(
                '안내',
                '추가 설문을 불러오지 못했어요. 기본 정보만으로 목표 생성을 진행할게요.'
            );
            await handleCreateWithoutAdditional();
        } finally {
            setLoadingAdditional(false);
        }
    };

    const createGoalAndCandidates = async (fullContext: string) => {
        const createdGoal = await goalService.createGoal({
            title: title.trim(),
            category: category.trim() || undefined,
            userContext: fullContext || undefined,
            startDate: formatDateToYmd(startDate!),
            targetDate: formatDateToYmd(targetDate!),
            lifestyle,
            availableTime,
            hardTime,
            experienceLevel,
            pastAttempt,
            motivation,
            extraNote: userContext || undefined,
        });

        setGoal(createdGoal);
        setLastContext(fullContext);
        void goalDraft.clear();

        const generatedCandidates = await actionService.generateCandidates(createdGoal.goalId, fullContext || undefined);
        setCandidates(generatedCandidates);
    };

    const handleCreateWithoutAdditional = async () => {
        setLoading(true);
        setStep('generating');

        try {
            await createGoalAndCandidates(userContext.trim());
            setStep('done');
        } catch (error: any) {
            const msg = error.response?.data?.message || 'AI 분석 중 오류가 발생했어요';
            Alert.alert('오류', msg);
            setStep('survey');
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async () => {
        setLoading(true);
        setStep('generating');

        try {
            const additionalContext = buildAdditionalContext();
            const fullContext = [userContext, additionalContext].filter(Boolean).join('\n');

            await createGoalAndCandidates(fullContext);
            setStep('done');
        } catch (error: any) {
            const msg = error.response?.data?.message || 'AI 분석 중 오류가 발생했어요';
            Alert.alert('오류', msg);
            setStep(additionalQuestions.length > 0 ? 'additional' : 'survey');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectAnswer = (questionId: string, answer: string) => {
        setAdditionalAnswers((prev) => ({
            ...prev,
            [questionId]: answer,
        }));
    };

    const handleSelectCandidates = async (candidateGroupId: number) => {
        if (!goal) return;
        try {
            await actionService.selectCandidates(goal.goalId, candidateGroupId);
            router.replace('/main/MainScreen');
        } catch (error: any) {
            // 캘린더 자동 등록이 켜져 있으면 실행 시간이 비거나 겹칠 때 확정이 거절된다
            Alert.alert('오류', error.response?.data?.message || '코스를 확정하지 못했어요. 다시 시도해주세요.');
        }
    };

    const handleRegenerateCandidates = async () => {
        if (!goal) return;
        setLoadingCandidates(true);
        try {
            const fresh = await actionService.generateCandidates(goal.goalId, lastContext || undefined);
            setCandidates(fresh);
        } catch (error: any) {
            Alert.alert('오류', error.response?.data?.message || '코스 재추천 중 문제가 발생했어요. 다시 시도해주세요.');
        } finally {
            setLoadingCandidates(false);
        }
    };

    const handleBackToInput = () => setStep('input');
    const handleBackToSurvey = () => setStep('survey');

    return {
        title,
        setTitle,
        category,
        setCategory,
        categories,
        startDate,
        setStartDate,
        targetDate,
        setTargetDate,
        userContext,
        setUserContext,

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

        additionalQuestions,
        additionalAnswers,
        loadingAdditional,
        handleSelectAnswer,

        loading,
        loadingCandidates,
        step,
        goal,
        candidates,

        validation,
        validating,
        handleValidateGoal,
        applyRefinedGoal,
        proceedToSurvey,

        handleNextToSurvey,
        handleNextToAdditional,
        handleCreate,
        handleCreateWithoutAdditional,
        handleSelectCandidates,
        handleRegenerateCandidates,
        handleBackToInput,
        handleBackToSurvey,
    };
};