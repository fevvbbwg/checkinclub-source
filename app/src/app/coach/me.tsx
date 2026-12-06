import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
import type { CoachMemory, MemoryProfile } from '@/types/coach';
import { R4, T, V4 } from '@/constants/v4';

const STATUS_NOTE: Record<CoachMemory['status'], string> = {
    ACTIVE: '체키가 답할 때 근거로 써요',
    CANDIDATE: '아직 기록이 적어 확인하는 중이에요',
    WEAK: '요즘 기록에서는 덜 보여서 쓰지 않아요',
    DISCARDED: '쓰지 않아요',
};

// 대화에서 들은 것은 몇 번 들었는지와 기한으로 설명한다
const learnedNote = (m: CoachMemory) => {
    if (m.status === 'CANDIDATE') return '알려 준 것과 달라서, 맞다고 해 주면 써요';
    if (m.status === 'WEAK') return '한동안 다시 듣지 못해서 쓰지 않아요';
    const mentions = Number(m.evidence?.mentions ?? 1);
    const heard = mentions > 1 ? `대화에서 ${mentions}번 들었어요` : '대화에서 들었어요';
    return m.validUntil ? `${heard} · ${untilLabel(m.validUntil)}` : heard;
};

const untilLabel = (iso?: string | null) => {
    if (!iso) return '계속';
    const [, m, d] = iso.split('-').map(Number);
    return `${m}월 ${d}일까지`;
};

function YesNo({ onYes, onNo, busy, confirmed }: { onYes: () => void; onNo: () => void; busy: boolean; confirmed: boolean }) {
    if (busy) return <ActivityIndicator size="small" color={V4.ink3} style={styles.ynBusy} />;
    return (
        <View style={styles.yn}>
            {!confirmed && (
                <Press scale={0.95} haptic="select" onPress={onYes} style={styles.ynBtn} accessibilityLabel="맞아요">
                    <Text style={styles.ynText}>맞아요</Text>
                </Press>
            )}
            <Press scale={0.95} haptic="select" onPress={onNo} style={styles.ynBtn} accessibilityLabel="달라요">
                <Text style={styles.ynText}>달라요</Text>
            </Press>
        </View>
    );
}

export default function CoachMeScreen() {
    const [data, setData] = useState<MemoryProfile | null>(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState<number | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        setFailed(false);
        coachService.getMemoryProfile().then(setData).catch(() => setFailed(true));
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const judge = async (m: CoachMemory, verdict: 'CONFIRM' | 'REJECT') => {
        setBusy(m.memoryId);
        setError(null);
        try {
            await coachService.judgeMemory(m.memoryId, verdict);
            load();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(null);
        }
    };

    const remove = async (m: CoachMemory) => {
        setBusy(m.memoryId);
        setError(null);
        try {
            await coachService.deleteMemory(m.memoryId);
            load();
        } catch (e) {
            setError(errorMessage(e, '지우지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        } finally {
            setBusy(null);
        }
    };

    const recompute = async () => {
        setRefreshing(true);
        try {
            setData(await coachService.refreshMemories());
        } catch (e) {
            setError(errorMessage(e, '다시 계산하지 못했어요.'));
        } finally {
            setRefreshing(false);
        }
    };

    const factRow = (m: CoachMemory, i: number, note: string) => (
        <View key={m.memoryId} style={[styles.item, i > 0 && styles.divider]}>
            <Text style={[styles.itemTitle, m.status !== 'ACTIVE' && styles.itemDim]}>{m.statement}</Text>
            <Text style={styles.itemSub}>{m.userVerdict === 'CONFIRMED' ? '맞다고 알려 줬어요 · ' : ''}{note}</Text>
            <YesNo busy={busy === m.memoryId} confirmed={m.userVerdict === 'CONFIRMED'} onYes={() => judge(m, 'CONFIRM')} onNo={() => judge(m, 'REJECT')} />
        </View>
    );

    if (failed) {
        return (
            <Screen showBack title="체키가 아는 나">
                <Card padding={20} style={styles.state}>
                    <Text style={styles.body}>불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            </Screen>
        );
    }
    if (!data) {
        return <Screen showBack title="체키가 아는 나"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    const ruleFacts = data.facts.filter((m) => m.source !== 'AI_EXTRACT');
    const learned = data.facts.filter((m) => m.source === 'AI_EXTRACT');

    return (
        <Screen showBack title="체키가 아는 나" onRefresh={load} refreshing={false}>
            <Animated.View entering={rise(0)}>
                <ChikiSays text="이 내용으로 할 일과 조언을 맞춰요. 틀린 건 바로 고칠 수 있어요." />
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.stats}>
                {[
                    { n: `${data.surveyAnswered}/${data.surveyTotal}`, l: '설문 항목' },
                    { n: `${data.checkinCount.toLocaleString('ko-KR')}건`, l: '체크인' },
                    { n: `${data.notes.length}개`, l: '알려 준 것' },
                ].map((s) => (
                    <View key={s.l} style={styles.stat}>
                        <Text style={styles.statNum}>{s.n}</Text>
                        <Text style={styles.statLabel}>{s.l}</Text>
                    </View>
                ))}
            </Animated.View>

            {!!error && <Text style={styles.error}>{error}</Text>}

            <Animated.View entering={rise(2)}>
                <Card>
                    <CardTitle icon="bar-chart" color="#4D8DFF" title="기록으로 본 나" />
                    {ruleFacts.length === 0 ? (
                        <View style={styles.empty}>
                            <Text style={styles.body}>체크인이 쌓이면 체키가 알아낸 패턴을 여기 보여 드려요. 기록이 적을 때는 지어내지 않아요.</Text>
                            <Button label="지금 다시 계산" variant="secondary" icon="refresh" onPress={recompute} loading={refreshing} />
                        </View>
                    ) : ruleFacts.map((m, i) => factRow(m, i, STATUS_NOTE[m.status]))}
                    {ruleFacts.length > 0 && (
                        <Text style={styles.hint}>'달라요'를 누르면 다음 답변부터 근거에서 빠져요</Text>
                    )}
                </Card>
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <Card>
                    <CardTitle icon="chatbubbles" color="#2BB673" title="대화에서 알게 된 것" />
                    {learned.length === 0
                        ? <Text style={styles.body}>체키와 이야기하며 말한 생활 리듬이나 선호를 여기 모아요. 건강이나 돈 이야기는 기억하지 않아요.</Text>
                        : learned.map((m, i) => factRow(m, i, learnedNote(m)))}
                    {learned.length > 0 && (
                        <Text style={styles.hint}>잘못 알아들었으면 '달라요'를 눌러 주세요. 다시 기억하지 않아요</Text>
                    )}
                </Card>
            </Animated.View>

            <Animated.View entering={rise(4)}>
                <Card>
                    <CardTitle icon="chatbubble-ellipses" title="체키에게 알려 준 것" />
                    {data.notes.length === 0 ? (
                        <Text style={styles.body}>바쁜 시기나 생활 리듬처럼 기록만으로는 모르는 걸 알려 주세요.</Text>
                    ) : data.notes.map((m, i) => (
                        <View key={m.memoryId} style={[styles.note, i > 0 && styles.divider]}>
                            <View style={styles.flex}>
                                <Text style={styles.itemTitle}>{m.statement}</Text>
                                <Text style={styles.itemSub}>{untilLabel(m.validUntil)}</Text>
                            </View>
                            {busy === m.memoryId ? (
                                <ActivityIndicator size="small" color={V4.ink3} />
                            ) : (
                                <Press scale={0.9} onPress={() => remove(m)} style={styles.remove} accessibilityLabel={`${m.statement} 지우기`}>
                                    <Ionicons name="close" size={16} color={V4.ink3} />
                                </Press>
                            )}
                        </View>
                    ))}
                    <Button label="더 알려 주기" icon="add" variant="secondary" onPress={() => router.push('/coach/tell' as any)} style={styles.addBtn} />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(5)}>
                <Card>
                    <CardTitle icon="document-text" color="#E8A317" title="설문에서 말한 나" />
                    {data.survey.length === 0
                        ? <Text style={styles.body}>아직 설문 답이 없어요.</Text>
                        : data.survey.map((s) => (
                            <View key={s} style={styles.surveyRow}>
                                <View style={styles.dot} />
                                <Text style={styles.body}>{s}</Text>
                            </View>
                        ))}
                </Card>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    state: { gap: 14 },
    body: { ...T.body, color: V4.ink2 },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous', padding: 12 },
    statNum: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.small, color: V4.ink2 },
    empty: { gap: 12 },
    item: { paddingVertical: 12, gap: 4 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    itemTitle: { ...T.bodyB, color: V4.ink },
    itemDim: { color: V4.ink3 },
    itemSub: { ...T.small, color: V4.ink3 },
    yn: { flexDirection: 'row', gap: 8, marginTop: 6 },
    ynBtn: {
        minHeight: 36, minWidth: 72, paddingHorizontal: 14, borderRadius: R4.full,
        backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center',
    },
    ynText: { ...T.small, color: V4.ink2 },
    ynBusy: { alignSelf: 'flex-start', marginTop: 10 },
    hint: { ...T.small, color: V4.ink3, marginTop: 4 },
    note: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
    remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    addBtn: { marginTop: 12 },
    surveyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: V4.ink4 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
