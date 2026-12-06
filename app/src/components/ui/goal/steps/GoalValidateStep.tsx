import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { GoalValidationResponse } from '@/types/goal';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import Aura from '@components/v4/Aura';
import { R4, T, V4 } from '@/constants/v4';

interface Props {
    validation: GoalValidationResponse;
    title: string;
    setTitle: (v: string) => void;
    applyRefinedGoal: () => void;
    handleBack: () => void;
    handleNext: () => void;
}

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

/** 점검 결과 한 줄 — 통과는 초록 점 '좋음', 아니면 산호빛 마름모 '주의' */
function Verdict({ ok }: { ok: boolean }) {
    return (
        <View style={styles.verdict}>
            {ok ? <View style={styles.okDot} /> : <View style={styles.warnDiamond} />}
            <Text style={[styles.verdictText, { color: ok ? V4.ok : V4.coral }]}>{ok ? '좋음' : '주의'}</Text>
        </View>
    );
}

/**
 * AI 가 다듬은 문장을 먼저 보여 주고, 바꿀지 그대로 쓸지 고르게 한다.
 * 내 문장은 그 자리에서 고칠 수 있다.
 */
export default function GoalValidateStep({ validation, title, setTitle, applyRefinedGoal, handleNext }: Props) {
    const checks = validation.principleChecks ?? [];
    const refined = validation.refinedGoal;
    const score = validation.score ?? 0;
    const [focus, setFocus] = useState(false);
    const hasSuggestion = !!refined?.title?.trim() && refined.title.trim() !== title.trim();

    const takeSuggestion = () => {
        applyRefinedGoal();
        handleNext();
    };

    return (
        <View style={styles.wrap}>
            <Animated.Text entering={rise(0)} style={styles.title}>
                {hasSuggestion ? '이렇게 다듬어 볼까요?' : '목표를 점검했어요'}
            </Animated.Text>

            <Animated.View entering={rise(1)}>
                <Card padding={20} style={styles.suggest}>
                    <Aura height={200} strength={0.8} fade={null} />
                    <Text style={styles.suggestLabel}>{hasSuggestion ? '체키의 제안' : '내 목표'}</Text>
                    {hasSuggestion && <Text style={styles.suggestText}>{refined!.title}</Text>}

                    <View style={[styles.mine, focus && styles.mineFocus]}>
                        {hasSuggestion && <Text style={styles.mineLabel}>내 문장</Text>}
                        <TextInput
                            style={styles.mineInput}
                            value={title}
                            onChangeText={setTitle}
                            placeholder="목표를 입력해 주세요"
                            placeholderTextColor={V4.ink4}
                            multiline
                            onFocus={() => setFocus(true)}
                            onBlur={() => setFocus(false)}
                            accessibilityLabel="내 목표 문장"
                        />
                    </View>

                    {(refined?.metric || refined?.targetValue != null || refined?.durationDays != null) && (
                        <View style={styles.chipRow}>
                            {!!refined?.metric && <View style={styles.chip}><Text style={styles.chipText}>지표 · {refined.metric}</Text></View>}
                            {refined?.targetValue != null && (
                                <View style={styles.chip}><Text style={styles.chipText}>목표 · {refined.targetValue}{refined.unit ?? ''}</Text></View>
                            )}
                            {refined?.durationDays != null && <View style={styles.chip}><Text style={styles.chipText}>기간 · {refined.durationDays}일</Text></View>}
                        </View>
                    )}

                    {!!refined?.rationale && <Text style={styles.rationale}>{refined.rationale}</Text>}

                    <Button
                        label={hasSuggestion ? '이 문장으로 바꾸기' : '이 목표로 계속'}
                        onPress={hasSuggestion ? takeSuggestion : handleNext}
                        disabled={!hasSuggestion && !title.trim()}
                        style={styles.apply}
                    />
                </Card>
            </Animated.View>

            {checks.length > 0 && (
                <Animated.View entering={rise(2)}>
                    <Card padding={0}>
                        <View style={styles.scoreRow}>
                            <Text style={styles.scoreLabel}>SMART 점검</Text>
                            <Text style={styles.scoreValue}>{score}점</Text>
                        </View>
                        {checks.map((c, i) => (
                            <Animated.View key={c.key} entering={rise(i + 3)} style={styles.checkRow}>
                                <View style={styles.flex}>
                                    <Text style={styles.checkLabel}>{c.label}</Text>
                                    {!!c.reason && <Text style={styles.checkReason}>{c.reason}</Text>}
                                </View>
                                <Verdict ok={c.passed} />
                            </Animated.View>
                        ))}
                    </Card>
                </Animated.View>
            )}

            {!!validation.clarifyingQuestion && (
                <Animated.View entering={rise(4)} style={styles.note}>
                    <Ionicons name="help-circle-outline" size={16} color={V4.ink2} />
                    <Text style={styles.noteText}>{validation.clarifyingQuestion}</Text>
                </Animated.View>
            )}

            {hasSuggestion && (
                <Animated.View entering={rise(5)}>
                    <Press scale={0.96} onPress={handleNext} disabled={!title.trim()} style={styles.keep} accessibilityRole="button">
                        <Text style={styles.keepText}>내 문장 그대로 쓰기</Text>
                    </Press>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    wrap: { gap: 16, marginTop: 10 },
    title: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink },

    suggest: { overflow: 'hidden', gap: 12 },
    suggestLabel: { ...T.caption, fontSize: 12, color: V4.red },
    suggestText: { ...T.title, fontSize: 20, lineHeight: 28, color: V4.ink },
    mine: {
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: 14, paddingVertical: 10,
    },
    mineFocus: { borderColor: V4.red, backgroundColor: V4.bg },
    mineLabel: { ...T.caption, color: V4.ink3 },
    mineInput: { ...T.body, color: V4.ink2, padding: 0, marginTop: 2, textAlignVertical: 'top' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 5 },
    chipText: { ...T.caption, color: V4.ink2 },
    rationale: { ...T.small, color: V4.ink2 },
    apply: { marginTop: 4 },

    scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
    scoreLabel: { ...T.caption, color: V4.ink3 },
    scoreValue: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    checkRow: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        marginHorizontal: 20, paddingVertical: 14,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    checkLabel: { ...T.bodyB, color: V4.ink },
    checkReason: { ...T.small, color: V4.ink3, marginTop: 2 },
    verdict: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    okDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V4.ok },
    warnDiamond: { width: 8, height: 8, backgroundColor: V4.coral, transform: [{ rotate: '45deg' }] },
    verdictText: { ...T.caption, fontSize: 12 },

    note: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: V4.bg, borderRadius: R4.md, padding: 14,
    },
    noteText: { flex: 1, ...T.small, color: V4.ink2 },

    keep: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
    keepText: { ...T.bodyB, color: V4.ink },
});
