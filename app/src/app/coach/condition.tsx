import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import ChikiSays from '@components/coach/ChikiSays';
import { CardTitle } from '@components/coach/CoachTabs';
import { rise } from '@components/ui/profile/settings/SettingsKit';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// 점수는 서버 규칙과 맞춘다: 4 이상 평소대로 3개, 3이면 2개, 2 이하면 1개
const MOODS: { score: number; icon: IconName; label: string; plan: string; detail: string }[] = [
    { score: 5, icon: 'flame', label: '힘이 나요', plan: '먼저 할 일 최대 3개', detail: '평소 분량대로 달려요' },
    { score: 3, icon: 'partly-sunny', label: '보통이에요', plan: '먼저 할 일 최대 2개', detail: '무리하지 않게 하나 줄여요' },
    { score: 2, icon: 'rainy', label: '지쳐요', plan: '먼저 할 일 1개', detail: '하나만 해도 오늘 몫으로 쳐요' },
];
const TIMES = ['15분', '40분', '1시간', '그 이상'];
const EVENTS = ['회식', '야근', '마감'];

const moodOf = (score: number) => (score >= 4 ? 5 : score === 3 ? 3 : 2);

export default function ConditionScreen() {
    const { from } = useLocalSearchParams<{ from?: string }>();
    const [loading, setLoading] = useState(true);
    const [score, setScore] = useState<number | null>(null);
    const [time, setTime] = useState<string | null>(null);
    const [event, setEvent] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useFocusEffect(useCallback(() => {
        coachService.getTodayCondition()
            .then((c) => {
                if (!c) return;
                setScore(moodOf(c.score));
                setTime(TIMES.find((t) => c.note?.includes(`시간 ${t}`)) ?? null);
                setEvent(EVENTS.find((e) => c.note?.includes(e)) ?? null);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []));

    const done = () => {
        if (from === 'briefing') router.back();
        else router.replace('/coach/briefing' as any);
    };

    const save = async () => {
        if (score == null) return;
        setSaving(true);
        setError(null);
        // 시간과 특별한 일은 규칙에는 쓰지 않고, AI 가 참고하도록 메모로 남긴다
        const note = [time && `쓸 수 있는 시간 ${time}`, event].filter(Boolean).join(' · ');
        try {
            await coachService.saveTodayCondition(score, note);
            done();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    const picked = MOODS.find((m) => m.score === score);

    return (
        <Screen
            showBack
            title="오늘 컨디션"
            right={<Press scale={0.95} onPress={done} accessibilityLabel="건너뛰기"><Text style={styles.skip}>건너뛰기</Text></Press>}
        >
            {loading ? <ActivityIndicator color={V4.red} style={styles.spinner} /> : (
                <>
                    <Animated.View entering={rise(0)}>
                        <ChikiSays text="오늘은 어때요? 30초면 돼요. 답은 오늘 계획에만 써요." />
                    </Animated.View>

                    <Animated.View entering={rise(1)}>
                        <Card>
                            <CardTitle icon="happy" title="기분은요" />
                            <View style={styles.moods}>
                                {MOODS.map((m) => {
                                    const on = m.score === score;
                                    return (
                                        <Press
                                            key={m.score}
                                            scale={0.95}
                                            haptic="select"
                                            onPress={() => setScore(m.score)}
                                            style={[styles.mood, on && styles.moodOn]}
                                            accessibilityLabel={m.label}
                                            accessibilityState={{ selected: on }}
                                        >
                                            <Ionicons name={m.icon} size={28} color={on ? V4.red : V4.ink3} />
                                            <Text style={[styles.moodLabel, on && styles.moodLabelOn]}>{m.label}</Text>
                                        </Press>
                                    );
                                })}
                            </View>
                        </Card>
                    </Animated.View>

                    <Animated.View entering={rise(2)}>
                        <Card>
                            <CardTitle icon="time" color="#4D8DFF" title="오늘 쓸 수 있는 시간" />
                            <View style={styles.chips}>
                                {TIMES.map((t) => <Chip key={t} label={t} active={time === t} onPress={() => setTime(time === t ? null : t)} />)}
                            </View>
                        </Card>
                    </Animated.View>

                    <Animated.View entering={rise(3)}>
                        <Card>
                            <CardTitle icon="calendar" color="#E8A317" title="오늘 특별한 일이 있나요" />
                            <View style={styles.chips}>
                                <Chip label="없어요" active={event == null} onPress={() => setEvent(null)} />
                                {EVENTS.map((e) => <Chip key={e} label={e} active={event === e} onPress={() => setEvent(event === e ? null : e)} />)}
                            </View>
                        </Card>
                    </Animated.View>

                    {picked && (
                        <Animated.View entering={rise(0)}>
                            <Card>
                                <CardTitle icon="sparkles" color="#B05CE0" title="오늘 계획이 이렇게 바뀌어요" />
                                <Text style={styles.plan}>{picked.plan}</Text>
                                <Text style={styles.detail}>{picked.detail}</Text>
                            </Card>
                        </Animated.View>
                    )}

                    {!!error && <Text style={styles.error}>{error}</Text>}
                    <Button label="이대로 저장" icon="checkmark" onPress={save} loading={saving} disabled={score == null} />
                    {score == null && <Text style={styles.hint}>기분을 고르면 저장할 수 있어요</Text>}
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    spinner: { marginTop: 80 },
    skip: { ...T.bodyB, color: V4.ink2, paddingHorizontal: 8, paddingVertical: 10 },
    moods: { flexDirection: 'row', gap: 8 },
    mood: {
        flex: 1,
        alignItems: 'center',
        gap: 6,
        paddingVertical: 16,
        borderRadius: R4.md,
        borderCurve: 'continuous',
        backgroundColor: V4.surface,
        borderWidth: 1.5,
        borderColor: 'transparent',
    },
    moodOn: { backgroundColor: V4.redSoft, borderColor: V4.red },
    moodLabel: { ...T.small, color: V4.ink2 },
    moodLabelOn: { fontFamily: 'WantedSans-SemiBold', color: V4.ink },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    plan: { ...T.h, color: V4.ink, fontVariant: ['tabular-nums'] },
    detail: { ...T.body, color: V4.ink2, marginTop: 2 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
    hint: { ...T.small, color: V4.ink3, textAlign: 'center' },
});
