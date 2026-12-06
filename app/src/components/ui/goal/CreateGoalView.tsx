import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { router } from 'expo-router';

import GoalInputStep from './steps/GoalInputStep';
import GoalValidateStep from './steps/GoalValidateStep';
import GoalSurveyStep, { SURVEY_COUNT, firstOpenQuestion } from './steps/GoalSurveyStep';
import GoalAdditionalStep from './steps/GoalAdditionalStep';
import GoalResultStep from './steps/GoalResultStep2';
import CourseDrawing from './CourseDrawing';
import { StepLabel } from './parts';
import Screen from '@components/v4/Screen';
import { R4, Spring, V4 } from '@/constants/v4';

/** 지금 단계가 흐름 전체에서 어디쯤인지 — 막대 길이로만 보여 준다 */
function stepMeta(step: string, q: number): { label: string; fill: number } {
    switch (step) {
        case 'validate':
            return { label: '2 / 4 단계', fill: 0.4 };
        case 'survey':
            return { label: `Question ${Math.min(q + 1, SURVEY_COUNT)} of ${SURVEY_COUNT}`, fill: 0.42 + 0.3 * (Math.min(q, SURVEY_COUNT) / SURVEY_COUNT) };
        case 'additional':
        case 'generating':
            return { label: '3 / 4 단계', fill: 0.78 };
        case 'done':
            return { label: '4 / 4 단계', fill: 1 };
        default:
            return { label: '1 / 4 단계', fill: 0.2 };
    }
}

/** 단계 막대. 빨강에서 산호빛으로 번지는 띠가 스프링으로 늘어난다 */
function StepBar({ fill }: { fill: number }) {
    const [w, setW] = useState(0);
    const x = useSharedValue(0);
    useEffect(() => {
        if (w > 0) x.value = withSpring(w * fill, Spring.gentle);
    }, [fill, w, x]);
    const bar = useAnimatedStyle(() => ({ width: x.value }));
    const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

    return (
        <View style={styles.track} onLayout={onLayout}>
            <Animated.View style={[styles.fill, bar]}>
                {w > 0 && (
                    <Svg width={w} height={6}>
                        <Defs>
                            <LinearGradient id="goalStepBar" x1="0" y1="0" x2="1" y2="0">
                                <Stop offset="0" stopColor={V4.redDeep} />
                                <Stop offset="1" stopColor={V4.coral} />
                            </LinearGradient>
                        </Defs>
                        <Rect width={w} height={6} fill="url(#goalStepBar)" />
                    </Svg>
                )}
            </Animated.View>
        </View>
    );
}

interface CreateGoalViewProps {
    title: string;
    setTitle: (text: string) => void;
    category: string;
    setCategory: (val: string) => void;
    categories: string[];
    startDate: Date | null;
    setStartDate: (date: Date) => void;
    targetDate: Date | null;
    setTargetDate: (date: Date) => void;
    lifestyle: string;
    setLifestyle: (val: string) => void;
    availableTime: string;
    setAvailableTime: (val: string) => void;
    hardTime: string;
    setHardTime: (val: string) => void;
    experienceLevel: string;
    setExperienceLevel: (val: string) => void;
    pastAttempt: string;
    setPastAttempt: (val: string) => void;
    motivation: string;
    setMotivation: (val: string) => void;
    userContext: string;
    setUserContext: (val: string) => void;
    loading: boolean;
    loadingAdditional: boolean;
    loadingCandidates: boolean;
    step: string;
    goal: any;
    candidates: any[];
    additionalQuestions: any[];
    additionalAnswers: Record<string, string>;

    validation: any;
    validating: boolean;
    handleValidateGoal: () => void;
    applyRefinedGoal: () => void;
    proceedToSurvey: () => void;

    handleSelectAnswer: (id: string, opt: string) => void;
    handleNextToSurvey: () => void;
    handleNextToAdditional: () => void;
    handleCreate: () => void;
    handleSelectCandidates: (candidateGroupId: number) => Promise<void>;
    handleRegenerateCandidates: () => Promise<void>;
    handleBackToInput: () => void;
    handleBackToSurvey: () => void;
}

export default function CreateGoalView(props: CreateGoalViewProps) {
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showTargetDatePicker, setShowTargetDatePicker] = useState(false);

    const answers = [props.lifestyle, props.availableTime, props.hardTime, props.experienceLevel, props.pastAttempt, props.motivation];
    const [surveyIndex, setSurveyIndex] = useState(0);

    // 설문에 들어올 때마다 아직 안 고른 첫 질문부터 연다
    useEffect(() => {
        if (props.step === 'survey') setSurveyIndex(firstOpenQuestion(answers));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.step]);

    const renderStep = () => {
        switch (props.step) {
            case 'validate':
                return (
                    <GoalValidateStep
                        validation={props.validation}
                        title={props.title}
                        setTitle={props.setTitle}
                        applyRefinedGoal={props.applyRefinedGoal}
                        handleBack={props.handleBackToInput}
                        handleNext={props.proceedToSurvey}
                    />
                );
            case 'survey':
                return (
                    <GoalSurveyStep
                        title={props.title}
                        index={surveyIndex}
                        setIndex={setSurveyIndex}
                        lifestyle={props.lifestyle}
                        setLifestyle={props.setLifestyle}
                        availableTime={props.availableTime}
                        setAvailableTime={props.setAvailableTime}
                        hardTime={props.hardTime}
                        setHardTime={props.setHardTime}
                        experienceLevel={props.experienceLevel}
                        setExperienceLevel={props.setExperienceLevel}
                        pastAttempt={props.pastAttempt}
                        setPastAttempt={props.setPastAttempt}
                        motivation={props.motivation}
                        setMotivation={props.setMotivation}
                        userContext={props.userContext}
                        setUserContext={props.setUserContext}
                        loading={props.loading}
                        loadingAdditional={props.loadingAdditional}
                        handleNext={props.handleNextToAdditional}
                    />
                );
            case 'additional':
            case 'generating':
                return (
                    <GoalAdditionalStep
                        title={props.title}
                        additionalQuestions={props.additionalQuestions}
                        additionalAnswers={props.additionalAnswers}
                        handleSelectAnswer={props.handleSelectAnswer}
                        loading={props.loading}
                        loadingAdditional={props.loadingAdditional}
                        handleCreate={props.handleCreate}
                    />
                );
            case 'done':
                return (
                    <GoalResultStep
                        goal={props.goal}
                        candidates={props.candidates}
                        loadingCandidates={props.loadingCandidates}
                        handleSelectCandidates={props.handleSelectCandidates}
                        handleRegenerate={props.handleRegenerateCandidates}
                        handleBack={props.handleBackToInput}
                        userContext={props.userContext}
                        onComplete={() => router.replace('/main/MainScreen')}
                    />
                );
            default:
                return (
                    <GoalInputStep
                        title={props.title}
                        setTitle={props.setTitle}
                        category={props.category}
                        setCategory={props.setCategory}
                        categories={props.categories}
                        startDate={props.startDate}
                        setStartDate={props.setStartDate}
                        targetDate={props.targetDate}
                        setTargetDate={props.setTargetDate}
                        showStartDatePicker={showStartDatePicker}
                        setShowStartDatePicker={setShowStartDatePicker}
                        showTargetDatePicker={showTargetDatePicker}
                        setShowTargetDatePicker={setShowTargetDatePicker}
                        handleNext={props.handleValidateGoal}
                        loading={props.validating}
                        onClose={() => router.back()}
                    />
                );
        }
    };

    const meta = stepMeta(props.step, surveyIndex);
    const designing = props.step === 'generating' || (props.step === 'done' && props.loadingCandidates);

    // 위쪽 뒤로가기는 앞 단계로 돌아간다 — 흐름을 통째로 나가면 답한 내용이 사라진다.
    // 설문 안에서는 한 질문씩 되돌아간다
    const back = () => {
        if (props.loading || props.step === 'generating') return;
        if (props.step === 'survey' && surveyIndex > 0) setSurveyIndex((i) => i - 1);
        else if (props.step === 'validate' || props.step === 'survey') props.handleBackToInput();
        else if (props.step === 'additional') props.handleBackToSurvey();
        else router.back();
    };

    return (
        <View style={styles.root}>
            <Screen showBack onBack={back}>
                <View style={styles.head}>
                    <StepBar fill={meta.fill} />
                    <StepLabel text={meta.label} />
                </View>
                <Animated.View key={props.step} entering={FadeIn.duration(220)}>
                    {renderStep()}
                </Animated.View>
            </Screen>
            {designing && <CourseDrawing title={props.step === 'done' ? '다른 코스를 그리고 있어요' : undefined} />}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    head: { gap: 14, marginTop: 4, marginBottom: 2 },
    track: { height: 6, borderRadius: R4.full, backgroundColor: V4.surface2, overflow: 'hidden' },
    fill: { height: 6, borderRadius: R4.full, overflow: 'hidden' },
});
