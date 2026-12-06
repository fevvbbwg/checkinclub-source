import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import Card from '@components/v4/Card';
import ReportModal from './ReportModal';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';
import { MemberFace, postTime, rise } from './CrewKit';

const QUICK_REACTIONS = ['🔥', '👏', '💪'];

interface CrewFeedTabProps {
    feeds?: any[];
    currentUserId?: number;
    enableReporting?: boolean;
    getFullImageUrl?: (url?: string) => string | null;
    onToggleLike?: (checkInId: number, isLiked: boolean) => void;
    onToggleReaction?: (checkInId: number, emoji: string) => void;
    onOpenComments?: (checkInId: number) => void;
}


export default function CrewFeedTab2(props: CrewFeedTabProps) {
    const [reportId, setReportId] = useState<number | null>(null);
    const feeds = props.feeds ?? [];
    const { currentUserId, enableReporting = false, getFullImageUrl, onToggleLike, onToggleReaction, onOpenComments } = props;

    return (
        <View style={styles.root}>
            {feeds.length === 0 ? (
                <Animated.View entering={rise(0)}>
                    <Card style={styles.empty}>
                        <Ionicons name="people-outline" size={28} color={V4.ink4} />
                        <Text style={styles.emptyText}>아직 소식이 없어요.{'\n'}첫 체크인을 올려 보세요.</Text>
                    </Card>
                </Animated.View>
            ) : (
                feeds.map((f: any, i: number) => {
                    const avatar = getFullImageUrl?.(f.profileImageUrl);
                    const proof = getFullImageUrl?.(f.proofImageUrl);
                    const myReactions: string[] = f.myReactions ?? [];
                    const authorId = Number(f.userId);
                    const isOwnPost = Number.isFinite(authorId) && currentUserId != null && authorId === currentUserId;
                    const canReport = enableReporting === true
                        && Number.isFinite(f.checkInId)
                        && f.checkInId > 0
                        && currentUserId != null
                        && Number.isSafeInteger(currentUserId)
                        && currentUserId > 0
                        && Number.isSafeInteger(authorId)
                        && authorId > 0
                        && !isOwnPost;
                    return (
                        <Animated.View key={f.checkInId} entering={rise(i)}>
                            <Card padding={18}>
                                <View style={styles.head}>
                                    <MemberFace uri={avatar} seed={f.userId ?? f.nickname} me={isOwnPost} size={44} />
                                    <View style={styles.flex}>
                                        <Text style={styles.name} numberOfLines={1}>{f.nickname ?? '멤버'}</Text>
                                        <Text style={styles.time}>{postTime(f.checkinTime ?? f.checkinDate)}</Text>
                                    </View>
                                    {f.actionTitle ? (
                                        <View style={styles.actionChip}>
                                            <Ionicons name="checkmark-circle" size={13} color={V4.red} />
                                            <Text style={styles.actionText} numberOfLines={1}>{f.actionTitle}</Text>
                                        </View>
                                    ) : null}
                                </View>

                                {proof ? <Image source={{ uri: proof }} style={styles.proof} resizeMode="cover" /> : null}

                                {f.note ? <Text style={styles.note}>{f.note}</Text> : null}

                                {f.aiFeedback ? (
                                    <View style={styles.aiBox}>
                                        <View style={styles.aiHead}>
                                            <Ionicons name="sparkles" size={12} color={V4.red} />
                                            <Text style={styles.aiLabel}>AI 감독관</Text>
                                        </View>
                                        <Text style={styles.aiText}>{f.aiFeedback}</Text>
                                    </View>
                                ) : null}

                                <View style={styles.reactionRow}>
                                    {QUICK_REACTIONS.map((emoji) => {
                                        const on = myReactions.includes(emoji);
                                        const count = f.reactionCounts?.[emoji] ?? 0;
                                        return (
                                            <Press
                                                key={emoji}
                                                style={[styles.reaction, on && styles.reactionOn]}
                                                scale={0.85}
                                                haptic="select"
                                                onPress={() => onToggleReaction?.(f.checkInId, emoji)}
                                            >
                                                <Text style={styles.reactionEmoji}>{emoji}</Text>
                                                {count > 0 ? <Text style={[styles.reactionCount, on && styles.fCountOn]}>{count}</Text> : null}
                                            </Press>
                                        );
                                    })}
                                </View>

                                <View style={styles.footer}>
                                    <Press
                                        style={styles.fBtn}
                                        scale={0.88}
                                        haptic={f.isLikedByMe ? 'light' : 'medium'}
                                        onPress={() => onToggleLike?.(f.checkInId, f.isLikedByMe)}
                                    >
                                        {/* 좋아요가 켜지는 순간 하트가 튀어나온다 */}
                                        <Animated.View key={f.isLikedByMe ? 'on' : 'off'} entering={f.isLikedByMe ? ZoomIn.springify().damping(10).stiffness(280) : undefined}>
                                            <Ionicons
                                                name={f.isLikedByMe ? 'heart' : 'heart-outline'}
                                                size={17}
                                                color={f.isLikedByMe ? V4.red : V4.ink2}
                                            />
                                        </Animated.View>
                                        <Text style={[styles.fText, f.isLikedByMe && styles.fCountOn]}>좋아요 {f.likeCount ?? 0}</Text>
                                    </Press>
                                    <Press style={styles.fBtn} scale={0.88} onPress={() => onOpenComments?.(f.checkInId)}>
                                        <Ionicons name="chatbubble-outline" size={16} color={V4.ink2} />
                                        <Text style={styles.fText}>댓글 {f.commentCount ?? 0}</Text>
                                    </Press>
                                    {canReport && (
                                        <Press style={styles.fBtn} scale={0.88} onPress={() => setReportId(f.checkInId)} accessibilityLabel={`${f.nickname}의 피드 신고`}>
                                            <Ionicons name="flag-outline" size={15} color={V4.ink3} />
                                            <Text style={[styles.fText, styles.fTextMuted]}>신고하기</Text>
                                        </Press>
                                    )}
                                </View>
                            </Card>
                        </Animated.View>
                    );
                })
            )}
            <ReportModal visible={reportId !== null} targetType="CHECKIN" targetId={reportId ?? 0} onClose={() => setReportId(null)} />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: 14 },
    flex: { flex: 1 },

    head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    name: { ...T.bodyB, fontSize: 15, color: V4.ink },
    time: { ...T.small, color: V4.ink3, marginTop: 1 },

    actionChip: {
        flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '45%',
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 5,
    },
    actionText: { ...T.caption, color: V4.ink2, flexShrink: 1 },
    proof: { width: '100%', aspectRatio: 1.6, borderRadius: 18, borderCurve: 'continuous', marginTop: 14, backgroundColor: V4.surface },
    note: { ...T.body, fontSize: 15, lineHeight: 22, color: V4.ink, marginTop: 12 },
    aiBox: { backgroundColor: V4.surface, borderRadius: R4.md, padding: 12, marginTop: 12, gap: 6 },
    aiHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    aiLabel: { ...T.caption, fontSize: 11, color: V4.red },
    aiText: { ...T.small, color: V4.ink2 },

    reactionRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
    reaction: {
        flexDirection: 'row', alignItems: 'center', gap: 3,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 5,
    },
    reactionOn: { backgroundColor: V4.redSoft },
    reactionEmoji: { fontSize: 13 },
    reactionCount: { ...T.caption, color: V4.ink3 },

    footer: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22,
        marginTop: 12, paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    fBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
    fText: { ...T.small, fontSize: 13.5, color: V4.ink2 },
    fTextMuted: { color: V4.ink3 },
    fCountOn: { color: V4.red },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 30 },
    emptyText: { ...T.body, color: V4.ink3, textAlign: 'center' },
});
