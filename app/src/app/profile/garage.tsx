import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import dashboardService from '@services/dashboardService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Progress from '@components/v4/Progress';
import Kart from '@components/race/Kart';
import { CAR_SPECS, clampLevel } from '@components/race/carShapes';
import { VEHICLE_LEVELS } from '@/constants/vehicle';
import vehicleService, { VEHICLE_COLORS, VehicleColorKey, VehicleStyle } from '@services/vehicleService';
import { errorMessage } from '@services/coachService';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

const num = (n: number) => n.toLocaleString('ko-KR');
// 마지막 글자에 받침이 있으면 '은'
const eun = (word: string) => {
    const c = word.charCodeAt(word.length - 1);
    return word + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '은' : '는');
};

export default function GarageScreen() {
    const { supervisor } = useSupervisor();
    const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
    const [level, setLevel] = useState(1);
    const [exp, setExp] = useState(0);
    const [picked, setPicked] = useState(1);
    const [style, setStyle] = useState<VehicleStyle | null>(null);
    // 고르는 중인 색. undefined 는 아직 안 건드림, null 은 기본 색
    const [draft, setDraft] = useState<VehicleColorKey | null | undefined>(undefined);
    const [saving, setSaving] = useState(false);
    const [colorError, setColorError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setState('loading');
        try {
            const d = await dashboardService.getDashboard();
            const lv = clampLevel(d.vehicleLevel);
            setLevel(lv);
            setPicked(lv);
            setExp(d.exp ?? 0);
            vehicleService.getStyle().then(setStyle).catch(() => setStyle(null));
            setState('ready');
        } catch {
            setState('error');
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    if (state !== 'ready') {
        return (
            <Screen showBack title="내 차고">
                {state === 'loading' ? (
                    <ActivityIndicator color={V4.red} style={styles.spinner} />
                ) : (
                    <Card padding={20} style={styles.failed}>
                        <Text style={styles.failedText}>차고를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                        <Button label="다시 시도" onPress={load} />
                    </Card>
                )}
            </Screen>
        );
    }

    const car = VEHICLE_LEVELS[picked - 1];
    const owned = picked <= level;
    const current = VEHICLE_LEVELS[level - 1];
    const next = VEHICLE_LEVELS[level];
    const percent = next ? ((exp - current.requiredExp) / (next.requiredExp - current.requiredExp)) * 100 : 100;
    const left = next ? Math.max(0, next.requiredExp - exp) : 0;
    const chosen = draft === undefined ? style?.color ?? null : draft;
    const preview = chosen ? VEHICLE_COLORS[chosen] : CAR_SPECS[clampLevel(picked)].color;
    const dirty = draft !== undefined && draft !== (style?.color ?? null);
    const lockedOptions = style?.options.filter((o) => !o.unlocked) ?? [];

    const saveColor = async () => {
        setSaving(true);
        setColorError(null);
        try {
            setStyle(await vehicleService.setColor(chosen));
            setDraft(undefined);
        } catch (e) {
            setColorError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    const status = picked === level ? '지금 타는 차' : owned ? '지나온 차' : `${num(car.requiredExp)} EXP에 열려요`;

    return (
        <Screen showBack title="내 차고">
            <Animated.View entering={FadeInDown.springify().damping(18)}>
                <Card padding={20} style={styles.hero}>
                    <Animated.View key={picked} entering={FadeIn.duration(180)}>
                        <Kart driver={supervisor} level={picked} width={240} locked={!owned} body={preview} />
                    </Animated.View>
                    <View style={[styles.lv, !owned && styles.lvLocked]}>
                        {!owned && <Ionicons name="lock-closed" size={11} color={V4.ink2} />}
                        <Text style={[styles.lvText, !owned && styles.lvTextLocked]}>LV {picked}</Text>
                    </View>
                    <Text style={styles.name}>{car.name}</Text>
                    <Text style={styles.status}>{status}</Text>
                </Card>
            </Animated.View>

            {!!style && (
                <Animated.View entering={FadeInDown.delay(40).springify().damping(18)}>
                    <Card padding={18} style={styles.colorCard}>
                        <Text style={styles.rowTitle}>차체 색</Text>
                        <View style={styles.swatches}>
                            <Press scale={0.9} onPress={() => setDraft(null)} style={styles.swatchCell}
                                   accessibilityLabel="기본 색" accessibilityState={{ selected: chosen == null }}>
                                <View style={[styles.swatch, styles.swatchDefault, { backgroundColor: CAR_SPECS[clampLevel(picked)].color }, chosen == null && styles.swatchOn]} />
                                <Text style={styles.swatchLabel}>기본</Text>
                            </Press>
                            {style.options.map((o) => (
                                <Press key={o.key} scale={0.9} disabled={!o.unlocked} onPress={() => setDraft(o.key)} style={styles.swatchCell}
                                       accessibilityLabel={`${o.label}${o.unlocked ? '' : `, 연속 ${o.requiredStreak}일에 열려요`}`}
                                       accessibilityState={{ selected: chosen === o.key, disabled: !o.unlocked }}>
                                    <View style={[styles.swatch, { backgroundColor: VEHICLE_COLORS[o.key] }, !o.unlocked && styles.swatchLocked, chosen === o.key && styles.swatchOn]}>
                                        {!o.unlocked && <Ionicons name="lock-closed" size={13} color="#fff" />}
                                    </View>
                                    <Text style={styles.swatchLabel}>{o.label}</Text>
                                </Press>
                            ))}
                        </View>
                        {lockedOptions.length > 0 && (
                            <Text style={styles.small}>
                                {eun(lockedOptions.map((o) => o.label).join('와 '))} 연속 {lockedOptions[0].requiredStreak}일에 열려요 · 지금 최장 {style.longestStreak}일
                            </Text>
                        )}
                        {!!colorError && <Text style={styles.colorError}>{colorError}</Text>}
                        {dirty && <Button label="이 색으로 저장" icon="checkmark" onPress={saveColor} loading={saving} />}
                    </Card>
                </Animated.View>
            )}

            <Animated.View entering={FadeInDown.delay(70).springify().damping(18)}>
                <Card padding={18}>
                    <View style={styles.row}>
                        <Text style={styles.rowTitle}>{next ? '다음 진화까지' : '가장 높은 단계예요'}</Text>
                        {!!next && <Text style={styles.rowValue}>{num(left)} EXP</Text>}
                    </View>
                    <Progress percent={percent} height={8} delay={200} style={styles.bar} />
                    <View style={styles.row}>
                        <Text style={styles.small}>{current.name}</Text>
                        <Text style={styles.small}>{next ? next.name : `누적 ${num(exp)} EXP`}</Text>
                    </View>
                </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(140).springify().damping(18)}>
                <Card padding={12} style={styles.grid}>
                    {VEHICLE_LEVELS.map((v) => {
                        const on = v.level === picked;
                        return (
                            <Press
                                key={v.level}
                                scale={0.92}
                                onPress={() => setPicked(v.level)}
                                style={styles.cell}
                                accessibilityLabel={`LV ${v.level} ${v.name}${v.level > level ? ', 잠김' : ''}`}
                            >
                                <View style={[styles.tile, on && styles.tileOn]}>
                                    <Kart level={v.level} width={50} still locked={v.level > level} />
                                </View>
                                <Text style={[styles.cellLabel, on && styles.cellLabelOn]}>LV {v.level}</Text>
                            </Press>
                        );
                    })}
                </Card>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    colorCard: { gap: 12 },
    swatches: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
    swatchCell: { width: '25%', alignItems: 'center', gap: 4, minHeight: 44 },
    swatch: {
        width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
        borderWidth: StyleSheet.hairlineWidth, borderColor: V4.line,
    },
    swatchDefault: { borderWidth: 2, borderColor: '#FFFFFF' },
    swatchLocked: { opacity: 0.35 },
    swatchOn: { borderWidth: 3, borderColor: V4.ink },
    swatchLabel: { ...T.caption, color: V4.ink2 },
    colorError: { ...T.small, color: V4.red },
    spinner: { marginTop: 80 },
    failed: { gap: 14 },
    failedText: { ...T.body, color: V4.ink2 },
    hero: { alignItems: 'center' },
    lv: {
        flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12,
        backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 11, paddingVertical: 4,
    },
    lvLocked: { backgroundColor: V4.surface2 },
    lvText: { ...T.caption, color: V4.onRed },
    lvTextLocked: { color: V4.ink2 },
    name: { ...T.title, color: V4.ink, marginTop: 8 },
    status: { ...T.small, color: V4.ink3, marginTop: 2 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowValue: { ...T.bodyB, color: V4.red, fontVariant: ['tabular-nums'] },
    bar: { marginVertical: 10 },
    small: { ...T.small, color: V4.ink3 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
    cell: { width: '20%', alignItems: 'center', gap: 4 },
    tile: {
        width: 58, height: 46, borderRadius: 14, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center', backgroundColor: V4.surface2,
    },
    tileOn: { backgroundColor: V4.redSoft },
    cellLabel: { ...T.caption, fontSize: 10.5, color: V4.ink3 },
    cellLabelOn: { color: V4.red },
});
