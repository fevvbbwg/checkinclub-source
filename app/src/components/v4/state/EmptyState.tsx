import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { ArtName, StateHero } from './StateArt';
import { R4, T, V4 } from '@/constants/v4';

/**
 * 비어 있는 자리 — 아이콘 묶음, 한 줄 제목, 한 줄 설명, 할 일 하나.
 * progress 를 주면 '기록 부족' 형태가 된다: 조건까지 얼마나 왔는지 막대와 숫자로 보여 준다.
 */
export default function EmptyState({
    art = ['flag', 'target', 'bolt'],
    title,
    body,
    action,
    chips,
    progress,
    compact = false,
    style,
}: {
    art?: ArtName[];
    title: string;
    body?: string;
    action?: { label: string; onPress: () => void; icon?: React.ComponentProps<typeof Button>['icon'] };
    /** 예시 문장 — 누르면 그 문장으로 이어진다 */
    chips?: { label: string; onPress: () => void }[];
    /** 조건까지의 진행 — 예: 체크인 1 / 3일 */
    progress?: { value: number; total: number; unit?: string };
    /** 카드 안처럼 좁은 자리 */
    compact?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const rise = (i: number) => (reduced ? undefined : FadeInDown.delay(60 + i * 70).springify().damping(18).stiffness(170));
    const pct = progress && progress.total > 0 ? (progress.value / progress.total) * 100 : 0;

    return (
        <View style={[styles.wrap, compact && styles.wrapCompact, style]}>
            {art.length > 0 && (
                <Animated.View entering={rise(0)} style={styles.art}>
                    <StateHero names={art} size={compact ? 48 : 64} />
                </Animated.View>
            )}
            <Animated.View entering={rise(1)} style={styles.copy}>
                <Text style={[compact ? styles.titleSm : styles.title]}>{title}</Text>
                {!!body && <Text style={styles.body}>{body}</Text>}
            </Animated.View>

            {!!progress && (
                <Animated.View entering={rise(2)} style={styles.progress}>
                    <Progress percent={pct} height={8} delay={240} />
                    <Text style={styles.progressText}>
                        {progress.value} / {progress.total}{progress.unit ?? ''}
                    </Text>
                </Animated.View>
            )}

            {!!action && (
                <Animated.View entering={rise(3)} style={styles.action}>
                    <Button label={action.label} icon={action.icon} onPress={action.onPress} />
                </Animated.View>
            )}

            {!!chips?.length && (
                <Animated.View entering={rise(4)} style={styles.chips}>
                    {chips.map((c) => (
                        <Press key={c.label} scale={0.94} haptic="select" onPress={c.onPress} style={styles.chip}>
                            <Text style={styles.chipText} numberOfLines={1}>{c.label}</Text>
                        </Press>
                    ))}
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignSelf: 'stretch', paddingTop: 40, paddingBottom: 12 },
    wrapCompact: { paddingTop: 20, paddingBottom: 4 },
    art: { alignItems: 'center', marginBottom: 20 },
    copy: { alignItems: 'center', gap: 8 },
    title: { ...T.title, color: V4.ink, textAlign: 'center' },
    titleSm: { ...T.h, fontSize: 18, lineHeight: 24, color: V4.ink, textAlign: 'center' },
    body: { ...T.body, color: V4.ink2, textAlign: 'center' },
    progress: { marginTop: 22, gap: 10 },
    progressText: { ...T.small, color: V4.ink3, textAlign: 'center', fontVariant: ['tabular-nums'] },
    action: { alignSelf: 'stretch', marginTop: 22 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
    chip: {
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: R4.full,
        backgroundColor: V4.surface,
    },
    chipText: { ...T.small, color: V4.ink2 },
});
