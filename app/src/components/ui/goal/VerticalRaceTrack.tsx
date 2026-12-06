import { API_BASE_URL } from '@/services/api';
import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Line, Path } from 'react-native-svg';
import { resolveImageUrl } from '@utils/image';
import Press from '@components/v4/Press';
import Sheet from '@components/v4/Sheet';
import Button from '@components/v4/Button';
import { Ease, R4, T, V4 } from '@/constants/v4';
import { AIDesignHistoryItem, CheckInFeedItem, GoalHeatmapResponse } from '@/types/goal';

const RAIL = V4.redTint;
const RAIL_FUTURE = V4.surface2;
const COMPLETED_ST = ['COMPLETED', 'VERIFIED', 'APPROVED'];

type DayStatus = 'completed' | 'partial' | 'missed' | 'today' | 'future' | 'empty';

interface DayNode {
    type: 'day';
    date: string;
    status: DayStatus;
    completionRate: number;
    checkIns: CheckInFeedItem[];
    isToday: boolean;
    isFuture: boolean;
}

interface AINode {
    type: 'ai';
    item: AIDesignHistoryItem;
    courseIndex: number;
}

type TrackNode = DayNode | AINode;

// 완주만 빨강으로 채운다. 놓친 날은 회색 × — 빨강이 '실패'로 읽히면 안 된다
const STATUS_COLOR: Record<DayStatus, string> = {
    completed: V4.onRed, partial: V4.red, missed: V4.ink3,
    today: V4.red, future: V4.ink4, empty: V4.ink4,
};
const STATUS_BG: Record<DayStatus, string> = {
    completed: V4.red, partial: V4.redSoft, missed: V4.surface,
    today: V4.bg, future: V4.surface, empty: V4.surface,
};
const STATUS_BORDER: Record<DayStatus, string> = {
    completed: V4.red, partial: V4.redTint, missed: V4.surface2,
    today: V4.red, future: V4.surface2, empty: V4.surface2,
};
const STATUS_LABEL: Record<DayStatus, string> = {
    completed: '완주', partial: '부분', missed: '미완주',
    today: '진행중', future: '', empty: '',
};
const STATUS_ICON: Record<DayStatus, any> = {
    completed: 'checkmark', missed: 'close', partial: 'remove',
    today: 'time-outline', future: 'ellipse-outline', empty: 'ellipse-outline',
};

interface Props {
    heatmap: GoalHeatmapResponse | null;
    feedItems: CheckInFeedItem[];
    aiHistory: AIDesignHistoryItem[];
    completionRate: number;
}

const toFullUrl = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith('http')) return resolveImageUrl(url);
    const base = API_BASE_URL;
    const path = url.startsWith('/') ? url : `/images/checkins/${url}`;
    return base + path;
};

function TrackFork() {
    return (
        <Svg width={36} height={44} style={{ alignSelf: 'center' }}>
            <Line x1={18} y1={0} x2={18} y2={12} stroke={RAIL} strokeWidth={3} strokeLinecap="round" />
            <Path d="M18,12 Q8,24 8,34" stroke={RAIL_FUTURE} strokeWidth={2} fill="none" strokeDasharray="3,3" strokeLinecap="round" />
            <Path d="M18,12 Q28,24 28,34" stroke={V4.red} strokeWidth={2.5} fill="none" strokeLinecap="round" />
            <Line x1={28} y1={34} x2={18} y2={44} stroke={V4.red} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
    );
}

function CheckInDetailCard({ item }: { item: CheckInFeedItem }) {
    const done = COMPLETED_ST.includes(item.status) || (item.distanceEarned ?? 0) > 0;
    const imgUrl = toFullUrl(item.proofImageUrl);
    const statusC = done ? V4.red : V4.ink3;

    return (
        <View style={detail.card}>
            <View style={detail.headerRow}>
                <Ionicons name={done ? 'checkmark-circle' : 'close-circle'} size={15} color={statusC} />
                <Text style={detail.title} numberOfLines={1}>{item.actionTitle}</Text>
                {(item.distanceEarned ?? 0) > 0 && (
                    <View style={detail.distBadge}>
                        <Text style={detail.distText}>+{item.distanceEarned}m</Text>
                    </View>
                )}
            </View>

            {!!imgUrl && (
                <Image source={{ uri: imgUrl }} style={detail.photo} resizeMode="cover" />
            )}

            {!!item.note && (
                <View style={detail.noteRow}>
                    <Ionicons name="chatbubble-ellipses-outline" size={12} color={V4.ink3} />
                    <Text style={detail.noteText}>{item.note}</Text>
                </View>
            )}

            {!!item.aiFeedback && (
                <View style={detail.feedbackBox}>
                    <View style={detail.feedbackHeader}>
                        <Ionicons name="sparkles" size={11} color={V4.red} />
                        <Text style={detail.feedbackLabel}>감독관 피드백</Text>
                    </View>
                    <Text style={detail.feedbackText}>{item.aiFeedback}</Text>
                </View>
            )}
        </View>
    );
}

function AIDetailModal({ node, onClose }: { node: AINode; onClose: () => void }) {
    const { item } = node;
    return (
        <Sheet visible onClose={onClose} height={0.7}>
            {(close) => (
                <>
                    <View style={modal.topRow}>
                        <View style={modal.orb}>
                            <Ionicons name="sparkles" size={22} color={V4.onRed} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <View style={modal.aiChip}>
                                <Text style={modal.aiChipText}>AI 코스 재설계 #{node.courseIndex}</Text>
                            </View>
                            <Text style={modal.rateText}>{Math.round(item.completionRateAtTime)}% 구간에서 개입</Text>
                        </View>
                    </View>
                    <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 16, flex: 1 }}>
                        {!!item.triggerReason && <Block title="발동 사유" body={item.triggerReason} color={V4.red} />}
                        {!!item.failureSummary && <Block title="이전 실패 요약" body={item.failureSummary} color={V4.ink2} />}
                        {!!item.designReason && <Block title="재설계 이유" body={item.designReason} color={V4.ink2} />}
                    </ScrollView>
                    <Button label="닫기" variant="secondary" onPress={close} style={{ marginTop: 12 }} />
                </>
            )}
        </Sheet>
    );
}

/** 지금 위치. 자동차 대신 빨간 점이 숨 쉬듯 퍼진다 */
function NowDot() {
    const t = useSharedValue(0);
    React.useEffect(() => {
        t.value = withRepeat(withTiming(1, { duration: 1400, easing: Ease.out }), -1, false);
    }, [t]);
    const ring = useAnimatedStyle(() => ({
        opacity: 0.45 * (1 - t.value),
        transform: [{ scale: 1 + 1.2 * t.value }],
    }));
    return (
        <View style={styles.nowWrap}>
            <Animated.View style={[styles.nowRing, ring]} />
            <View style={styles.nowCore} />
        </View>
    );
}

function Block({ title, body, color }: { title: string; body: string; color: string }) {
    return (
        <View style={modal.block}>
            <Text style={[modal.blockTitle, { color }]}>{title}</Text>
            <Text style={modal.blockBody}>{body}</Text>
        </View>
    );
}

export default function VerticalRaceTrack({ heatmap, feedItems, aiHistory }: Props) {
    const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [expandedKey, setExpandedKey] = useState<string | null>(null);
    const [aiModal, setAIModal] = useState<AINode | null>(null);

    const toggle = (key: string) => setExpandedKey(prev => prev === key ? null : key);

    const timeline = useMemo<TrackNode[]>(() => {
        const sortedDays = [...(heatmap?.days ?? [])].sort((a, b) => a.date.localeCompare(b.date));
        const sortedAI = [...aiHistory].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const nodes: TrackNode[] = [];
        let aiIdx = 0, courseIndex = 0;

        for (const day of sortedDays) {
            while (aiIdx < sortedAI.length && sortedAI[aiIdx].createdAt.slice(0, 10) <= day.date) {
                courseIndex++;
                nodes.push({ type: 'ai', item: sortedAI[aiIdx], courseIndex });
                aiIdx++;
            }
            const checkIns = feedItems.filter(f => f.checkinDate === day.date);
            const isFuture = day.date > today;
            const isToday = day.date === today;
            let status: DayStatus;
            if (isFuture) status = 'future';
            else if (isToday) status = day.completionRate >= 100 ? 'completed' : 'today';
            else if (day.totalTaskCount === 0) status = 'empty';
            else if (day.completionRate >= 100) status = 'completed';
            else if (day.completionRate > 0) status = 'partial';
            else status = 'missed';
            nodes.push({ type: 'day', date: day.date, status, completionRate: day.completionRate, checkIns, isToday, isFuture });
        }
        while (aiIdx < sortedAI.length) {
            courseIndex++;
            nodes.push({ type: 'ai', item: sortedAI[aiIdx], courseIndex });
            aiIdx++;
        }
        return nodes;
    }, [heatmap, feedItems, aiHistory, today]);

    const currentIdx = (() => {
        for (let i = timeline.length - 1; i >= 0; i--) {
            const n = timeline[i];
            if (n.type === 'day' && !(n as DayNode).isFuture) return i;
        }
        return -1;
    })();

    const renderNode = (node: TrackNode, idx: number) => {
        const isBeyond = idx > currentIdx;

        if (node.type === 'ai') {
            return (
                <View key={`ai-${idx}`}>
                    <TrackFork />
                    <Press style={styles.aiCard} scale={0.98} onPress={() => setAIModal(node)}>
                        <View style={styles.aiInner}>
                            <View style={styles.aiOrb}>
                                <Ionicons name="sparkles" size={14} color={V4.onRed} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={styles.aiTopRow}>
                                    <View style={styles.aiChip}>
                                        <Ionicons name="git-branch-outline" size={10} color={V4.red} />
                                        <Text style={styles.aiChipText}>코스 재설계 #{node.courseIndex}</Text>
                                    </View>
                                    <Text style={styles.aiRate}>{Math.round(node.item.completionRateAtTime)}%</Text>
                                </View>
                                <Text style={styles.aiReason} numberOfLines={2}>
                                    {node.item.triggerReason || '새로운 코스로 재설계했어요!'}
                                </Text>
                                <Text style={styles.aiTap}>탭해서 상세보기 →</Text>
                            </View>
                        </View>
                    </Press>
                    <View style={styles.newCourseRow}>
                        <View style={styles.ncLine} />
                        <View style={styles.ncBadge}>
                            <Ionicons name="flag" size={9} color={V4.red} />
                            <Text style={styles.ncText}>새 코스 시작</Text>
                        </View>
                        <View style={styles.ncLine} />
                    </View>
                </View>
            );
        }

        const day = node as DayNode;
        const color = STATUS_COLOR[day.status];
        const trackC = isBeyond ? RAIL_FUTURE : RAIL;
        const isCarPos = idx === currentIdx;
        const key = `day-${day.date}`;
        const isOpen = expandedKey === key;
        const mmdd = day.date.slice(5).replace('-', '/');
        const canOpen = !day.isFuture && day.checkIns.length > 0;

        return (
            <View key={key}>
                <Press
                    style={styles.dayRow}
                    scale={canOpen ? 0.98 : 1}
                    haptic={canOpen ? 'select' : 'none'}
                    onPress={() => canOpen && toggle(key)}
                >
                    <Text style={[
                        styles.dateText,
                        { color: day.isToday ? V4.red : V4.ink3 },
                        day.isToday && { fontFamily: 'WantedSans-SemiBold' },
                    ]}>
                        {mmdd}
                    </Text>

                    <View style={styles.trackCol}>
                        <View style={[styles.seg, { backgroundColor: trackC }]} />
                        {isCarPos ? (
                            <NowDot />
                        ) : (
                            <View style={[styles.node, {
                                borderColor: STATUS_BORDER[day.status],
                                backgroundColor: STATUS_BG[day.status],
                            }]}>
                                {!day.isFuture && (
                                    <Ionicons name={STATUS_ICON[day.status]} size={11} color={color} />
                                )}
                            </View>
                        )}
                        <View style={[styles.seg, { backgroundColor: isBeyond ? RAIL_FUTURE : RAIL }]} />
                    </View>

                    <View style={styles.infoCol}>
                        {isCarPos && (
                            <View style={styles.nowBadge}>
                                <Text style={styles.nowText}>NOW · 진행중</Text>
                            </View>
                        )}
                        {!day.isFuture && !isCarPos && !!STATUS_LABEL[day.status] && (
                            <View style={[styles.statusChip, day.status === 'completed' && styles.statusChipOn]}>
                                <Text style={[styles.statusText, day.status === 'completed' && styles.statusTextOn]}>
                                    {STATUS_LABEL[day.status]}
                                    {day.status === 'partial' ? ` ${Math.round(day.completionRate)}%` : ''}
                                </Text>
                            </View>
                        )}
                        {day.isFuture && <Text style={styles.futureText}>예정</Text>}
                        {canOpen && (
                            <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={12} color={V4.ink4} style={{ marginTop: 4 }} />
                        )}
                    </View>
                </Press>

                {isOpen && (
                    <View style={styles.expandPanel}>
                        <View style={styles.expandTrackLine} />
                        <View style={styles.expandContent}>
                            {day.checkIns.map(item => (
                                <CheckInDetailCard key={item.checkInId} item={item} />
                            ))}
                        </View>
                    </View>
                )}
            </View>
        );
    };

    return (
        <View>
            <View style={styles.termRow}>
                <Text style={styles.termDate} />
                <View style={styles.trackCol}>
                    <View style={[styles.termNode, { borderColor: V4.red, backgroundColor: V4.redSoft }]}>
                        <Ionicons name="flag" size={15} color={V4.red} />
                    </View>
                    <View style={[styles.seg, { backgroundColor: RAIL }]} />
                </View>
                <Text style={styles.termLabel}>START</Text>
            </View>

            {timeline.map((node, idx) => renderNode(node, idx))}

            <View style={styles.termRow}>
                <Text style={styles.termDate} />
                <View style={styles.trackCol}>
                    <View style={[styles.seg, { backgroundColor: RAIL_FUTURE }]} />
                    <View style={[styles.termNode, { borderColor: V4.surface2, backgroundColor: V4.surface }]}>
                        <Ionicons name="flag-outline" size={15} color={V4.ink3} />
                    </View>
                </View>
                <Text style={styles.termLabel}>GOAL</Text>
            </View>

            {aiModal && <AIDetailModal node={aiModal} onClose={() => setAIModal(null)} />}
        </View>
    );
}

const TRACK_W = 3;
const NODE_S = 22;

const styles = StyleSheet.create({
    trackCol: { width: 44, alignItems: 'center' },
    infoCol: { flex: 1, paddingLeft: 8, justifyContent: 'center', paddingVertical: 4 },
    seg: { width: TRACK_W, flex: 1, minHeight: 14, borderRadius: 6 },

    termRow: { flexDirection: 'row', alignItems: 'center', height: 54 },
    termDate: { width: 44, textAlign: 'right', paddingRight: 8, ...T.caption, color: V4.ink3 },
    termNode: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    termLabel: { ...T.caption, color: V4.ink3, letterSpacing: 1.2, marginLeft: 8 },

    dayRow: { flexDirection: 'row', alignItems: 'stretch', minHeight: 50 },
    dateText: { width: 44, textAlign: 'right', paddingRight: 8, ...T.caption, lineHeight: 44 },

    node: { width: NODE_S, height: NODE_S, borderRadius: NODE_S / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    nowWrap: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', marginVertical: 0 },
    nowRing: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: V4.red },
    nowCore: { width: 16, height: 16, borderRadius: 8, backgroundColor: V4.red, borderWidth: 3, borderColor: V4.bg },

    statusChip: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start', backgroundColor: V4.surface },
    statusChipOn: { backgroundColor: V4.redSoft },
    statusText: { ...T.caption, color: V4.ink3 },
    statusTextOn: { color: V4.red },
    nowBadge: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start', backgroundColor: V4.red },
    nowText: { ...T.caption, color: V4.onRed },
    futureText: { ...T.caption, color: V4.ink4 },

    expandPanel: { flexDirection: 'row', paddingLeft: 44 },
    expandTrackLine: { width: TRACK_W, backgroundColor: RAIL, alignSelf: 'stretch', marginLeft: -24, borderRadius: 6 },
    expandContent: { flex: 1, paddingLeft: 20, paddingBottom: 8 },

    aiCard: { marginHorizontal: 2, backgroundColor: V4.redSoft, borderRadius: R4.md },
    aiInner: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
    aiOrb: { width: 30, height: 30, borderRadius: 15, backgroundColor: V4.red, alignItems: 'center', justifyContent: 'center' },
    aiTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    aiChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: V4.bg, borderRadius: R4.full, paddingHorizontal: 8, paddingVertical: 2 },
    aiChipText: { ...T.caption, fontSize: 11, color: V4.red },
    aiRate: { ...T.caption, color: V4.ink3 },
    aiReason: { ...T.small, color: V4.ink2, marginBottom: 3 },
    aiTap: { ...T.caption, color: V4.red },

    newCourseRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6, paddingHorizontal: 12 },
    ncLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: V4.line },
    ncBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 3 },
    ncText: { ...T.caption, fontSize: 11, color: V4.red },
});

const detail = StyleSheet.create({
    card: { backgroundColor: V4.surface, borderRadius: R4.md, padding: 12, marginTop: 8 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
    title: { flex: 1, ...T.bodyB, fontSize: 14, color: V4.ink },
    distBadge: { backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 8, paddingVertical: 2 },
    distText: { ...T.caption, color: V4.red },
    photo: { width: '100%', height: 160, borderRadius: R4.sm, marginBottom: 8 },
    noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 6 },
    noteText: { flex: 1, ...T.small, color: V4.ink2 },
    feedbackBox: { backgroundColor: V4.redSoft, borderRadius: R4.sm, padding: 10 },
    feedbackHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
    feedbackLabel: { ...T.caption, color: V4.red },
    feedbackText: { ...T.small, color: V4.ink2 },
});

const modal = StyleSheet.create({
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
    orb: { width: 48, height: 48, borderRadius: 24, backgroundColor: V4.red, alignItems: 'center', justifyContent: 'center' },
    aiChip: { backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 4 },
    aiChipText: { ...T.caption, color: V4.red },
    rateText: { ...T.small, color: V4.ink3 },
    block: { marginBottom: 16 },
    blockTitle: { ...T.caption, letterSpacing: 0.4, marginBottom: 6 },
    blockBody: { ...T.body, color: V4.ink },
});
