import React from 'react';
import { Modal, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import Button from '@components/v4/Button';
import IconButton from '@components/v4/IconButton';
import Kart from '@components/race/Kart';
import { useSupervisor } from '@/context/SupervisorContext';
import { useVehicleLevel } from '@hooks/goal/useVehicleLevel';
import Sky from './Sky';
import { CoachLine, StatTiles } from './parts';
import { L4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(80 + i * 80).springify().damping(18);

/**
 * 목표 완주. 노을 하늘 아래 차가 결승선에 서 있고, 숫자 세 칸이 그 위로 겹쳐 올라온다.
 * 숫자는 목표 피드에서 받은 값 그대로 — 달린 날은 잔디에서 한 칸이라도 채운 날 수다.
 */
export default function GoalFinishModal({ visible, goalTitle, rate, runDays, onClose, onOpenReport, openingReport }: {
    visible: boolean;
    goalTitle?: string;
    rate: number;
    runDays: number;
    onClose: () => void;
    onOpenReport?: () => void;
    openingReport?: boolean;
}) {
    const insets = useSafeAreaInsets();
    const { height: SH } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const level = useVehicleLevel(visible);
    const heroH = Math.round(SH * 0.6);

    return (
        <Modal visible={visible} animationType="fade" onRequestClose={onClose} presentationStyle="fullScreen">
            <View style={styles.root}>
                <StatusBar barStyle="light-content" animated />
                <Sky height={heroH} rounded={40} />

                <View style={[styles.hero, { height: heroH, paddingTop: insets.top + 60 }]}>
                    <Animated.Text entering={rise(0)} style={styles.eyebrow}>Finish line</Animated.Text>
                    <Animated.Text entering={rise(1)} style={styles.title}>{'결승선을\n통과했어요'}</Animated.Text>
                    {!!goalTitle && <Animated.Text entering={rise(2)} style={styles.goal} numberOfLines={2}>{goalTitle}</Animated.Text>}
                    <Animated.View entering={ZoomIn.delay(260).springify().damping(13)} style={styles.car}>
                        <View style={styles.glow} />
                        <Kart driver={supervisor} level={level} width={210} />
                    </Animated.View>
                </View>

                <View style={[styles.body, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
                    <Animated.View entering={rise(3)}>
                        <StatTiles
                            items={[
                                { value: `${Math.round(rate)}%`, label: '달성률' },
                                { value: `${runDays}일`, label: '달린 날' },
                                { value: level != null ? `LV ${level}` : '-', label: '레벨' },
                            ]}
                        />
                    </Animated.View>
                    <Animated.View entering={rise(4)}>
                        <CoachLine
                            mood="happy"
                            text={onOpenReport ? '끝까지 왔어요. 이 코스를 리포트로 정리해 드릴게요.' : '끝까지 왔어요. 달려 온 기록이 그대로 남아요.'}
                        />
                    </Animated.View>
                    <Animated.View entering={rise(5)} style={styles.actions}>
                        {onOpenReport ? (
                            <Button label={openingReport ? '리포트를 쓰는 중...' : '완주 리포트 보기'} loading={openingReport} onPress={onOpenReport} />
                        ) : (
                            <Button label="확인" onPress={onClose} />
                        )}
                    </Animated.View>
                </View>

                <View style={[styles.close, { top: insets.top + 6 }]}>
                    <IconButton icon="close" color={V4.onRed} onPress={onClose} />
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    close: { position: 'absolute', left: 12 },
    hero: { alignItems: 'center' },
    eyebrow: { ...T.caption, fontSize: 12, color: '#FFFFFFE0' },
    title: { ...T.hero, fontSize: 32, lineHeight: 42, color: V4.onRed, textAlign: 'center', marginTop: 8 },
    goal: { ...T.small, color: '#FFFFFFDB', marginTop: 6, paddingHorizontal: 40, textAlign: 'center' },
    car: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    glow: {
        position: 'absolute', width: 260, height: 260, borderRadius: 130,
        backgroundColor: 'rgba(196,140,255,0.35)',
    },
    body: { flex: 1, paddingHorizontal: L4.pad, gap: 18, marginTop: -40 },
    actions: { marginTop: 'auto' },
});
