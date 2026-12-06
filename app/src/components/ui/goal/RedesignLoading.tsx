import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Supervisor from '@components/supervisor/Supervisor';
import Sky from './Sky';
import { useSupervisor } from '@/context/SupervisorContext';
import { T, V4 } from '@/constants/v4';

const LINES = ['지난 기록을 돌아보는 중', '무리했던 지점을 찾는 중', '지금 페이스에 맞추는 중', '새 코스를 그리는 중'];

/**
 * 코스 재설계 중. 감독관이 가운데 서 있고, 아래 체크리스트가 하나씩 끝나며 체크가 붙는다.
 * 마지막 줄에서 멈춰 기다린다 — 다 끝난 척하지 않는다.
 */
export default function RedesignLoading({ title = 'AI 코스 재설계', lines = LINES, absolute = true }: {
    title?: string;
    lines?: string[];
    /** 화면 전체를 덮는다. false 면 부모 크기에 맞춘다 */
    absolute?: boolean;
}) {
    const { supervisor } = useSupervisor();
    const reduced = useReducedMotion();
    const [done, setDone] = useState(0);

    useEffect(() => {
        const t = setInterval(() => setDone((n) => Math.min(n + 1, lines.length - 1)), 1900);
        return () => clearInterval(t);
    }, [lines.length]);

    return (
        <Animated.View entering={FadeIn.duration(260)} style={absolute ? styles.abs : styles.fill} accessibilityLiveRegion="polite">
            <StatusBar barStyle="light-content" animated />
            <Sky />
            <View style={styles.center}>
                <Supervisor config={supervisor} size={96} mood="idle" glow={0.7} still={reduced} />
                <Text style={styles.title}>{title}</Text>
                <View style={styles.list}>
                    {lines.map((l, i) => {
                        const finished = i < done;
                        const visible = i <= done;
                        return (
                            <Animated.View
                                key={l}
                                entering={FadeInDown.delay(i * 120).springify().damping(18)}
                                style={[styles.row, !visible && styles.rowLater]}
                            >
                                <View style={styles.check}>
                                    {finished && (
                                        <Animated.View entering={ZoomIn.springify().damping(12)}>
                                            <Ionicons name="checkmark" size={15} color={V4.onRed} />
                                        </Animated.View>
                                    )}
                                </View>
                                <Text style={[styles.line, finished && styles.lineDone]}>{l}</Text>
                            </Animated.View>
                        );
                    })}
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    abs: { ...StyleSheet.absoluteFill, zIndex: 20, backgroundColor: V4.red },
    fill: { flex: 1, backgroundColor: V4.red, overflow: 'hidden' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80, paddingHorizontal: 32 },
    title: { ...T.title, fontSize: 26, lineHeight: 34, color: V4.onRed, marginTop: 14 },
    list: { marginTop: 18, gap: 10, alignSelf: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rowLater: { opacity: 0.55 },
    check: { width: 18, alignItems: 'center' },
    line: { ...T.body, color: '#FFFFFFCC' },
    lineDone: { fontFamily: 'WantedSans-SemiBold', color: V4.onRed },
});
