import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated from 'react-native-reanimated';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { CardTitle } from '@components/coach/CoachTabs';
import Radio from '@components/coach/Radio';
import { IconTile, rise, SettingRow, SettingsCard } from '@components/ui/profile/settings/SettingsKit';
import type { Situation, SituationType } from '@/types/coach';
import { R4, T, V4 } from '@/constants/v4';

// 분량은 서버 규칙과 맞춘다: 쉬어 가기는 1개, 나머지는 2개까지
const TYPES: { type: SituationType; icon: React.ComponentProps<typeof IconTile>['icon']; label: string; sub: string; cap: number }[] = [
    { type: 'EXAM', icon: 'school', label: '시험 기간', sub: '먼저 할 일을 2개까지로 줄여요', cap: 2 },
    { type: 'BUSY', icon: 'briefcase', label: '바쁜 시기', sub: '업무나 과제가 몰릴 때 2개까지로 줄여요', cap: 2 },
    { type: 'TRAVEL', icon: 'airplane', label: '여행 · 이동', sub: '이동이 많은 동안 2개까지로 줄여요', cap: 2 },
    { type: 'REST', icon: 'cafe', label: '쉬어 갈래요', sub: '하루 1개만 남기고 쉬어 가요', cap: 1 },
];
const DURATIONS = [{ label: '3일', days: 3 }, { label: '1주', days: 7 }, { label: '2주', days: 14 }];
const MAX_OPEN = 3;

const seoulToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};
const md = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number);
    return `${m}월 ${d}일`;
};

export default function SituationScreen() {
    const [open, setOpen] = useState<Situation[] | null>(null);
    const [type, setType] = useState<SituationType | null>(null);
    const [days, setDays] = useState(7);
    const [saving, setSaving] = useState(false);
    const [ending, setEnding] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        coachService.getSituations().then(setOpen).catch(() => setOpen([]));
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    // 시작일을 포함해 days 일 동안 켠다
    const endDate = addDays(seoulToday(), days - 1);
    const picked = TYPES.find((t) => t.type === type);

    const turnOn = async () => {
        if (!type) return;
        setSaving(true);
        setError(null);
        try {
            await coachService.addSituation(type, endDate);
            setType(null);
            load();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    const turnOff = async (s: Situation) => {
        setEnding(s.situationId);
        setError(null);
        try {
            await coachService.endSituation(s.situationId);
            load();
        } catch (e) {
            setError(errorMessage(e, '끄지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        } finally {
            setEnding(null);
        }
    };

    if (open == null) {
        return <Screen showBack title="상황 모드"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    const full = open.length >= MAX_OPEN;

    return (
        <Screen showBack title="상황 모드" subtitle="알려 주면 그동안 할 일 분량을 상황에 맞춰요">
            {open.length > 0 && (
                <Animated.View entering={rise(0)}>
                    <Card>
                        <CardTitle icon="flag" title="켜져 있어요" />
                        {open.map((s, i) => (
                            <View key={s.situationId} style={[styles.openRow, i > 0 && styles.divider]}>
                                <View style={styles.flex}>
                                    <Text style={styles.openTitle}>{s.label}</Text>
                                    <Text style={styles.openSub}>
                                        {s.active ? `${md(s.endDate)}에 원래대로 돌아가요` : `${md(s.startDate)}부터 ${md(s.endDate)}까지`}
                                    </Text>
                                </View>
                                <Press
                                    scale={0.95}
                                    onPress={() => turnOff(s)}
                                    style={styles.offBtn}
                                    accessibilityLabel={`${s.label} 끄기`}
                                >
                                    {ending === s.situationId
                                        ? <ActivityIndicator size="small" color={V4.ink2} />
                                        : <Text style={styles.offText}>끄기</Text>}
                                </Press>
                            </View>
                        ))}
                    </Card>
                </Animated.View>
            )}

            <Animated.View entering={rise(1)}>
                <Text style={styles.section}>요즘 무슨 일이 있나요?</Text>
                <SettingsCard>
                    {TYPES.map((t, i) => {
                        const on = type === t.type;
                        const already = open.some((s) => s.type === t.type);
                        const blocked = full || already;
                        return (
                            <SettingRow
                                key={t.type}
                                first={i === 0}
                                title={t.label}
                                sub={already ? '이미 켜져 있어요' : t.sub}
                                left={<IconTile icon={t.icon} color={on ? V4.red : V4.ink} />}
                                right={<Radio on={on} />}
                                onPress={blocked ? undefined : () => setType(on ? null : t.type)}
                                disabled={blocked}
                            />
                        );
                    })}
                </SettingsCard>
                {full && <Text style={styles.hint}>상황 모드는 동시에 {MAX_OPEN}개까지 켤 수 있어요</Text>}
            </Animated.View>

            {picked && (
                <Animated.View entering={rise(0)}>
                    <Card>
                        <CardTitle icon="time" color="#4D8DFF" title="얼마나 걸릴까요" />
                        <View style={styles.chips}>
                            {DURATIONS.map((d) => <Chip key={d.label} label={d.label} active={days === d.days} onPress={() => setDays(d.days)} />)}
                        </View>
                        <View style={styles.preview}>
                            <Text style={styles.previewMain}>먼저 할 일 최대 {picked.cap}개</Text>
                            <Text style={styles.previewSub}>{md(endDate)}에 원래대로 돌아가요 · 자동 복귀</Text>
                        </View>
                    </Card>
                </Animated.View>
            )}

            {!!error && <Text style={styles.error}>{error}</Text>}
            {picked && <Button label="이 모드 켜기" icon="checkmark" onPress={turnOn} loading={saving} />}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    section: { ...T.h, color: V4.ink, marginBottom: 10, marginLeft: 4 },
    openRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    openTitle: { ...T.bodyB, color: V4.ink },
    openSub: { ...T.small, color: V4.ink2, marginTop: 2 },
    offBtn: {
        minWidth: 56,
        minHeight: 36,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderRadius: R4.full,
        backgroundColor: V4.surface,
    },
    offText: { ...T.small, color: V4.ink2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    preview: { marginTop: 14, padding: 14, borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.surface, gap: 2 },
    previewMain: { ...T.h, color: V4.ink },
    previewSub: { ...T.small, color: V4.ink2 },
    hint: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 8 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
