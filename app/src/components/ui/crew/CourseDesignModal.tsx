import React, { useEffect, useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    Easing,
    FadeInDown,
    FadeOutUp,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { SURVEY_OPTIONS } from '@/hooks/goal/useCreateGoal';
import { useCrewCourseDesign } from '@/hooks/crew/useCrewCourseDesign';
import GoalResultStep from '@/components/ui/goal/steps/GoalResultStep2';

import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { L4, R4, S4, T, V4 } from '@/constants/v4';
import { PickChip, SaysLine, StepBar } from './CrewKit';
import IconButton from '@components/v4/IconButton';

interface CourseDesignModalProps {
    visible: boolean;
    crewId: number;
    goalTitle: string;
    onClose: () => void;
    onSuccess: () => void;
}

const rise = (i: number) => FadeInDown.delay(60 + i * 55).springify().damping(18).stiffness(170);

const GEN_LINES = [
    '크루 목표를 읽는 중',
    '생활 패턴에 맞춰 보는 중',
    '어려운 시간대를 피해 가는 중',
    '레이스 코스를 그리는 중',
];

/**
 * 코스를 짜는 동안 — 도는 스피너 대신 빛이 숨을 쉰다.
 * 상태 문구는 몇 초마다 아래에서 올라와 바뀐다. 기다림이 멈춰 있지 않다는 신호.
 */
function GeneratingScreen() {
    const breath = useSharedValue(0);
    const [line, setLine] = useState(0);

    useEffect(() => {
        breath.value = withRepeat(
            withSequence(
                withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
                withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
            ),
            -1,
            false,
        );
        const t = setInterval(() => setLine((p) => (p + 1) % GEN_LINES.length), 1900);
        return () => clearInterval(t);
    }, [breath]);

    const glow = useAnimatedStyle(() => ({
        opacity: 0.55 + 0.45 * breath.value,
        transform: [{ scale: 0.9 + 0.18 * breath.value }],
    }));
    const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * breath.value }] }));

    return (
        <View style={styles.gen}>
            <View style={styles.genStage}>
                <Animated.View style={[styles.genGlow, glow]}>
                    <Aura height={320} strength={1.6} fade={null} />
                </Animated.View>
                <Animated.View style={[styles.genCore, S4.red, core]}>
                    <Ionicons name="sparkles" size={34} color={V4.onRed} />
                </Animated.View>
            </View>
            <Text style={styles.genTitle}>AI 감독관이 코스 설계 중</Text>
            <View style={styles.genLineSlot}>
                <Animated.Text
                    key={line}
                    entering={FadeInDown.springify().damping(18)}
                    exiting={FadeOutUp.duration(160)}
                    style={styles.genLine}
                >
                    {GEN_LINES[line]}…
                </Animated.Text>
            </View>
        </View>
    );
}

export default function CourseDesignModal({ visible, crewId, goalTitle, onClose, onSuccess }: CourseDesignModalProps) {
    const insets = useSafeAreaInsets();
    const [focusNote, setFocusNote] = useState(false);
    const [customTexts, setCustomTexts] = useState<Record<string, string>>({});
    const [focusQ, setFocusQ] = useState<string | null>(null);

    const design = useCrewCourseDesign(crewId, goalTitle, () => {
        design.reset();
        onSuccess();
    });

    const handleClose = () => {
        design.reset();
        setCustomTexts({});
        onClose();
    };

    const stepAt = design.step === 'survey' ? 1 : design.step === 'done' ? 3 : 2;

    const isComplete = !!(
        design.lifestyle &&
        design.availableTime &&
        design.hardTime &&
        design.experienceLevel &&
        design.pastAttempt &&
        design.motivation
    );

    const renderHeader = (title: string, showClose = true) => (
        <>
            <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                <IconButton icon="chevron-back" onPress={showClose ? handleClose : design.handleBackToSurvey} />
                <Text style={styles.barTitle}>{title}</Text>
                <View style={styles.iconSlot} />
            </View>
            {/* 설문 → 정밀 진단 → 코스 선택. 넘어갈 때마다 칸이 차오른다 */}
            <View style={styles.stepBar}>
                <StepBar total={3} at={stepAt} />
            </View>
        </>
    );

    const questions: { q: string; options: { value: string; label: string }[]; value: any; set: (v: any) => void }[] = [
        { q: '어떤 상황인가요?', options: SURVEY_OPTIONS.lifestyle, value: design.lifestyle, set: design.setLifestyle },
        { q: '하루 가용 시간은?', options: SURVEY_OPTIONS.availableTime, value: design.availableTime, set: design.setAvailableTime },
        { q: '실천이 어려운 시간대는?', options: SURVEY_OPTIONS.hardTime, value: design.hardTime, set: design.setHardTime },
        { q: '관련 경험 수준은?', options: SURVEY_OPTIONS.experienceLevel, value: design.experienceLevel, set: design.setExperienceLevel },
        { q: '과거 시도 경험은?', options: SURVEY_OPTIONS.pastAttempt, value: design.pastAttempt, set: design.setPastAttempt },
        { q: '이번 도전의 핵심 동기는?', options: SURVEY_OPTIONS.motivation, value: design.motivation, set: design.setMotivation },
    ];

    const renderSurveyStep = () => (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
            {renderHeader('나만의 레이스 설계')}
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Animated.View entering={rise(0)}>
                    <SaysLine text="크루 목표에 맞게 내 상황을 알려 주세요." />
                </Animated.View>

                <Animated.View entering={rise(1)} style={styles.card}>
                    <Text style={styles.goalLine} numberOfLines={2}>{goalTitle}</Text>
                    {questions.map((item) => (
                        <View key={item.q} style={styles.question}>
                            <Text style={styles.qText}>{item.q}</Text>
                            <View style={styles.options}>
                                {item.options.map((opt) => (
                                    <PickChip
                                        key={opt.value}
                                        label={opt.label}
                                        active={item.value === opt.value}
                                        onPress={() => item.set(opt.value)}
                                    />
                                ))}
                            </View>
                        </View>
                    ))}
                </Animated.View>

                <Animated.View entering={rise(2)} style={styles.noteBlock}>
                    <Text style={styles.noteLabel}>감독관에게 전달할 추가 메모</Text>
                    <TextInput
                        style={[styles.note, focusNote && styles.noteFocus]}
                        placeholder="예: 무릎이 약해요, 야근이 잦아요..."
                        placeholderTextColor={V4.ink3}
                        value={design.extraNote}
                        onChangeText={design.setExtraNote}
                        multiline
                        editable={!design.loadingAdditional}
                        onFocus={() => setFocusNote(true)}
                        onBlur={() => setFocusNote(false)}
                    />
                </Animated.View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <Button
                    label={design.loadingAdditional ? '추가 질문을 만드는 중' : '다음'}
                    loading={design.loadingAdditional}
                    disabled={!isComplete || design.loadingAdditional}
                    onPress={design.handleNextToAdditional}
                    style={styles.footBtn}
                />
            </View>
        </KeyboardAvoidingView>
    );

    const pickAnswer = (id: string, opt: string) => {
        setCustomTexts((p) => ({ ...p, [id]: '' }));
        design.handleSelectAnswer(id, opt);
    };
    const typeAnswer = (id: string, text: string) => {
        setCustomTexts((p) => ({ ...p, [id]: text }));
        design.handleSelectAnswer(id, text);
    };

    const renderAdditionalStep = () => (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
            {renderHeader('AI 감독관의 정밀 진단', false)}
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Animated.View entering={rise(0)}>
                    <SaysLine text="조금만 더 알려 주면 내 상황에 맞는 코스가 나와요." />
                </Animated.View>

                {design.additionalQuestions.length > 0 && (
                    <Animated.View entering={rise(1)} style={styles.card}>
                        {design.additionalQuestions.map((q, idx) => (
                            <View key={q.id} style={styles.question}>
                                <Text style={styles.qText}>
                                    <Text style={styles.qNo}>Q{idx + 1}  </Text>
                                    {q.question}
                                </Text>
                                <View style={styles.options}>
                                    {q.options.map((opt: string) => (
                                        <PickChip
                                            key={opt}
                                            label={opt}
                                            active={design.additionalAnswers[q.id] === opt && !customTexts[q.id]}
                                            onPress={() => pickAnswer(q.id, opt)}
                                        />
                                    ))}
                                </View>
                                {q.allowCustomInput && (
                                    <TextInput
                                        style={[styles.custom, focusQ === q.id && styles.noteFocus]}
                                        placeholder="직접 입력"
                                        placeholderTextColor={V4.ink3}
                                        value={customTexts[q.id] ?? ''}
                                        onChangeText={(t) => typeAnswer(q.id, t)}
                                        onFocus={() => setFocusQ(q.id)}
                                        onBlur={() => setFocusQ(null)}
                                    />
                                )}
                            </View>
                        ))}
                    </Animated.View>
                )}

                <Press scale={0.96} onPress={design.handleGenerate} disabled={design.loading} style={styles.skipBtn}>
                    <Text style={styles.skipText}>건너뛰고 바로 설계하기</Text>
                </Press>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <Button
                    label="코스 설계 시작"
                    onPress={design.handleGenerate}
                    disabled={design.loading || design.loadingAdditional}
                    loading={design.loading}
                    style={styles.footBtn}
                />
            </View>
        </KeyboardAvoidingView>
    );

    const renderGeneratingStep = () => (
        <>
            {renderHeader('코스 설계 중', false)}
            <GeneratingScreen />
        </>
    );

    const renderDoneStep = () => (
        <>
            {renderHeader('코스 선택', false)}
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                <GoalResultStep
                    goal={design.crewGoal}
                    candidates={design.candidates}
                    loadingCandidates={design.loadingCandidates}
                    handleSelectCandidates={design.handleSelectCandidates}
                    handleRegenerate={design.handleRegenerateCandidates}
                    handleBack={design.handleBackToSurvey}
                    userContext={[
                        `목표: ${goalTitle}`,
                        design.lifestyle && `생활: ${design.lifestyle}`,
                        design.availableTime && `가능 시간: ${design.availableTime}`,
                        design.hardTime && `힘든 시간: ${design.hardTime}`,
                        design.experienceLevel && `경험: ${design.experienceLevel}`,
                        design.pastAttempt && `과거 시도: ${design.pastAttempt}`,
                        design.motivation && `동기: ${design.motivation}`,
                    ].filter(Boolean).join(', ')}
                    onComplete={onSuccess}
                />
            </ScrollView>
        </>
    );

    const renderStep = () => {
        switch (design.step) {
            case 'survey':     return renderSurveyStep();
            case 'additional': return renderAdditionalStep();
            case 'generating': return renderGeneratingStep();
            case 'done':       return renderDoneStep();
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={handleClose}>
            <View style={styles.root}>
                <Aura height={insets.top + 300} />
                {renderStep()}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
    iconSlot: { width: 40 },
    barTitle: { flex: 1, textAlign: 'center', ...T.h, fontSize: 17, color: V4.ink },

    scroll: { paddingHorizontal: L4.pad, paddingTop: 14, paddingBottom: 40, gap: 14 },
    stepBar: { paddingHorizontal: L4.pad, marginTop: 6 },

    card: {
        backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        padding: 18, gap: 18, ...S4.card,
    },
    goalLine: { ...T.small, color: V4.ink3 },
    question: { gap: 10 },
    qNo: { fontFamily: 'WantedSans-Bold', color: V4.red },
    qText: { ...T.bodyB, fontSize: 15, lineHeight: 21, color: V4.ink },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    noteBlock: { gap: 10, marginTop: 4 },
    noteLabel: { ...T.bodyB, fontFamily: 'WantedSans-Bold', color: V4.ink, paddingHorizontal: 4 },
    note: {
        ...T.body, fontSize: 15, color: V4.ink, minHeight: 58, textAlignVertical: 'top',
        backgroundColor: V4.bg, borderRadius: 22, borderCurve: 'continuous', borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 18, paddingTop: 17, paddingBottom: 15,
    },
    noteFocus: { borderColor: V4.red },
    custom: {
        ...T.body, color: V4.ink,
        backgroundColor: V4.surface, borderRadius: R4.md, borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 12,
    },
    skipBtn: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 10 },
    skipText: { ...T.small, color: V4.ink3, textDecorationLine: 'underline' },

    footer: { paddingHorizontal: L4.pad, paddingTop: 10 },
    footBtn: { height: 58 },

    gen: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
    genStage: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
    genGlow: { position: 'absolute', width: 320, height: 320, left: -50, top: -50 },
    genCore: {
        width: 92, height: 92, borderRadius: 46, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    genTitle: { ...T.h, color: V4.ink, marginTop: 18, textAlign: 'center' },
    genLineSlot: { height: 24, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
    genLine: { ...T.body, color: V4.ink3, textAlign: 'center' },
});
