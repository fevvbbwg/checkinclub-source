import React, { useEffect, useRef, useState } from 'react';
import {
    Image,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    FadeIn,
    FadeInDown,
    useAnimatedStyle,
    useSharedValue,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import SupervisorSays from '@components/supervisor/SupervisorSays';
import HoldToStart from './HoldToStart';
import homeService from '@/services/HomeService';
import { TodayTask } from '../../../types/goal';
import { L4, R4, Spring, T, V4 } from '@/constants/v4';
import IconButton from '@components/v4/IconButton';

interface CheckInModalProps {
    visible: boolean;
    action: TodayTask | null;
    note: string;
    setNote: (text: string) => void;
    valueReported: string;
    setValueReported: (text: string) => void;
    photo: string | null;
    loading: boolean;
    onPhotoPress: () => void;
    onSubmit: () => void;
    onClose: () => void;
}

const MAX_NOTE = 200;

const rise = (i: number) => FadeInDown.delay(80 + i * 60).springify().damping(18).stiffness(170);

function Need({ required }: { required: boolean }) {
    return (
        <View style={[styles.need, required && styles.needOn]}>
            <Text style={[styles.needText, required && styles.needTextOn]}>{required ? '필수' : '선택'}</Text>
        </View>
    );
}

/**
 * 오늘의 체크인. 전체 화면 모달로 뜬다.
 * 이 할 일에 꼭 필요한 칸을 먼저 크게 보여 주고, 선택 칸은 작게 뒤로 둔다.
 * 그만두려면 왼쪽 위 닫기 하나면 된다.
 */
export default function CheckInModal({
    visible,
    action,
    note,
    setNote,
    valueReported,
    setValueReported,
    photo,
    loading,
    onPhotoPress,
    onSubmit,
    onClose,
}: CheckInModalProps) {
    const insets = useSafeAreaInsets();
    const [focus, setFocus] = useState<'num' | 'memo' | null>(null);

    const method = action?.verificationMethod;
    const needsNumeric =
        action?.actionKind === 'MEASUREMENT' ||
        method === 'NUMERIC_ONLY' ||
        method === 'NUMERIC_PHOTO';
    const needsPhoto = ['PHOTO_ONLY', 'PHOTO_TEXT', 'NUMERIC_PHOTO'].includes(method as string);
    const needsText = ['TEXT_ONLY', 'PHOTO_TEXT'].includes(method as string);

    const numericOk = !needsNumeric || (!!valueReported.trim() && !isNaN(Number(valueReported)));
    const photoOk = !needsPhoto || !!photo;
    const textOk = !needsText || note.trim().length > 0;
    const canSubmit = numericOk && photoOk && textOk && !loading;

    // 필수 칸을 다 채우는 순간 버튼이 한 번 튀어 오른다 — 이제 눌러도 된다는 신호
    const pulse = useSharedValue(1);
    const ready = canSubmit;
    const wasReady = useRef(ready);
    useEffect(() => {
        if (ready && !wasReady.current) {
            pulse.value = withSequence(withTiming(1.05, { duration: 110 }), withSpring(1, Spring.bouncy));
        }
        wasReady.current = ready;
    }, [ready, pulse]);
    const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

    const [holding, setHolding] = useState(false);
    useEffect(() => {
        if (!visible) setHolding(false);
    }, [visible]);
    const racer = holding ? homeService.peek() : null;

    if (!action) return null;

    const noteBlock = (
        <Animated.View entering={rise(3)} style={styles.block}>
            <View style={styles.labelRow}>
                <Text style={styles.label}>한마디</Text>
                <Need required={needsText} />
            </View>
            <View style={[styles.field, styles.memo, !needsText && styles.memoSmall, focus === 'memo' && styles.fieldFocus]}>
                <TextInput
                    style={styles.memoInput}
                    placeholder="오늘 실천을 한 문장으로 남겨보세요."
                    placeholderTextColor={V4.ink4}
                    value={note}
                    onChangeText={setNote}
                    multiline
                    maxLength={MAX_NOTE}
                    editable={!loading}
                    onFocus={() => setFocus('memo')}
                    onBlur={() => setFocus(null)}
                />
                <Text style={styles.counter}>{note.length}/{MAX_NOTE}</Text>
            </View>
        </Animated.View>
    );

    const photoBlock = (
        <Animated.View entering={rise(4)} style={styles.block}>
            <View style={styles.labelRow}>
                <Text style={styles.label}>오늘의 사진</Text>
                <Need required={needsPhoto} />
            </View>
            <Press
                scale={0.98}
                style={[styles.photoBox, !needsPhoto && !photo && styles.photoSmall]}
                onPress={onPhotoPress}
                disabled={loading}
            >
                {photo ? (
                    <Animated.View entering={FadeIn.duration(260)} style={StyleSheet.absoluteFill}>
                        <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
                        <View style={styles.photoChip}>
                            <Ionicons name="camera-reverse-outline" size={14} color={V4.ink} />
                            <Text style={styles.photoChipText}>변경</Text>
                        </View>
                    </Animated.View>
                ) : (
                    <>
                        <Ionicons name="camera" size={20} color={needsPhoto ? V4.red : V4.ink3} />
                        <Text style={styles.photoHint}>사진 추가</Text>
                    </>
                )}
            </Press>
        </Animated.View>
    );

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
            <View style={styles.root}>
                <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                        <IconButton icon="close" onPress={onClose} />
                        <Text style={styles.barTitle}>체크인</Text>
                        <View style={styles.iconSlot} />
                    </View>

                    <ScrollView
                        style={styles.flex}
                        contentContainerStyle={styles.scroll}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <Animated.View entering={rise(0)} style={styles.hero}>
                            {!!action.goalTitle && (
                                <Text style={styles.eyebrow} numberOfLines={1}>{action.goalTitle}</Text>
                            )}
                            <Text style={styles.title} numberOfLines={3}>{action.title}</Text>
                            {!!action.description && (
                                <Text style={styles.desc} numberOfLines={3}>{action.description}</Text>
                            )}
                        </Animated.View>

                        {!!action.rationale && (
                            <Animated.View entering={rise(1)}>
                                <SupervisorSays size={56} mood="happy" title="왜 이걸 하나요" subtitle={action.rationale} />
                            </Animated.View>
                        )}

                        <View style={styles.form}>
                            {needsNumeric && (
                                <Animated.View entering={rise(2)} style={styles.block}>
                                    <View style={styles.labelRow}>
                                        <Text style={styles.label}>측정값</Text>
                                        <Need required />
                                    </View>
                                    <View style={[styles.field, styles.numField, focus === 'num' && styles.fieldFocus]}>
                                        <TextInput
                                            style={styles.numInput}
                                            placeholder="0"
                                            placeholderTextColor={V4.ink4}
                                            value={valueReported}
                                            onChangeText={setValueReported}
                                            keyboardType="decimal-pad"
                                            editable={!loading}
                                            onFocus={() => setFocus('num')}
                                            onBlur={() => setFocus(null)}
                                        />
                                    </View>
                                </Animated.View>
                            )}

                            {needsPhoto && photoBlock}
                            {needsText && noteBlock}
                            {!needsText && noteBlock}
                            {!needsPhoto && photoBlock}
                        </View>
                    </ScrollView>

                    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        <Animated.View style={pulseStyle}>
                            <Button
                                label="출발 준비"
                                icon="flag"
                                disabled={!canSubmit}
                                onPress={() => { Keyboard.dismiss(); setHolding(true); }}
                            />
                        </Animated.View>
                    </View>
                </KeyboardAvoidingView>

                {holding && (
                    <HoldToStart
                        eyebrow={action.goalTitle}
                        title={action.title}
                        level={racer?.vehicleLevel}
                        streak={racer?.currentStreak}
                        loading={loading}
                        onComplete={onSubmit}
                        onClose={() => setHolding(false)}
                    />
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
    iconSlot: { width: 40 },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, color: V4.ink },

    scroll: { paddingHorizontal: L4.pad, paddingBottom: 24, gap: 22 },
    hero: { paddingTop: 10 },
    eyebrow: { ...T.small, color: V4.ink3 },
    title: { ...T.title, color: V4.ink, marginTop: 6 },
    desc: { ...T.body, color: V4.ink2, marginTop: 8 },

    form: { gap: 22 },
    block: { gap: 10 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { ...T.bodyB, color: V4.ink },
    need: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R4.full, backgroundColor: V4.surface },
    needOn: { backgroundColor: V4.redSoft },
    needText: { ...T.caption, fontSize: 11, color: V4.ink3 },
    needTextOn: { color: V4.red },

    field: {
        borderRadius: R4.md, backgroundColor: V4.bg,
        borderWidth: 1.5, borderColor: 'transparent',
    },
    // 입력 중인 칸만 테두리가 생긴다 — 회색 면에서 흰 면으로 떠오르듯
    fieldFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    numField: { paddingVertical: 14, paddingHorizontal: 18 },
    numInput: { ...T.numLg, color: V4.ink, padding: 0, fontVariant: ['tabular-nums'] },
    memo: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, minHeight: 120 },
    memoSmall: { minHeight: 88 },
    memoInput: { ...T.body, color: V4.ink, padding: 0, flex: 1, minHeight: 40, textAlignVertical: 'top' },
    counter: { ...T.caption, color: V4.ink4, alignSelf: 'flex-end' },

    photoBox: {
        height: 180, borderRadius: R4.md, borderCurve: 'continuous',
        backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center', gap: 8,
        overflow: 'hidden',
    },
    photoSmall: { height: 56, flexDirection: 'row' },
    photo: { width: '100%', height: '100%' },
    photoChip: {
        position: 'absolute', right: 12, bottom: 12,
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: R4.full,
        backgroundColor: 'rgba(255,255,255,0.9)',
    },
    photoChipText: { ...T.caption, color: V4.ink },
    photoHint: { ...T.small, color: V4.ink2 },

    footer: {
        paddingHorizontal: L4.pad, paddingTop: 12,
        backgroundColor: V4.bg,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
});
