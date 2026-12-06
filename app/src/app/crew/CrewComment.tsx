import React, { useState, useEffect } from 'react';
import {
    View, Text, FlatList, TextInput, Image,
    StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import crewService from '@/services/CrewService';
import { resolveImageUrl } from '@utils/image';
import Press from '@components/v4/Press';
import Aura from '@components/v4/Aura';
import { L4, R4, S4, T, V4 } from '@/constants/v4';
import IconButton from '@components/v4/IconButton';
import { fullImageUrl, MemberFace, postTime, timeAgo } from '@components/ui/crew/CrewKit';

/** 댓글을 단 원글 — 피드에서 넘겨받은 짧은 정보로 다시 그린다 */
function PostCard({ author, authorId, avatar, photo, note, at }: Record<string, string | undefined>) {
    const photoUri = fullImageUrl(photo);
    return (
        <Animated.View entering={FadeInDown.springify().damping(18)} style={[styles.post, S4.card]}>
            <View style={styles.postHead}>
                <MemberFace uri={fullImageUrl(avatar)} seed={authorId ? Number(authorId) : author} size={44} />
                <View style={styles.flex}>
                    <Text style={styles.postName} numberOfLines={1}>{author}</Text>
                    {!!at && <Text style={styles.date}>{postTime(at)}</Text>}
                </View>
            </View>
            {photoUri ? <Image source={{ uri: photoUri }} style={styles.postPhoto} resizeMode="cover" /> : null}
            {!!note && <Text style={styles.postNote}>{note}</Text>}
        </Animated.View>
    );
}

export default function CrewComments() {
    const params = useLocalSearchParams<Record<string, string>>();
    const { checkInId } = params;
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const [comments, setComments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [newComment, setNewComment] = useState('');
    const [focused, setFocused] = useState(false);

    const loadComments = async () => {
        try {
            setLoading(true);
            const data = await crewService.getComments(Number(checkInId));
            setComments(data || []);
        } catch (error) {
            console.error('댓글 로드 실패:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (checkInId) loadComments();
    }, [checkInId]);

    const handleAddComment = async () => {
        if (!newComment.trim()) return;
        try {
            await crewService.addComment(Number(checkInId), newComment);
            setNewComment('');
            loadComments();
        } catch (error) {
            console.error('댓글 등록 실패:', error);
        }
    };

    const hasText = newComment.trim().length > 0;

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.container}
        >
            <Aura height={insets.top + 220} />

            <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
                <IconButton icon="chevron-back" onPress={() => router.back()} />
                <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle}>피트스탑 수다</Text>
                    <Text style={styles.headerCount}>{comments.length}</Text>
                </View>
                <View style={styles.iconSlot} />
            </View>


            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={V4.red} />
                </View>
            ) : (
                <FlatList
                    data={comments}
                    keyExtractor={(item) => item.commentId.toString()}
                    renderItem={({ item, index }) => {
                        // 내가 쓴 말은 연한 빨강 면 위에 — 대화 속에서 내 자리가 바로 보이게
                        const mine = !!(item.isMine ?? item.mine ?? item.isMyComment);
                        return (
                            <Animated.View
                                entering={FadeInDown.delay(Math.min(index, 8) * 45).springify().damping(18).stiffness(170)}
                                style={[styles.commentItem, mine && styles.commentMine]}
                            >
                                <MemberFace uri={resolveImageUrl(item.profileImageUrl) || null} seed={item.userId ?? item.nickname} me={mine} size={40} />
                                <View style={styles.flex}>
                                    <View style={styles.metaRow}>
                                        <Text style={[styles.nickname, mine && styles.nicknameMine]} numberOfLines={1}>
                                            {item.nickname}
                                        </Text>
                                        <Text style={styles.date}>{timeAgo(item.createdAt) || item.createdAt}</Text>
                                    </View>
                                    <Text style={styles.content}>{item.content}</Text>
                                </View>
                            </Animated.View>
                        );
                    }}
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <View style={styles.emptyIcon}>
                                <Ionicons name="chatbubble-ellipses-outline" size={28} color={V4.red} />
                            </View>
                            <Text style={styles.emptyText}>첫 응원을 남겨보세요</Text>
                        </View>
                    }
                    // 원글은 목록 머리에 붙여 댓글과 함께 스크롤된다
                    ListHeaderComponent={params.author ? <PostCard {...params} /> : undefined}
                    contentContainerStyle={styles.list}
                    keyboardShouldPersistTaps="handled"
                />
            )}

            <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                <View style={[styles.inputPill, S4.card, focused && styles.inputFocus]}>
                <TextInput
                    style={styles.input}
                    placeholder="응원 한마디를 남겨 주세요"
                    placeholderTextColor={V4.ink4}
                    value={newComment}
                    onChangeText={setNewComment}
                    multiline
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                />
                <View style={styles.sendSlot}>
                    {hasText ? (
                        <Animated.View
                            entering={ZoomIn.springify().damping(12).stiffness(260)}
                            exiting={ZoomOut.duration(120)}
                        >
                            <Press onPress={handleAddComment} scale={0.86} haptic="medium" style={styles.sendBtn}>
                                <Ionicons name="arrow-up" size={20} color={V4.onRed} />
                            </Press>
                        </Animated.View>
                    ) : (
                        <View style={[styles.sendBtn, styles.sendOff]}>
                            <Ionicons name="arrow-up" size={20} color={V4.ink4} />
                        </View>
                    )}
                </View>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10 },
    iconSlot: { width: 40 },
    headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
    headerTitle: { ...T.h, fontSize: 17, color: V4.ink },
    headerCount: { ...T.bodyB, color: V4.ink3 },

    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    list: { paddingHorizontal: L4.pad, paddingTop: 8, paddingBottom: 16, gap: 6, flexGrow: 1 },

    post: {
        backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        padding: 18, marginBottom: 12,
    },
    postHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    postName: { ...T.bodyB, fontSize: 15, color: V4.ink },
    postPhoto: { width: '100%', aspectRatio: 1.6, borderRadius: 18, marginTop: 14, backgroundColor: V4.surface },
    postNote: { ...T.body, fontSize: 15, lineHeight: 22, color: V4.ink, marginTop: 12 },

    commentItem: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 12,
        paddingHorizontal: 6, paddingVertical: 12, borderRadius: R4.md,
    },
    commentMine: { backgroundColor: V4.redSoft, paddingHorizontal: 12 },
    metaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
    nickname: { flexShrink: 1, ...T.bodyB, fontSize: 15, color: V4.ink },
    nicknameMine: { color: V4.red },
    date: { ...T.small, color: V4.ink3 },
    content: { ...T.body, fontSize: 15, lineHeight: 22, color: V4.ink, marginTop: 3 },

    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
    emptyIcon: {
        width: 64, height: 64, borderRadius: 32, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center',
    },
    emptyText: { ...T.body, color: V4.ink3 },

    inputBar: { paddingHorizontal: 16, paddingTop: 8 },
    inputPill: {
        flexDirection: 'row', alignItems: 'flex-end', gap: 8,
        backgroundColor: V4.bg, borderRadius: 28, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingLeft: 18, paddingRight: 6, paddingVertical: 6,
    },
    input: {
        flex: 1, ...T.body, fontSize: 15, color: V4.ink,
        minHeight: 44, maxHeight: 110, paddingTop: 12, paddingBottom: 11,
    },
    inputFocus: { borderColor: V4.red },
    sendSlot: { width: 44, height: 44 },
    sendBtn: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    sendOff: { backgroundColor: V4.surface },
});
