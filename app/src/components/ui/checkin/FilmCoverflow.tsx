import React, { useCallback, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
    FadeIn,
    SharedValue,
    useAnimatedReaction,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Ionicons } from '@expo/vector-icons';
import Press, { haptic } from '@components/v4/Press';
import Card from '@components/v4/Card';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { resolveImageUrl } from '@utils/image';
import type { CheckInFeedItem } from '@/types/goal';
import { Spring, T, V4 } from '@/constants/v4';

const CARD_W = 186;
const CARD_H = 248;
const DRAG_STEP = 92;
const WINDOW = 5;

function Cover({ uri, index, pos }: { uri: string; index: number; pos: SharedValue<number> }) {
    const style = useAnimatedStyle(() => {
        const d = index - pos.value;
        const near = Math.max(-1, Math.min(1, d));
        const far = Math.max(0, Math.abs(d) - 1);
        return {
            zIndex: 100 - Math.round(Math.abs(d) * 10),
            transform: [
                { perspective: 760 },
                { translateX: near * CARD_W * 0.66 + Math.sign(d) * far * 26 },
                { rotateY: `${near * -52}deg` },
                { scale: 1 - Math.abs(near) * 0.14 },
            ],
        };
    });
    return (
        <Animated.View style={[styles.card, style]}>
            <Image source={{ uri }} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
        </Animated.View>
    );
}

/** 체크인 사진 커버플로. 손가락을 끄는 만큼 사진이 따라오고, 아래 눈금으로도 옮겨 다닌다 */
export default function FilmCoverflow({ items }: { items: CheckInFeedItem[] }) {
    const { width } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const reduced = useReducedMotion();
    const shots = useMemo(() => items.filter((i) => !!i.proofImageUrl), [items]);
    const last = Math.max(shots.length - 1, 0);
    const pos = useSharedValue(0);
    const start = useSharedValue(0);
    const [current, setCurrent] = useState(0);

    const changed = useCallback((i: number) => {
        setCurrent(i);
        haptic('select');
    }, []);

    useAnimatedReaction(
        () => Math.round(pos.value),
        (now, before) => {
            if (before !== null && now !== before) scheduleOnRN(changed, now);
        },
        [changed],
    );

    const settle = (target: number) => {
        'worklet';
        pos.value = reduced ? target : withSpring(target, Spring.gentle);
    };

    const pan = Gesture.Pan()
        .activeOffsetX([-8, 8])
        .failOffsetY([-14, 14])
        .onBegin(() => { start.value = pos.value; })
        .onUpdate((e) => { pos.value = Math.max(0, Math.min(last, start.value - e.translationX / DRAG_STEP)); })
        .onEnd((e) => {
            const projected = pos.value - (e.velocityX / DRAG_STEP) * 0.18;
            settle(Math.max(0, Math.min(last, Math.round(projected))));
        });

    const trackW = Math.max(width - 56, 1);
    const knob = useAnimatedStyle(() => ({
        transform: [{ translateX: last === 0 ? 0 : (pos.value / last) * (trackW - 3) }],
    }));

    if (shots.length === 0) {
        return (
            <Card style={styles.empty}>
                <Ionicons name="camera-outline" size={30} color={V4.ink4} />
                <Text style={styles.emptyTitle}>아직 사진 인증이 없어요</Text>
                <Text style={styles.emptySub}>사진으로 인증하면 여기에 쌓여요</Text>
            </Card>
        );
    }

    const shot = shots[Math.min(current, last)];
    const [, month, day] = shot.checkinDate.slice(0, 10).split('-').map(Number);
    const time = (shot.checkinTime || '').slice(11, 16);
    const ticks = Math.min(shots.length, Math.floor(trackW / 6));
    const seen = shots
        .map((s, i) => ({ s, i }))
        .filter(({ i }) => Math.abs(i - current) <= WINDOW);

    return (
        <View style={styles.stage}>
            <GestureDetector gesture={pan}>
                <View style={styles.deck} accessibilityRole="adjustable" accessibilityLabel={`체크인 사진 ${current + 1}번째, 전체 ${shots.length}장`}>
                    {seen.map(({ s, i }) => (
                        <Cover key={s.checkInId} uri={resolveImageUrl(s.proofImageUrl) as string} index={i} pos={pos} />
                    ))}
                </View>
            </GestureDetector>

            <Animated.View key={shot.checkInId} entering={FadeIn.duration(180)} style={styles.info}>
                <Text style={styles.date}>{month}월 {day}일{time ? ` ${time}` : ''}</Text>
                <Text style={styles.title} numberOfLines={2}>{shot.actionTitle}</Text>
                {!!shot.note && <Text style={styles.note} numberOfLines={2}>{shot.note}</Text>}
                {!!shot.aiFeedback && (
                    <View style={styles.ai}>
                        <Supervisor config={supervisor} size={24} still interactive={false} />
                        <Text style={styles.aiText} numberOfLines={3}>{shot.aiFeedback}</Text>
                    </View>
                )}
            </Animated.View>

            <View style={[styles.track, { width: trackW }]}>
                {Array.from({ length: ticks }, (_, t) => {
                    const target = ticks === 1 ? 0 : Math.round((t / (ticks - 1)) * last);
                    return (
                        <Press
                            key={t}
                            scale={1}
                            haptic="none"
                            onPress={() => settle(target)}
                            style={styles.tickHit}
                            accessibilityLabel={`${target + 1}번째 사진으로 이동`}
                        >
                            <View style={styles.tick} />
                        </Press>
                    );
                })}
                <Animated.View pointerEvents="none" style={[styles.knob, knob]} />
            </View>
            <Text style={styles.count}>사진 인증 {current + 1} / {shots.length}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    stage: { marginHorizontal: -20, backgroundColor: '#120F24', paddingTop: 22, paddingBottom: 18, alignItems: 'center' },
    deck: { width: '100%', height: CARD_H + 18, alignItems: 'center', overflow: 'hidden' },
    card: {
        position: 'absolute', top: 6, width: CARD_W, height: CARD_H, borderRadius: 12, borderCurve: 'continuous',
        backgroundColor: '#26223C',
    },
    image: { width: '100%', height: '100%', borderRadius: 12 },
    info: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, minHeight: 124 },
    date: { ...T.small, color: '#C9C4DA' },
    title: { ...T.h, fontSize: 17, color: '#FFFFFF', marginTop: 4, textAlign: 'center' },
    note: { ...T.body, color: '#E7E3F2', marginTop: 3, textAlign: 'center' },
    ai: {
        flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 9, paddingHorizontal: 12, paddingVertical: 7,
        borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)',
    },
    aiText: { ...T.small, color: '#FFFFFF', flexShrink: 1 },
    track: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 44, marginTop: 6 },
    tickHit: { height: 44, flex: 1, alignItems: 'center', justifyContent: 'center' },
    tick: { width: 2, height: 14, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.28)' },
    knob: { position: 'absolute', left: 0, top: 10, width: 3, height: 24, borderRadius: 2, backgroundColor: V4.coral },
    count: { ...T.caption, color: '#C9C4DA' },
    empty: { alignItems: 'center', gap: 8, paddingVertical: 40 },
    emptyTitle: { ...T.bodyB, color: V4.ink2 },
    emptySub: { ...T.small, color: V4.ink3 },
});
