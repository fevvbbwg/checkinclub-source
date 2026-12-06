import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Chip from '@components/v4/Chip';
import { DEFAULT_EXAMPLES, GOAL_EXAMPLES } from '@utils/goalDraft';
import { R4, S4, Spring, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface GoalInputStepProps {
    title: string;
    setTitle: (text: string) => void;
    category: string;
    setCategory: (val: string) => void;
    categories: string[];
    startDate: Date | null;
    setStartDate: (date: Date) => void;
    targetDate: Date | null;
    setTargetDate: (date: Date) => void;
    showStartDatePicker: boolean;
    setShowStartDatePicker: (show: boolean) => void;
    showTargetDatePicker: boolean;
    setShowTargetDatePicker: (show: boolean) => void;
    handleNext: () => void;
    loading?: boolean;
    onClose: () => void;
}

const DURATIONS = [
    { label: '1개월', months: 1 },
    { label: '3개월', months: 3 },
    { label: '6개월', months: 6 },
];

const rise = (i: number) => FadeInDown.delay(40 + i * 60).springify().damping(18);

function addMonths(from: Date, months: number) {
    return new Date(from.getFullYear(), from.getMonth() + months, from.getDate());
}

function sameDay(a: Date | null, b: Date | null) {
    return !!a && !!b && a.toDateString() === b.toDateString();
}

function formatDisplayDate(date: Date | null) {
    if (!date) return '날짜를 골라 주세요';
    return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function DateRow({ icon, label, date, onPress }: { icon: IconName; label: string; date: Date | null; onPress: () => void }) {
    return (
        <Press scale={0.98} onPress={onPress} style={styles.dateRow}>
            <Ionicons name={icon} size={18} color={V4.ink2} />
            <Text style={styles.dateLabel}>{label}</Text>
            <Text style={[styles.dateText, !date && styles.dateEmpty]}>{formatDisplayDate(date)}</Text>
            <Ionicons name="chevron-forward" size={15} color={V4.ink4} />
        </Press>
    );
}

/**
 * 목표 한 문장을 먼저 받는다. 기간은 칩 하나로 고르고, 날짜와 카테고리는 '세부 설정'을 펼쳐야 보인다.
 */
export default function GoalInputStep({
    title, setTitle,
    category, setCategory, categories,
    startDate, setStartDate,
    targetDate, setTargetDate,
    showStartDatePicker, setShowStartDatePicker,
    showTargetDatePicker, setShowTargetDatePicker,
    handleNext, loading,
}: GoalInputStepProps) {
    const [focus, setFocus] = useState<'title' | 'category' | null>(null);
    const [more, setMore] = useState(false);
    const turn = useSharedValue(0);

    const base = startDate ?? new Date();

    // 기간은 3개월을 기본으로 깔아 둔다 — 가장 흔한 답이고, 칩 하나로 바꿀 수 있다
    useEffect(() => {
        if (!targetDate) setTargetDate(addMonths(base, 3));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        turn.value = withSpring(more ? 1 : 0, Spring.snappy);
    }, [more, turn]);
    const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));

    const examples = GOAL_EXAMPLES[category.trim()] ?? DEFAULT_EXAMPLES;
    const presetOn = DURATIONS.some((d) => sameDay(targetDate, addMonths(base, d.months)));

    return (
        <View style={styles.wrap}>
            <Animated.Text entering={rise(0)} style={styles.title}>{'이루고 싶은 걸\n한 문장으로 써 주세요'}</Animated.Text>

            <Animated.View entering={rise(1)} style={styles.block}>
                <TextInput
                    style={[styles.input, S4.card, focus === 'title' && styles.inputFocus]}
                    placeholder="예: 연말까지 토익 850점 넘기기"
                    placeholderTextColor={V4.ink4}
                    value={title}
                    onChangeText={setTitle}
                    multiline
                    onFocus={() => setFocus('title')}
                    onBlur={() => setFocus(null)}
                    accessibilityLabel="목표 문장"
                />
                <View style={styles.chips}>
                    {examples.map((e) => (
                        <Chip key={e} label={e} active={title.trim() === e} onPress={() => setTitle(e)} />
                    ))}
                </View>
            </Animated.View>

            <Animated.View entering={rise(2)} style={styles.block}>
                <Text style={styles.label}>얼마나 걸릴까요</Text>
                <View style={styles.chips}>
                    {DURATIONS.map((d) => (
                        <Chip
                            key={d.label}
                            label={d.label}
                            active={sameDay(targetDate, addMonths(base, d.months))}
                            onPress={() => setTargetDate(addMonths(base, d.months))}
                        />
                    ))}
                    <Chip label="직접" active={!presetOn && !!targetDate} onPress={() => { setMore(true); setShowTargetDatePicker(true); }} />
                </View>
                <Text style={styles.hint}>{formatDisplayDate(targetDate)}까지</Text>
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <Press scale={0.99} haptic="select" onPress={() => setMore((v) => !v)} style={styles.moreRow} accessibilityRole="button" accessibilityState={{ expanded: more }}>
                    <View style={styles.flex}>
                        <Text style={styles.moreTitle}>세부 설정</Text>
                        <Text style={styles.moreSub}>시작일 · 마감일 · 카테고리</Text>
                    </View>
                    <Animated.View style={chevron}>
                        <Ionicons name="chevron-down" size={18} color={V4.ink2} />
                    </Animated.View>
                </Press>
            </Animated.View>

            {more && (
                <Animated.View entering={FadeIn.duration(180)} style={styles.more}>
                    <View style={styles.block}>
                        <DateRow icon="calendar-outline" label="시작일" date={startDate} onPress={() => setShowStartDatePicker(true)} />
                        {showStartDatePicker && (
                            <DateTimePicker
                                value={startDate ?? new Date()}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                                accentColor={V4.red}
                                minimumDate={new Date()}
                                onChange={(_, date) => { setShowStartDatePicker(false); if (date) setStartDate(date); }}
                            />
                        )}
                        <DateRow icon="flag-outline" label="마감일" date={targetDate} onPress={() => setShowTargetDatePicker(true)} />
                        {showTargetDatePicker && (
                            <DateTimePicker
                                value={targetDate ?? new Date()}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                                accentColor={V4.red}
                                minimumDate={startDate ?? new Date()}
                                onChange={(_, date) => { setShowTargetDatePicker(false); if (date) setTargetDate(date); }}
                            />
                        )}
                    </View>

                    <View style={styles.block}>
                        <Text style={styles.label}>카테고리</Text>
                        {categories.length > 0 && (
                            <View style={styles.chips}>
                                {categories.map((c) => {
                                    const on = category.trim() === c;
                                    return <Chip key={c} label={c} active={on} onPress={() => setCategory(on ? '' : c)} />;
                                })}
                            </View>
                        )}
                        <TextInput
                            style={[styles.inputSmall, focus === 'category' && styles.inputFocus]}
                            placeholder="새 카테고리 입력 (예: 운동, 공부, 취미)"
                            placeholderTextColor={V4.ink4}
                            value={category}
                            onChangeText={setCategory}
                            maxLength={20}
                            onFocus={() => setFocus('category')}
                            onBlur={() => setFocus(null)}
                        />
                    </View>
                </Animated.View>
            )}

            <Animated.View entering={rise(4)}>
                <Button
                    label={loading ? '목표를 점검하는 중...' : '다음'}
                    onPress={handleNext}
                    loading={loading}
                    disabled={loading || !title.trim()}
                />
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    wrap: { gap: 22, marginTop: 10 },
    title: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink },
    block: { gap: 12 },
    label: { ...T.h, color: V4.ink },
    hint: { ...T.small, color: V4.ink3 },

    input: {
        ...T.title, fontSize: 19, lineHeight: 27, color: V4.ink, minHeight: 116, textAlignVertical: 'top',
        backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18,
    },
    inputSmall: {
        ...T.body, color: V4.ink,
        backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 13,
    },
    inputFocus: { borderColor: V4.red },

    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    moreRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line, paddingTop: 14,
    },
    moreTitle: { ...T.bodyB, color: V4.ink },
    moreSub: { ...T.small, color: V4.ink3, marginTop: 2 },
    more: { gap: 20 },

    dateRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52,
        backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous', paddingHorizontal: 14,
    },
    dateLabel: { ...T.bodyB, color: V4.ink },
    dateText: { flex: 1, ...T.body, color: V4.ink, textAlign: 'right' },
    dateEmpty: { color: V4.ink3 },
});
