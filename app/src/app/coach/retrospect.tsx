import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated from 'react-native-reanimated';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import ChikiSays from '@components/coach/ChikiSays';
import Radio from '@components/coach/Radio';
import { rise, SettingRow, SettingsCard } from '@components/ui/profile/settings/SettingsKit';
import type { Retro, RetroChange, RetroResult } from '@/types/coach';
import { R4, T, V4 } from '@/constants/v4';

const UNSURE = '잘 모르겠어요';
const NONE = '없었어요';

const LINE_COLOR: Record<RetroChange, string> = { KEEP: '#16A085', REDUCE: '#E8A317', MOVE: '#4D8DFF' };

function Question({ no, title, children }: { no: number; title: string; children: React.ReactNode }) {
    return (
        <Animated.View entering={rise(no)}>
            <Card style={styles.gap}>
                <Text style={styles.qNo}>{no}/3</Text>
                <Text style={styles.qTitle}>{title}</Text>
                {children}
            </Card>
        </Animated.View>
    );
}

function ResultCard({ result, onRestart }: { result: RetroResult; onRestart: () => void }) {
    const moving = result.lines.some((l) => l.key === 'MOVE');
    return (
        <Animated.View entering={rise(1)} style={styles.gap}>
            <Card style={styles.gap}>
                <Text style={styles.qTitle}>다음 주에 반영할게요</Text>
                {result.lines.map((l, i) => (
                    <View key={`${l.key}-${i}`} style={styles.line}>
                        <View style={[styles.lineTag, { backgroundColor: LINE_COLOR[l.key] }]}>
                            <Text style={styles.lineTagText}>{l.label}</Text>
                        </View>
                        <Text style={styles.lineText}>{l.text}</Text>
                    </View>
                ))}
                <Text style={styles.hint}>회고 내용은 다음 주 일요일까지 체키가 대화와 브리핑에서 기억해요</Text>
            </Card>
            {moving && (
                <Button label="재설계에서 시간 옮기기" icon="construct" variant="secondary"
                        onPress={() => router.push('/ai/AiRecommendationScreen' as any)} />
            )}
            <Button label="이대로 다음 주 시작" icon="checkmark"
                    onPress={() => (router.canGoBack() ? router.back() : router.replace('/coach' as any))} />
            <Button label="다시 돌아보기" variant="secondary" onPress={onRestart} />
        </Animated.View>
    );
}

export default function RetrospectScreen() {
    const [data, setData] = useState<Retro | null>(null);
    const [failed, setFailed] = useState(false);
    const [best, setBest] = useState<string | null>(null);
    const [hard, setHard] = useState<string | null>(null);
    const [reason, setReason] = useState<string | null>(null);
    const [change, setChange] = useState<RetroChange | null>(null);
    const [result, setResult] = useState<RetroResult | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        setFailed(false);
        coachService.getRetro()
            .then((r) => { setData(r); setResult(r.done ? r.result : null); })
            .catch(() => setFailed(true));
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const restart = () => {
        setResult(null);
        setBest(null);
        setHard(null);
        setReason(null);
        setChange(null);
    };

    const submit = async () => {
        if (!change) return;
        setSaving(true);
        setError(null);
        try {
            setResult(await coachService.submitRetro({
                best: best && best !== UNSURE ? best : null,
                hard: hard && hard !== NONE ? hard : null,
                reason: hard && hard !== NONE ? reason : null,
                change,
            }));
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    if (failed) {
        return (
            <Screen showBack title="주간 회고">
                <Card padding={20} style={styles.gap}>
                    <Text style={styles.body}>불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            </Screen>
        );
    }
    if (!data) {
        return <Screen showBack title="주간 회고"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    const intro = data.checkinCount > 0
        ? `이번 주는 ${data.checkinCount}번 체크인했어요. 같이 돌아볼까요?`
        : '이번 주는 아직 체크인이 없어요. 그래도 같이 돌아볼까요?';
    const hardPicked = hard != null && hard !== NONE;

    return (
        <Screen showBack title="주간 회고" subtitle={`${data.title} · 3분이면 돼요`}>
            <Animated.View entering={rise(0)}>
                <ChikiSays text={result ? '좋아요. 정한 대로 다음 주를 맞춰 둘게요.' : intro} mood={result ? 'happy' : 'idle'} />
            </Animated.View>

            {result ? <ResultCard result={result} onRestart={restart} /> : (
                <>
                    <Question no={1} title="이번 주에 가장 잘된 건 뭐였나요?">
                        <View style={styles.chips}>
                            {[...data.bestOptions, UNSURE].map((o) => <Chip key={o} label={o} active={best === o} onPress={() => setBest(o)} />)}
                        </View>
                    </Question>

                    <Question no={2} title="어떤 할 일이 가장 버거웠나요?">
                        <View style={styles.chips}>
                            {[...data.hardOptions, NONE].map((o) => (
                                <Chip key={o} label={o} active={hard === o} onPress={() => {
                                    setHard(o);
                                    if (o === NONE && change === 'MOVE') setChange(null);
                                }} />
                            ))}
                        </View>
                        {hardPicked && (
                            <>
                                <Text style={styles.sub}>왜 버거웠나요?</Text>
                                <View style={styles.chips}>
                                    {data.reasons.map((r) => <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />)}
                                </View>
                            </>
                        )}
                    </Question>

                    <Animated.View entering={rise(3)}>
                        <Text style={styles.section}>3/3 · 다음 주엔 뭘 바꿀까요?</Text>
                        <SettingsCard>
                            {data.changes.map((c, i) => {
                                const blocked = c.key === 'MOVE' && !hardPicked;
                                return (
                                    <SettingRow
                                        key={c.key}
                                        first={i === 0}
                                        title={c.label}
                                        sub={blocked ? '버거운 할 일을 고르면 할 수 있어요' : c.preview}
                                        right={<Radio on={change === c.key} />}
                                        onPress={blocked ? undefined : () => setChange(c.key)}
                                        disabled={blocked}
                                    />
                                );
                            })}
                        </SettingsCard>
                    </Animated.View>

                    {!!error && <Text style={styles.error}>{error}</Text>}
                    <Button label="다음 주에 반영하기" icon="checkmark" onPress={submit} loading={saving} disabled={!change || best == null || hard == null} />
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    spinner: { marginTop: 80 },
    gap: { gap: 10 },
    body: { ...T.body, color: V4.ink2 },
    qNo: { ...T.caption, color: V4.ink3, fontVariant: ['tabular-nums'] },
    qTitle: { ...T.h, color: V4.ink },
    sub: { ...T.small, color: V4.ink2, marginTop: 4 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    section: { ...T.h, color: V4.ink, marginBottom: 10, marginLeft: 4 },
    line: {
        flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12,
        borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.surface,
    },
    lineTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: R4.full },
    lineTagText: { ...T.caption, fontWeight: '700', color: '#fff' },
    lineText: { ...T.bodyB, color: V4.ink, flex: 1 },
    hint: { ...T.small, color: V4.ink3 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
