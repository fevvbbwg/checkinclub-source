import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Button from '@components/v4/Button';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

/** 카드 안 선택지 — 회색 알약, 고르면 먹색으로 바뀐다 */
function Pill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    return (
        <Press
            scale={0.94}
            haptic="select"
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.pill, selected && styles.pillOn]}
        >
            <Text style={[styles.pillText, selected && styles.pillTextOn]}>{label}</Text>
        </Press>
    );
}

interface GoalAdditionalStepProps {
    title: string;
    additionalQuestions: any[];
    additionalAnswers: Record<string, string>;
    handleSelectAnswer: (id: string, opt: string) => void;
    loading: boolean;
    loadingAdditional: boolean;
    /** 위쪽 바에 뒤로가기가 없는 곳(크루 코스 설계)에서만 넘긴다 */
    handleBack?: () => void;
    handleCreate: () => void;
}

/** 설문 다음의 추가 질문. 질문마다 흰 카드 하나 — 번호 · 알약 선택지 · 직접 입력 */
export default function GoalAdditionalStep({
    title, additionalQuestions, additionalAnswers, handleSelectAnswer,
    loading, loadingAdditional, handleBack, handleCreate,
}: GoalAdditionalStepProps) {
    const [customTexts, setCustomTexts] = useState<Record<string, string>>({});
    const [focused, setFocused] = useState<string | null>(null);

    const handleChipPress = (id: string, opt: string) => {
        setCustomTexts((prev) => ({ ...prev, [id]: '' }));
        handleSelectAnswer(id, opt);
    };
    const handleCustomInput = (id: string, text: string) => {
        setCustomTexts((prev) => ({ ...prev, [id]: text }));
        handleSelectAnswer(id, text);
    };

    const busy = loading || loadingAdditional;

    return (
        <View style={styles.wrap}>
            {!!handleBack && (
                <Press scale={0.94} onPress={handleBack} style={styles.backRow} hitSlop={8} accessibilityRole="button">
                    <Ionicons name="chevron-back" size={16} color={V4.ink2} />
                    <Text style={styles.backText}>이전으로</Text>
                </Press>
            )}
            <Animated.View entering={rise(0)}>
                <Text style={styles.title}>조금만 더 알려주세요</Text>
                <Text style={styles.sub}>답할수록 내 상황에 맞는 코스가 나와요.</Text>
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.goalRow}>
                <Text style={styles.goalTitle} numberOfLines={2}>{title}</Text>
                <Text style={styles.goalLabel}>설계할 목표</Text>
            </Animated.View>

            {additionalQuestions.map((q, idx) => (
                <Animated.View key={q.id} entering={rise(idx + 2)}>
                    <Card padding={20}>
                        <View style={styles.qHead}>
                            <Text style={styles.qNo}>Q{idx + 1}</Text>
                            <Text style={styles.qText}>{q.question}</Text>
                        </View>
                        <View style={styles.pills}>
                            {q.options.map((opt: string) => (
                                <Pill
                                    key={opt}
                                    label={opt}
                                    selected={additionalAnswers[q.id] === opt && !customTexts[q.id]}
                                    onPress={() => handleChipPress(q.id, opt)}
                                />
                            ))}
                        </View>
                        {q.allowCustomInput && (
                            <TextInput
                                style={[styles.input, focused === q.id && styles.inputFocus]}
                                placeholder="직접 입력..."
                                placeholderTextColor={V4.ink4}
                                value={customTexts[q.id] ?? ''}
                                onChangeText={(text) => handleCustomInput(q.id, text)}
                                onFocus={() => setFocused(q.id)}
                                onBlur={() => setFocused(null)}
                            />
                        )}
                    </Card>
                </Animated.View>
            ))}

            <Animated.View entering={rise(additionalQuestions.length + 2)} style={styles.actions}>
                <Button label="AI 코스 설계 시작" onPress={handleCreate} loading={loading} disabled={busy} />
                <Button label="건너뛰고 바로 설계하기" variant="secondary" onPress={handleCreate} disabled={busy} />
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 14, marginTop: 10 },
    backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', paddingVertical: 4 },
    backText: { ...T.small, color: V4.ink2 },
    title: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink },
    sub: { ...T.body, color: V4.ink2, marginTop: 8 },

    goalRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.bg, borderRadius: R4.full, paddingHorizontal: 16, paddingVertical: 10,
    },
    goalTitle: { flex: 1, ...T.small, fontSize: 13, color: V4.ink },
    goalLabel: { ...T.caption, color: V4.ink3 },

    qHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 14 },
    qNo: { ...T.bodyB, color: V4.red },
    qText: { flex: 1, ...T.bodyB, color: V4.ink },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pill: {
        minHeight: 40, justifyContent: 'center',
        paddingHorizontal: 16, borderRadius: R4.full, backgroundColor: V4.surface,
    },
    pillOn: { backgroundColor: V4.ink },
    pillText: { ...T.small, color: V4.ink2 },
    pillTextOn: { fontFamily: 'WantedSans-SemiBold', color: V4.bg },
    input: {
        ...T.body, color: V4.ink, marginTop: 12,
        backgroundColor: V4.surface, borderRadius: R4.md, borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 13,
    },
    inputFocus: { backgroundColor: V4.bg, borderColor: V4.red },

    actions: { gap: 10, marginTop: 6 },
});
