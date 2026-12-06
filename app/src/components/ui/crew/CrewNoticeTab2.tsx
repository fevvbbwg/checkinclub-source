import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import crewService, { CrewNotice } from '@/services/CrewService';

import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import ErrorState from '@components/v4/state/ErrorState';
import { R4, T, V4 } from '@/constants/v4';

import { monthDay, rise } from './CrewKit';

export default function CrewNoticeTab2({ crewId, isLeader }: { crewId: number; isLeader: boolean }) {
    const [notices, setNotices] = useState<CrewNotice[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<CrewNotice | null>(null);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [pinned, setPinned] = useState(false);
    const [focus, setFocus] = useState<'title' | 'content' | null>(null);
    const [openId, setOpenId] = useState<number | null>(null);
    const toggle = (id: number) => setOpenId((p) => (p === id ? null : id));

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            const data = await crewService.getNotices(crewId);
            setNotices([...data].sort((a, b) =>
                Number(b.isPinned) - Number(a.isPinned) || String(b.createdAt).localeCompare(String(a.createdAt))));
        } catch (e: any) {
            console.log('crew notices error', e?.response?.data || e);
            setLoadError('공지사항을 불러오지 못했어요.');
        }
    }, [crewId]);

    useEffect(() => { load(); }, [load]);

    const pinnedList = notices.filter((n) => n.isPinned);
    const restList = notices.filter((n) => !n.isPinned);

    const resetForm = () => { setTitle(''); setContent(''); setPinned(false); setEditTarget(null); setFormOpen(false); };

    const submit = async () => {
        if (!title.trim() || !content.trim()) {
            Alert.alert('입력 필요', '제목과 내용을 모두 입력해주세요.');
            return;
        }
        try {
            if (editTarget) {
                await crewService.updateNotice(crewId, editTarget.noticeId, { title, content, isPinned: pinned });
            } else {
                await crewService.createNotice(crewId, { title, content, isPinned: pinned });
            }
            resetForm();
            load();
        } catch (e: any) {
            Alert.alert('오류', e?.response?.data?.message ?? '오류가 발생했습니다.');
        }
    };

    const startEdit = (n: CrewNotice) => {
        setEditTarget(n);
        setTitle(n.title);
        setContent(n.content);
        setPinned(n.isPinned);
        setFormOpen(true);
    };

    const del = (n: CrewNotice) => {
        Alert.alert('공지 삭제', '이 공지를 삭제할까요?', [
            { text: '취소', style: 'cancel' },
            {
                text: '삭제', style: 'destructive', onPress: async () => {
                    try {
                        await crewService.deleteNotice(crewId, n.noticeId);
                        setNotices((prev) => prev.filter((x) => x.noticeId !== n.noticeId));
                    } catch (e: any) {
                        Alert.alert('오류', e?.response?.data?.message ?? '삭제에 실패했습니다.');
                    }
                },
            },
        ]);
    };

    return (
        <View style={styles.wrap}>
            {isLeader && (
                formOpen ? (
                    <Animated.View key="form" entering={FadeInDown.springify().damping(18)} exiting={FadeOut.duration(140)}>
                        <Card padding={18}>
                            <Text style={styles.formTitle}>{editTarget ? '공지 수정' : '새 공지 작성'}</Text>
                            <TextInput
                                style={[styles.input, focus === 'title' && styles.inputFocus]}
                                placeholder="제목"
                                placeholderTextColor={V4.ink4}
                                value={title}
                                onChangeText={setTitle}
                                onFocus={() => setFocus('title')}
                                onBlur={() => setFocus(null)}
                            />
                            <TextInput
                                style={[styles.input, styles.textarea, focus === 'content' && styles.inputFocus]}
                                placeholder="내용을 입력하세요"
                                placeholderTextColor={V4.ink4}
                                value={content}
                                onChangeText={setContent}
                                multiline
                                onFocus={() => setFocus('content')}
                                onBlur={() => setFocus(null)}
                            />
                            <View style={styles.pinRow}>
                                <View style={styles.pinLabelRow}>
                                    <Ionicons name="pin-outline" size={16} color={V4.ink2} />
                                    <Text style={styles.pinLabel}>상단 고정</Text>
                                </View>
                                <Switch
                                    value={pinned}
                                    onValueChange={setPinned}
                                    trackColor={{ true: V4.red, false: V4.surface2 }}
                                    thumbColor={V4.bg}
                                />
                            </View>
                            <View style={styles.formBtns}>
                                <Button label="취소" variant="secondary" onPress={resetForm} style={styles.cancelBtn} />
                                <Button label={editTarget ? '수정' : '등록'} onPress={submit} style={styles.saveBtn} />
                            </View>
                        </Card>
                    </Animated.View>
                ) : (
                    <Animated.View key="write" entering={FadeIn.duration(180)}>
                        <Button label="공지 작성" icon="add" variant="secondary" onPress={() => setFormOpen(true)} style={styles.writeBtn} />
                    </Animated.View>
                )
            )}

            {notices.length === 0 && loadError ? (
                <ErrorState title="공지사항을 불러오지 못했어요" onRetry={load} />
            ) : notices.length === 0 ? (
                <Card style={styles.empty}>
                    <Ionicons name="megaphone-outline" size={30} color={V4.ink4} />
                    <Text style={styles.emptyText}>아직 공지가 없어요.</Text>
                </Card>
            ) : (
                <>
                    {/* 고정 공지는 한 장씩 따로 앞에 선다 */}
                    {pinnedList.map((n, i) => (
                        <Animated.View key={n.noticeId} entering={rise(i)} layout={LinearTransition.springify().damping(20)}>
                            <Card padding={18}>
                                <NoticeRow
                                    n={n}
                                    first
                                    pinned
                                    open={openId === n.noticeId}
                                    onToggle={() => toggle(n.noticeId)}
                                    isLeader={isLeader}
                                    onEdit={() => startEdit(n)}
                                    onDelete={() => del(n)}
                                />
                            </Card>
                        </Animated.View>
                    ))}
                    {restList.length > 0 && (
                        <Animated.View entering={rise(pinnedList.length)} layout={LinearTransition.springify().damping(20)}>
                            <Card padding={18} style={styles.listCard}>
                                {restList.map((n, i) => (
                                    <NoticeRow
                                        key={n.noticeId}
                                        n={n}
                                        first={i === 0}
                                        open={openId === n.noticeId}
                                        onToggle={() => toggle(n.noticeId)}
                                        isLeader={isLeader}
                                        onEdit={() => startEdit(n)}
                                        onDelete={() => del(n)}
                                    />
                                ))}
                            </Card>
                        </Animated.View>
                    )}
                </>
            )}
        </View>
    );
}

/** 공지 한 줄. 누르면 본문이 아래로 펼쳐진다 */
function NoticeRow({ n, first, pinned, open, onToggle, isLeader, onEdit, onDelete }: {
    n: CrewNotice; first?: boolean; pinned?: boolean; open: boolean; onToggle: () => void;
    isLeader: boolean; onEdit: () => void; onDelete: () => void;
}) {
    return (
        <View style={[styles.row, !first && styles.rowLine]}>
            <Press scale={0.98} onPress={onToggle} style={styles.rowHead} accessibilityState={{ expanded: open }}>
                <View style={styles.flex}>
                    <Text style={styles.noticeTitle} numberOfLines={open ? undefined : 1}>{n.title}</Text>
                    <Text style={styles.noticeMeta}>{[n.authorNickname, monthDay(n.createdAt)].filter(Boolean).join(' · ')}</Text>
                </View>
                {pinned ? <Ionicons name="pin" size={18} color={V4.ink} /> : null}
            </Press>
            {open ? (
                <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
                    <Text style={styles.noticeContent}>{n.content}</Text>
                    {isLeader ? (
                        <View style={styles.noticeActions}>
                            <Press scale={0.9} onPress={onEdit} hitSlop={8} style={styles.iconBtn} accessibilityLabel="공지 수정">
                                <Ionicons name="create-outline" size={16} color={V4.ink2} />
                                <Text style={styles.iconBtnText}>수정</Text>
                            </Press>
                            <Press scale={0.9} onPress={onDelete} hitSlop={8} style={styles.iconBtn} accessibilityLabel="공지 삭제">
                                <Ionicons name="trash-outline" size={16} color={V4.ink2} />
                                <Text style={styles.iconBtnText}>삭제</Text>
                            </Press>
                        </View>
                    ) : null}
                </Animated.View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 14 },
    flex: { flex: 1 },

    writeBtn: { backgroundColor: V4.bg },
    formTitle: { ...T.h, color: V4.ink, marginBottom: 14 },
    input: {
        ...T.body, color: V4.ink,
        backgroundColor: V4.surface, borderRadius: R4.md,
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 13, marginBottom: 10,
    },
    // 입력 중인 칸만 흰 면 위에 빨간 테두리로 떠오른다
    inputFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    textarea: { height: 110, textAlignVertical: 'top' },
    pinRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 16 },
    pinLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    pinLabel: { ...T.bodyB, fontSize: 14, color: V4.ink2 },
    formBtns: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, height: 50 },
    saveBtn: { flex: 1.6, height: 50 },

    listCard: { paddingVertical: 8 },
    row: { paddingVertical: 10 },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
    noticeTitle: { ...T.bodyB, fontSize: 15, lineHeight: 21, color: V4.ink },
    noticeMeta: { ...T.small, fontSize: 13, color: V4.ink3, marginTop: 2 },
    noticeContent: { ...T.body, lineHeight: 21, color: V4.ink2, marginTop: 10 },
    noticeActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
    iconBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 12, paddingVertical: 7,
    },
    iconBtnText: { ...T.caption, color: V4.ink2 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 30 },
    emptyText: { ...T.body, color: V4.ink3 },
});
