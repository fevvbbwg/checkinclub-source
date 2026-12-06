import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { SURVEY_OPTIONS } from '@/hooks/goal/useCreateGoal';
import Button from '@components/v4/Button';
import ChoiceCard from '../ChoiceCard';
import { CoachLine } from '../parts';
import { R4, S4, T, V4 } from '@/constants/v4';

/** 고르는 질문 여섯 + 자유롭게 덧붙이는 칸 하나 */
export const SURVEY_COUNT = 7;

/** 아직 고르지 않은 첫 질문. 다 골랐으면 마지막 자유 입력 칸 */
export function firstOpenQuestion(answers: string[]) {
    const i = answers.findIndex((a) => !a);
    return i === -1 ? answers.length : i;
}

interface GoalSurveyStepProps {
    title: string;
    index: number;
    setIndex: (fn: (i: number) => number) => void;
    lifestyle: string; setLifestyle: (val: string) => void;
    availableTime: string; setAvailableTime: (val: string) => void;
    hardTime: string; setHardTime: (val: string) => void;
    experienceLevel: string; setExperienceLevel: (val: string) => void;
    pastAttempt: string; setPastAttempt: (val: string) => void;
    motivation: string; setMotivation: (val: string) => void;
    userContext: string; setUserContext: (val: string) => void;
    loading: boolean;
    loadingAdditional: boolean;
    handleNext: () => void;
}

/**
 * 설문은 한 화면에 한 질문. 고르면 잠깐 뒤 다음 질문이 옆에서 밀려 들어오고,
 * 마지막엔 감독관에게 자유롭게 덧붙인다. 앞 질문으로는 위쪽 뒤로가기로 돌아간다.
 */
export default function GoalSurveyStep(props: GoalSurveyStepProps) {
    const {
        title, index, setIndex,
        lifestyle, setLifestyle, availableTime, setAvailableTime,
        hardTime, setHardTime, experienceLevel, setExperienceLevel,
        pastAttempt, setPastAttempt, motivation, setMotivation,
        userContext, setUserContext, loading, loadingAdditional, handleNext,
    } = props;

    const questions = [
        { q: '지금 어떤 상황인가요?', opts: SURVEY_OPTIONS.lifestyle, val: lifestyle, set: setLifestyle },
        { q: '하루에 쓸 수 있는 시간은\n얼마인가요?', opts: SURVEY_OPTIONS.availableTime, val: availableTime, set: setAvailableTime },
        { q: '가장 힘든 시간대는\n언제인가요?', opts: SURVEY_OPTIONS.hardTime, val: hardTime, set: setHardTime },
        { q: '이 분야 경험은\n어느 정도인가요?', opts: SURVEY_OPTIONS.experienceLevel, val: experienceLevel, set: setExperienceLevel },
        { q: '비슷한 목표를\n시도한 적 있나요?', opts: SURVEY_OPTIONS.pastAttempt, val: pastAttempt, set: setPastAttempt },
        { q: '가장 큰 동기는\n무엇인가요?', opts: SURVEY_OPTIONS.motivation, val: motivation, set: setMotivation },
    ];

    const [focus, setFocus] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

    const busy = loading || loadingAdditional;
    const onExtra = index >= questions.length;
    const current = questions[Math.min(index, questions.length - 1)];

    const pick = (value: string) => {
        current.set(value);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setIndex((i) => i + 1), 220);
    };

    return (
        <View style={styles.wrap}>
            <Text style={styles.goal} numberOfLines={2}>{title}</Text>

            {!onExtra ? (
                <Animated.View key={index} entering={FadeInRight.springify().damping(20)} style={styles.page}>
                    <Text style={styles.q}>{current.q}</Text>
                    <View style={styles.options}>
                        {current.opts.map((opt: { value: string; label: string }, i: number) => (
                            <Animated.View key={opt.value} entering={FadeInDown.delay(60 + i * 50).springify().damping(18)}>
                                <ChoiceCard
                                    label={opt.label}
                                    selected={current.val === opt.value}
                                    onPress={() => pick(opt.value)}
                                />
                            </Animated.View>
                        ))}
                    </View>
                    <CoachLine text="고르면 바로 다음 질문으로 넘어가요. 답할수록 내 하루에 맞는 코스가 나와요." style={styles.coach} />
                </Animated.View>
            ) : (
                <Animated.View key="extra" entering={FadeInRight.springify().damping(20)} style={styles.page}>
                    <Text style={styles.q}>감독관이 더 알아 두면{'\n'}좋은 게 있나요?</Text>
                    <Text style={styles.sub}>없으면 비워 두고 넘어가도 돼요.</Text>
                    <TextInput
                        style={[styles.input, S4.card, focus && styles.inputFocus]}
                        placeholder="예: 무릎이 안 좋아요, 야근이 많아요"
                        placeholderTextColor={V4.ink4}
                        value={userContext}
                        onChangeText={setUserContext}
                        multiline
                        editable={!loading}
                        onFocus={() => setFocus(true)}
                        onBlur={() => setFocus(false)}
                        accessibilityLabel="감독관에게 덧붙일 말"
                    />
                    <Button
                        label={loadingAdditional ? '추가 질문을 만드는 중...' : '다음'}
                        onPress={handleNext}
                        loading={loadingAdditional}
                        disabled={busy}
                    />
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 10, marginTop: 10 },
    goal: { ...T.small, fontSize: 13, color: V4.ink2 },

    page: { gap: 16 },
    q: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink },
    sub: { ...T.body, color: V4.ink2, marginTop: -8 },
    options: { gap: 12, marginTop: 6 },
    coach: { marginTop: 10 },

    input: {
        ...T.body, color: V4.ink,
        backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 18, paddingVertical: 16, minHeight: 120, textAlignVertical: 'top',
    },
    inputFocus: { borderColor: V4.red },
});
