import React, { useMemo } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useCheckInHistory } from '@hooks/checkin/useCheckInHistory';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import ErrorState from '@components/v4/state/ErrorState';
import Aura from '@components/v4/Aura';
import StreamText from '@components/v4/StreamText';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { resolveImageUrl } from '@utils/image';
import { cleanFeedback, firstSentence, KeyRow, stamp, StatusTag } from '@components/ui/checkin/recordKit';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, S4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(40 + i * 70).springify().damping(18);

/** AI 피드백 상세 — 체크인 한 건에 감독관이 남긴 말과 내가 남긴 기록을 함께 본다 */
export default function CheckInFeedbackScreen() {
    const { checkInId } = useLocalSearchParams<{ checkInId?: string }>();
    const { supervisor } = useSupervisor();
    const { items, loading, error, loadHistory } = useCheckInHistory();
    const item = useMemo(
        () => (items as CheckInFeedItem[]).find((i) => String(i.checkInId) === String(checkInId)),
        [items, checkInId],
    );

    if (!item) {
        return (
            <Screen showBack title="AI 피드백">
                {loading ? (
                    <ActivityIndicator color={V4.red} style={styles.spinner} />
                ) : error ? (
                    <ErrorState title="체크인 기록을 불러오지 못했어요" onRetry={loadHistory} />
                ) : (
                    <Card style={styles.missing}>
                        <Text style={styles.body}>이 체크인을 찾지 못했어요.</Text>
                        <Button label="다시 불러오기" variant="secondary" onPress={loadHistory} />
                    </Card>
                )}
            </Screen>
        );
    }

    const advice = cleanFeedback(item.aiFeedback);
    const photo = resolveImageUrl(item.proofImageUrl);
    const tiles = [
        { n: `+${item.distanceEarned ?? 0}`, l: '거리(km)' },
        item.valueReported != null ? { n: String(item.valueReported), l: '측정값' } : null,
        { n: item.actionKind === 'MEASUREMENT' ? '측정형' : '수행형', l: '유형' },
    ].filter(Boolean) as { n: string; l: string }[];

    return (
        <View style={styles.flex}>
            <Screen showBack eyebrow={`${item.actionTitle} · ${stamp(item)}`} title="AI 피드백" refreshing={loading} onRefresh={loadHistory}>
                <Animated.View entering={rise(0)} style={styles.bubbleRow}>
                    <Supervisor config={supervisor} size={60} mood={advice ? 'happy' : 'idle'} interactive={false} />
                    <View style={[styles.bubble, S4.card]}>
                        <Text style={styles.name}>{supervisor.name}</Text>
                        {advice ? (
                            <StreamText text={firstSentence(advice)} style={styles.bubbleText} delay={150} maxDuration={700} />
                        ) : (
                            <Text style={styles.bubbleText}>이 체크인에는 아직 남긴 말이 없어요.</Text>
                        )}
                    </View>
                </Animated.View>

                {(!!photo || !!item.note) && (
                    <Animated.View entering={rise(1)}>
                        <Card>
                            <Text style={styles.label}>내가 남긴 기록</Text>
                            {!!photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />}
                            {!!item.note && <Text style={styles.body}>{item.note}</Text>}
                        </Card>
                    </Animated.View>
                )}

                <Animated.View entering={rise(2)}>
                    <Card style={styles.info}>
                        <Aura height={150} strength={0.5} fade={V4.bg} />
                        <View style={styles.infoHead}>
                            <Text style={styles.infoTitle}>기록 정보</Text>
                            <StatusTag item={item} />
                        </View>
                        {!!item.goalTitle && <KeyRow k="목표" v={item.goalTitle} />}
                        <KeyRow k="한 일" v={item.actionTitle} />
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(3)} style={styles.tiles}>
                    {tiles.map((t) => (
                        <View key={t.l} style={styles.tile}>
                            <Text style={styles.tileNum} numberOfLines={1} adjustsFontSizeToFit>{t.n}</Text>
                            <Text style={styles.tileLabel}>{t.l}</Text>
                        </View>
                    ))}
                </Animated.View>

                {!!advice && (
                    <Animated.View entering={rise(4)}>
                        <Card>
                            <Text style={styles.label}>피드백 전문</Text>
                            <Text style={styles.body}>{advice}</Text>
                            {item.eventId != null && (
                                <Press
                                    scale={0.96}
                                    onPress={() => router.push(`/coach/answer/${item.eventId}` as any)}
                                    style={styles.evidenceLink}
                                    accessibilityRole="link"
                                >
                                    <Text style={styles.linkText}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
                                </Press>
                            )}
                        </Card>
                    </Animated.View>
                )}

                <Animated.View entering={rise(5)}>
                    <Button label="감독관과 이어서 대화" icon="chatbubble-ellipses-outline" onPress={() => router.push('/aiChat/AIChattingScreen' as any)} />
                </Animated.View>
            </Screen>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 60 },
    missing: { gap: 14 },
    bubbleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    bubble: {
        flex: 1, backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        paddingHorizontal: 16, paddingVertical: 12,
    },
    name: { ...T.caption, color: V4.red, marginBottom: 2 },
    bubbleText: { ...T.bodyB, fontSize: 15, lineHeight: 21, color: V4.ink },
    label: { ...T.caption, color: V4.red, marginBottom: 10 },
    photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: R4.md, backgroundColor: V4.surface, marginBottom: 12 },
    body: { ...T.body, lineHeight: 22, color: V4.ink },
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4 },
    linkText: { ...T.small, color: V4.ink2, textDecorationLine: 'underline' },
    info: { overflow: 'hidden', gap: 4 },
    infoHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    infoTitle: { ...T.h, color: V4.ink },
    tiles: { flexDirection: 'row', gap: 8 },
    tile: { flex: 1, backgroundColor: V4.bg, borderRadius: 16, borderCurve: 'continuous', padding: 12, gap: 2 },
    tileNum: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink },
    tileLabel: { ...T.small, color: V4.ink2 },
});
