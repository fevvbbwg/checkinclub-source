import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import ChikiSays from '@components/coach/ChikiSays';
import { CardTitle } from '@components/coach/CoachTabs';
import { rise } from '@components/ui/profile/settings/SettingsKit';
import type { WhatIf } from '@/types/coach';
import { R4, T, V4 } from '@/constants/v4';

const PART_MAX = 40;

function IfThen({ when, then }: { when: string; then: string }) {
    return (
        <View style={styles.ifThen}>
            <View style={styles.part}>
                <Text style={styles.partLabel}>만약</Text>
                <Text style={styles.partText}>{when}</Text>
            </View>
            <Ionicons name="arrow-down" size={14} color={V4.ink4} style={styles.arrow} />
            <View style={styles.part}>
                <Text style={[styles.partLabel, styles.thenLabel]}>그러면</Text>
                <Text style={styles.partText}>{then}</Text>
            </View>
        </View>
    );
}

export default function WhatIfScreen() {
    const [data, setData] = useState<WhatIf | null>(null);
    const [failed, setFailed] = useState(false);
    const [hidden, setHidden] = useState<string[]>([]);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [when, setWhen] = useState('');
    const [then, setThen] = useState('');

    const load = useCallback(() => {
        setFailed(false);
        coachService.getWhatIf().then(setData).catch(() => setFailed(true));
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const add = async (key: string, w: string, t: string, reason?: string | null) => {
        setBusy(key);
        setError(null);
        try {
            await coachService.addWhatIf(w, t, reason);
            if (key === 'custom') { setWhen(''); setThen(''); }
            load();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(null);
        }
    };

    const remove = async (memoryId: number) => {
        setBusy(`plan-${memoryId}`);
        setError(null);
        try {
            await coachService.deleteMemory(memoryId);
            load();
        } catch (e) {
            setError(errorMessage(e, '지우지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        } finally {
            setBusy(null);
        }
    };

    if (failed) {
        return (
            <Screen showBack title="만약 플랜">
                <Card padding={20} style={styles.gap}>
                    <Text style={styles.body}>불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            </Screen>
        );
    }
    if (!data) {
        return <Screen showBack title="만약 플랜"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    const suggestions = data.suggestions.filter((s) => !hidden.includes(s.reason));
    const w = when.trim();
    const t = then.trim();

    return (
        <Screen showBack title="만약 플랜" subtitle="막힐 때를 미리 정해 두기">
            <Animated.View entering={rise(0)}>
                <ChikiSays text="막히는 순간에 할 일을 미리 정해 두면, 그때 고민하지 않고 바로 움직일 수 있어요." />
            </Animated.View>

            {data.plans.length > 0 && (
                <Animated.View entering={rise(1)}>
                    <Card>
                        <CardTitle icon="git-branch" color="#4D8DFF" title="내가 정한 플랜" />
                        {data.plans.map((p, i) => (
                            <View key={p.memoryId} style={[styles.planRow, i > 0 && styles.divider]}>
                                <View style={styles.flex}>
                                    {!!p.reason && <Text style={styles.reason}>막히는 순간 · {p.reason}</Text>}
                                    <IfThen when={p.when} then={p.then} />
                                </View>
                                {busy === `plan-${p.memoryId}` ? (
                                    <ActivityIndicator size="small" color={V4.ink3} />
                                ) : (
                                    <Press scale={0.9} onPress={() => remove(p.memoryId)} style={styles.remove} accessibilityLabel={`만약 ${p.when} 플랜 지우기`}>
                                        <Ionicons name="close" size={16} color={V4.ink3} />
                                    </Press>
                                )}
                            </View>
                        ))}
                        <Text style={styles.hint}>정한 플랜은 체키가 대화와 브리핑에서 기억해요</Text>
                    </Card>
                </Animated.View>
            )}

            {!!error && <Text style={styles.error}>{error}</Text>}

            {suggestions.map((s, i) => (
                <Animated.View key={s.reason} entering={rise(2 + i)}>
                    <Card style={styles.gap}>
                        <Text style={styles.reason}>
                            {s.count > 0 ? `자주 나온 이유 · ${s.reason} · ${s.count}번` : `자주 막히는 순간 · ${s.reason}`}
                        </Text>
                        <IfThen when={s.when} then={s.then} />
                        <View style={styles.row}>
                            <Button label="다음에" variant="secondary" onPress={() => setHidden((h) => [...h, s.reason])} style={styles.flex} />
                            <Button label="플랜에 추가" icon="add" onPress={() => add(s.reason, s.when, s.then, s.reason)}
                                    loading={busy === s.reason} disabled={busy != null} style={styles.flex} />
                        </View>
                    </Card>
                </Animated.View>
            ))}

            {data.aiGenerated && data.eventId != null && suggestions.length > 0 && (
                <Press
                    scale={0.96}
                    onPress={() => router.push(`/coach/answer/${data.eventId}` as any)}
                    style={styles.evidenceLink}
                    accessibilityRole="link"
                >
                    <Text style={styles.linkText}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
                </Press>
            )}

            <Animated.View entering={rise(5)}>
                <Card style={styles.gap}>
                    <CardTitle icon="create" color="#16A085" title="직접 만들기" />
                    <TextInput
                        style={styles.input}
                        value={when}
                        onChangeText={setWhen}
                        placeholder="만약 · 예: 야근한 날이면"
                        placeholderTextColor={V4.ink4}
                        maxLength={PART_MAX}
                    />
                    <TextInput
                        style={styles.input}
                        value={then}
                        onChangeText={setThen}
                        placeholder="그러면 · 예: 스트레칭만 하고 체크인해요"
                        placeholderTextColor={V4.ink4}
                        maxLength={PART_MAX}
                    />
                    <Button label="플랜에 추가" icon="add" variant="secondary" onPress={() => add('custom', w, t)}
                            loading={busy === 'custom'} disabled={w.length < 2 || t.length < 2 || busy != null} />
                </Card>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    gap: { gap: 12 },
    row: { flexDirection: 'row', gap: 8 },
    body: { ...T.body, color: V4.ink2 },
    reason: { ...T.small, color: V4.ink3 },
    ifThen: { gap: 2 },
    part: {
        flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12,
        borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.surface,
    },
    partLabel: { ...T.caption, fontWeight: '700', color: '#4D8DFF', width: 40 },
    thenLabel: { color: '#16A085' },
    partText: { ...T.bodyB, color: V4.ink, flex: 1 },
    arrow: { alignSelf: 'center' },
    planRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    hint: { ...T.small, color: V4.ink3, marginTop: 4 },
    input: {
        ...T.body, color: V4.ink, minHeight: 48,
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous', paddingHorizontal: 12,
    },
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginLeft: 4 },
    linkText: { ...T.small, color: V4.ink2, textDecorationLine: 'underline' },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
