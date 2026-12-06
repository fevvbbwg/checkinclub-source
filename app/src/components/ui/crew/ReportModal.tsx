import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, LinearTransition, SlideInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import { R4, S4, T, V4 } from '@/constants/v4';
import { submitReport, ReportTargetType } from '@/services/reportService';

const REASONS = ['욕설·혐오 표현', '음란·폭력 콘텐츠', '스팸·광고', '허위·부정한 인증'];

/** 신고 사유 한 칸. 고르면 빨간 테두리가 돌고 오른쪽 동그라미가 빨갛게 찬다 */
function Reason({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
    return (
        <Press
            scale={0.98}
            haptic="select"
            onPress={onPress}
            style={[styles.reason, on && styles.reasonOn]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
        >
            <Text style={styles.reasonText}>{label}</Text>
            <View style={[styles.radio, on && styles.radioOn]}>
                {on && <Animated.View entering={ZoomIn.springify().damping(12).stiffness(300)} style={styles.radioDot} />}
            </View>
        </Press>
    );
}

/**
 * 신고 시트. 바닥에서 올라오고, 접수되면 같은 시트가 완료 화면으로 줄어든다.
 * 사유는 고르거나 직접 적는다 — 직접 적은 글이 있으면 그 글을 보낸다.
 */
export default function ReportModal({ visible, targetType, targetId, onClose }: {
    visible: boolean; targetType: ReportTargetType; targetId: number; onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const [picked, setPicked] = useState('');
    const [custom, setCustom] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [focus, setFocus] = useState(false);

    const reason = custom.trim() || picked;

    const close = () => {
        if (submitting) return;
        setPicked(''); setCustom(''); setError(''); setSubmitted(false); onClose();
    };

    const submit = async () => {
        if (!reason.trim()) { setError('신고 사유를 선택하거나 입력해 주세요.'); return; }
        if (!targetId || targetId <= 0) { setError('신고 대상을 확인할 수 없습니다.'); return; }
        setSubmitting(true); setError('');
        try {
            await submitReport(targetType, targetId, reason);
            setSubmitted(true);
        } catch (cause: any) {
            setError(cause?.response?.data?.message || '신고를 접수하지 못했습니다. 다시 시도해 주세요.');
        } finally { setSubmitting(false); }
    };

    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, styles.dim]}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="신고 창 닫기" />
                </Animated.View>

                <Animated.View
                    entering={SlideInDown.springify().damping(20).stiffness(180)}
                    layout={LinearTransition.springify().damping(20)}
                    style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}
                >
                    <View style={styles.grabber} />

                    {submitted ? (
                        <Animated.View key="done" entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={styles.done}>
                            <Animated.View entering={ZoomIn.springify().damping(11).stiffness(220)} style={[styles.okBadge, S4.red]}>
                                <Ionicons name="checkmark" size={34} color={V4.onRed} />
                            </Animated.View>
                            <Text style={[styles.title, styles.center]}>신고 접수 완료</Text>
                            <Text style={[styles.help, styles.center]}>신고 내용이 관리자에게 전달되었습니다.</Text>
                            <Button label="확인" onPress={close} style={styles.full} />
                        </Animated.View>
                    ) : (
                        <Animated.View key="form" exiting={FadeOut.duration(120)} style={styles.form}>
                            <Text style={styles.title}>신고하기</Text>
                            <Text style={styles.help}>신고 사유를 선택하거나 직접 적어 주세요.</Text>
                            <View style={styles.reasons}>
                                {REASONS.map((item) => (
                                    <Reason
                                        key={item}
                                        label={item}
                                        on={!custom.trim() && picked === item}
                                        onPress={() => { setPicked(item); setCustom(''); setError(''); }}
                                    />
                                ))}
                            </View>
                            <TextInput
                                value={custom}
                                onChangeText={(v) => { setCustom(v); setError(''); }}
                                placeholder="직접 입력"
                                placeholderTextColor={V4.ink3}
                                multiline
                                maxLength={500}
                                editable={!submitting}
                                onFocus={() => setFocus(true)}
                                onBlur={() => setFocus(false)}
                                style={[styles.input, focus && styles.inputFocus]}
                            />
                            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                            <View style={styles.actions}>
                                <Button label="취소" variant="secondary" onPress={close} disabled={submitting} style={styles.cancel} />
                                <Button label="신고 접수" onPress={() => void submit()} loading={submitting} style={styles.submit} />
                            </View>
                        </Animated.View>
                    )}
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1, justifyContent: 'flex-end' },
    dim: { backgroundColor: 'rgba(17,17,20,0.38)' },
    sheet: {
        backgroundColor: V4.bg,
        borderTopLeftRadius: R4.sheet, borderTopRightRadius: R4.sheet, borderCurve: 'continuous',
        paddingHorizontal: 20, paddingTop: 10,
        shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.12, shadowRadius: 24, elevation: 20,
    },
    grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: V4.surface2, marginBottom: 18 },

    form: { gap: 12 },
    title: { ...T.title, color: V4.ink },
    center: { textAlign: 'center' },
    help: { ...T.small, fontSize: 13.5, lineHeight: 19, color: V4.ink2, marginTop: -4, marginBottom: 4 },
    reasons: { gap: 10 },
    reason: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        minHeight: 60, borderRadius: 20, borderCurve: 'continuous',
        paddingHorizontal: 18, backgroundColor: V4.bg,
        borderWidth: 1.5, borderColor: V4.line,
    },
    reasonOn: { borderColor: V4.red, backgroundColor: V4.redSoft },
    reasonText: { ...T.bodyB, fontSize: 15, color: V4.ink },
    radio: {
        width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
    radioOn: { borderColor: V4.red },
    radioDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: V4.red },
    input: {
        ...T.body, color: V4.ink, minHeight: 56, maxHeight: 120,
        backgroundColor: V4.surface, borderRadius: 20, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 18, paddingTop: 17, paddingBottom: 15, textAlignVertical: 'top',
    },
    inputFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    error: { ...T.small, color: V4.red },
    actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
    cancel: { flex: 1, height: 56 },
    submit: { flex: 1.5, height: 56 },

    done: { alignItems: 'center', gap: 10, paddingTop: 8 },
    okBadge: {
        width: 72, height: 72, borderRadius: 36, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center', marginBottom: 6,
    },
    full: { alignSelf: 'stretch', marginTop: 16, height: 56 },
});
