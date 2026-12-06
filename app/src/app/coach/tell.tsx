import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import ChikiSays from '@components/coach/ChikiSays';
import { CardTitle } from '@components/coach/CoachTabs';
import { rise } from '@components/ui/profile/settings/SettingsKit';
import { R4, T, V4 } from '@/constants/v4';

const SUGGESTIONS = ['요즘 바빠요', '출퇴근이 길어요', '새 직장에 다녀요', '주말엔 쉬고 싶어요'];
const PERIODS: { label: string; days: number | null }[] = [
    { label: '계속', days: null },
    { label: '1주', days: 7 },
    { label: '1달', days: 30 },
];
const MAX = 100;

const seoulToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};

export default function TellChikiScreen() {
    const [text, setText] = useState('');
    const [days, setDays] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const trimmed = text.trim();

    const save = async () => {
        if (!trimmed) return;
        setSaving(true);
        setError(null);
        try {
            // 기간을 고르면 오늘부터 그날까지 기억한다
            await coachService.addNote(trimmed, days == null ? null : addDays(seoulToday(), days - 1));
            if (router.canGoBack()) router.back();
            else router.replace('/coach/me' as any);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Screen showBack title="체키에게 알려주기">
            <Animated.View entering={rise(0)}>
                <ChikiSays text="기록만으로는 모르는 걸 알려 주세요. 다음 대화와 브리핑부터 참고할게요." />
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Card>
                    <TextInput
                        style={styles.input}
                        value={text}
                        onChangeText={setText}
                        placeholder="예: 다음 주에 출장이 있어요"
                        placeholderTextColor={V4.ink4}
                        multiline
                        maxLength={MAX}
                        autoFocus
                    />
                    <Text style={styles.count}>{trimmed.length}/{MAX}</Text>
                    <View style={styles.chips}>
                        {SUGGESTIONS.map((s) => <Chip key={s} label={s} active={text === s} onPress={() => setText(s)} />)}
                    </View>
                </Card>
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <Card>
                    <CardTitle icon="time" color="#4D8DFF" title="얼마나 기억할까요" />
                    <View style={styles.chips}>
                        {PERIODS.map((p) => <Chip key={p.label} label={p.label} active={days === p.days} onPress={() => setDays(p.days)} />)}
                    </View>
                </Card>
            </Animated.View>

            <Text style={styles.hint}>
                알려 준 내용은 답변을 만들 때 근거로 외부 AI 모델에 전달돼요. 건강이나 돈처럼 민감한 내용은 적지 않는 걸 권해요.
            </Text>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Button label="알려 주기" icon="checkmark" onPress={save} loading={saving} disabled={!trimmed} />
        </Screen>
    );
}

const styles = StyleSheet.create({
    input: {
        ...T.body, color: V4.ink, minHeight: 96, textAlignVertical: 'top',
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous', padding: 12,
    },
    count: { ...T.caption, color: V4.ink3, textAlign: 'right', marginTop: 6, fontVariant: ['tabular-nums'] },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    hint: { ...T.small, color: V4.ink3, marginHorizontal: 4 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
