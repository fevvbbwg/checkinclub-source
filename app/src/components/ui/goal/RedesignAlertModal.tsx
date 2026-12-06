import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import Button from '@components/v4/Button';
import Sheet from '@components/v4/Sheet';
import { CoachLine } from './parts';
import { R4, T, V4 } from '@/constants/v4';

interface Props {
    visible: boolean;
    goalTitle: string;
    goalId: number;
    consecutiveFailures: number;
    loading?: boolean;
    onAccept: () => void;
    onDismiss: () => void;
}

const rise = (i: number) => FadeInDown.delay(120 + i * 60).springify().damping(18).stiffness(180);

/**
 * 연속으로 놓친 목표에 재설계를 권하는 시트. 꾸짖는 경고가 아니라 제안으로 읽혀야 해서
 * 빨강은 위쪽 알약 하나에만 두고, 감독관이 괜찮다고 먼저 말한다.
 */
export function RedesignAlertModal({
    visible,
    goalTitle,
    consecutiveFailures,
    loading = false,
    onAccept,
    onDismiss,
}: Props) {
    return (
        <Sheet visible={visible} onClose={onDismiss} height={0.56}>
            {(close) => (
                <View style={styles.body}>
                    <Animated.View entering={rise(0)} style={styles.pill}>
                        <Text style={styles.pillText}>{consecutiveFailures}일 연속 목표 미달성</Text>
                    </Animated.View>

                    <Animated.Text entering={rise(1)} style={styles.title} numberOfLines={3}>
                        {goalTitle ? `${goalTitle} 코스를 다시 짜 볼까요?` : '코스를 다시 짜 볼까요?'}
                    </Animated.Text>
                    <Animated.Text entering={rise(2)} style={styles.text}>
                        {consecutiveFailures}일 연속으로 할 일을 다 끝내지 못했어요. 더 쉬운 첫걸음으로 바꿔 드릴게요.
                    </Animated.Text>

                    <Animated.View entering={rise(3)}>
                        <CoachLine text="지금 멈춰도 괜찮아요. 코스만 조금 바꾸면 돼요." size={48} />
                    </Animated.View>

                    {loading ? (
                        <Animated.View entering={FadeIn.duration(200)} style={styles.loading}>
                            <ActivityIndicator color={V4.red} />
                            <Text style={styles.loadingText}>코스를 다시 짜는 중...</Text>
                        </Animated.View>
                    ) : (
                        <Animated.View entering={rise(4)} style={styles.actions}>
                            <Button label="AI 재설계 받기" onPress={onAccept} />
                            <Button label="괜찮아, 내가 해볼게" variant="secondary" onPress={close} />
                        </Animated.View>
                    )}
                </View>
            )}
        </Sheet>
    );
}

const styles = StyleSheet.create({
    body: { flex: 1, gap: 14, paddingHorizontal: 4 },
    pill: {
        alignSelf: 'stretch', backgroundColor: V4.redSoft, borderRadius: R4.full,
        paddingHorizontal: 14, paddingVertical: 7,
    },
    pillText: { ...T.caption, fontSize: 12, color: V4.red },
    title: { ...T.title, fontSize: 22, lineHeight: 30, color: V4.ink },
    text: { ...T.body, color: V4.ink2, marginTop: -4 },
    loading: { alignItems: 'center', gap: 10, paddingVertical: 18 },
    loadingText: { ...T.small, color: V4.ink3 },
    actions: { gap: 10, marginTop: 'auto' },
});
