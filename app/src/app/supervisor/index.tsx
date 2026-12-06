import React, { useEffect, useMemo, useState } from 'react';
import {
    Dimensions,
    KeyboardAvoidingView,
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
    withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import Supervisor from '@components/supervisor/Supervisor';
import {
    BODY_COLORS,
    BOWTIE_UNLOCK,
    GLASSES_UNLOCK,
    Glasses,
    Hat,
    HAT_UNLOCK,
    isUnlocked,
    Mood,
    SupervisorConfig,
    Texture,
    unlockLabel,
} from '@components/supervisor/config';
import { SHAPE_KEYS, SHAPES } from '@components/supervisor/shapes';
import { useSupervisor } from '@/context/SupervisorContext';
import homeService from '@services/HomeService';
import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Press, { haptic } from '@components/v4/Press';
import Segment from '@components/v4/Segment';
import { L4, R4, S4, T, V4 } from '@/constants/v4';
import IconButton from '@components/v4/IconButton';

const TABS = ['모양', '색', '질감', '꾸미기'];
const MINI = 40;
/** 한 줄 여섯 칸 */
const GAP = 6;
const TILE = Math.floor((Dimensions.get('window').width - L4.pad * 2 - GAP * 5) / 6);

const TEXTURES: { key: Texture; label: string; desc: string }[] = [
    { key: 'clay', label: '말랑 입체', desc: '손으로 빚은 매트한 토이' },
    { key: 'jelly', label: '젤리', desc: '반짝이는 말랑 젤리' },
    { key: 'fur', label: '보송 털', desc: '안고 싶은 봉제인형' },
];

const HATS: { key: Hat; label: string }[] = [
    { key: 'none', label: '없음' },
    { key: 'beanie', label: '비니' },
    { key: 'party', label: '고깔' },
    { key: 'crown', label: '왕관' },
];

const GLASSES: { key: Glasses; label: string }[] = [
    { key: 'none', label: '없음' },
    { key: 'round', label: '동글 안경' },
    { key: 'shades', label: '선글라스' },
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

/** 몸 색 견본 — 실제 감독관처럼 위는 몸 색, 아래로 그늘색이 번진다 */
function Swatch({ color, shade }: { color: string; shade: string }) {
    const id = `sw${color.slice(1)}`;
    return (
        <Svg width={34} height={34}>
            <Defs>
                <LinearGradient id={id} x1="0.2" y1="0" x2="0.8" y2="1">
                    <Stop offset="0" stopColor={color} />
                    <Stop offset="0.55" stopColor={color} />
                    <Stop offset="1" stopColor={shade} />
                </LinearGradient>
            </Defs>
            <Circle cx={17} cy={17} r={17} fill={`url(#${id})`} />
        </Svg>
    );
}

/** 잠긴 걸 누르면 고개를 젓듯 좌우로 흔든다 */
function useShake() {
    const x = useSharedValue(0);
    const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
    const shake = () => {
        haptic('medium');
        x.value = withSequence(
            withTiming(-6, { duration: 50 }),
            withTiming(6, { duration: 50 }),
            withTiming(-4, { duration: 50 }),
            withTiming(0, { duration: 50 }),
        );
    };
    return { style, shake };
}

/** 고르는 칸 — 흰 타일, 고르면 빨간 테두리. 잠겨 있으면 흐려지고 자물쇠가 붙는다 */
function Tile({
    on,
    locked,
    label,
    onPress,
    children,
}: {
    on: boolean;
    locked?: boolean;
    label: string;
    onPress: () => void;
    children: React.ReactNode;
}) {
    const { style, shake } = useShake();
    return (
        <Animated.View style={[styles.tileCell, style]}>
            <Press
                scale={0.92}
                haptic={locked ? 'none' : 'select'}
                onPress={locked ? shake : onPress}
                accessibilityLabel={locked ? `${label}, 잠김` : label}
                accessibilityState={{ selected: on }}
                style={[styles.tile, on && styles.tileOn]}
            >
                <View style={locked && styles.dim}>{children}</View>
                {locked && (
                    <View style={styles.tileLock}>
                        <Ionicons name="lock-closed" size={9} color={V4.bg} />
                    </View>
                )}
            </Press>
        </Animated.View>
    );
}

/** 글자 칩 — 고른 건 먹색 알약 */
function OptionChip({ label, on, locked, onPress }: { label: string; on: boolean; locked?: boolean; onPress: () => void }) {
    const { style, shake } = useShake();
    return (
        <Animated.View style={style}>
            <Press
                scale={0.94}
                haptic={locked ? 'none' : 'select'}
                onPress={locked ? shake : onPress}
                accessibilityLabel={locked ? `${label}, 잠김` : label}
                accessibilityState={{ selected: on }}
                style={[styles.chip, on && styles.chipOn, locked && styles.chipLocked]}
            >
                {locked && <Ionicons name="lock-closed" size={11} color={V4.ink3} />}
                <Text style={[styles.chipText, on && styles.chipTextOn, locked && styles.chipTextLocked]}>{label}</Text>
            </Press>
        </Animated.View>
    );
}

function ChipGroup({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <View style={styles.group}>
            <Text style={styles.section}>{title}</Text>
            <View style={styles.chips}>{children}</View>
        </View>
    );
}

export default function SupervisorEditScreen() {
    const insets = useSafeAreaInsets();
    const { supervisor, save } = useSupervisor();
    const [draft, setDraft] = useState<SupervisorConfig>(supervisor);
    const [tab, setTab] = useState(0);
    const [mood, setMood] = useState<Mood>('idle');
    const [focus, setFocus] = useState(false);
    const [saving, setSaving] = useState(false);
    const [record, setRecord] = useState({ level: 1, streak: 0 });

    useEffect(() => { setDraft(supervisor); }, [supervisor]);

    // 해금 기준은 줄지 않는 기록 — 차량 레벨과 최장 연속.
    // 현재 연속으로 판단하면 하루 놓치는 순간 쓰고 있던 모자가 잠겨 버린다
    useEffect(() => {
        homeService.getDashboard()
            .then((d) => setRecord({
                level: d?.vehicleLevel ?? 1,
                streak: Math.max(d?.longestStreak ?? 0, d?.currentStreak ?? 0),
            }))
            .catch(() => {});
    }, []);

    // 뭔가 바꿀 때마다 한 번 신나서 뛴다 — 고른 게 마음에 든다는 반응
    const cheer = () => {
        setMood('cheer');
        setTimeout(() => setMood('idle'), 650);
    };

    const update = (patch: Partial<SupervisorConfig>) => {
        setDraft((d) => ({ ...d, ...patch }));
        cheer();
    };

    const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(supervisor), [draft, supervisor]);
    const { level, streak } = record;
    const hatLocked = (h: Hat) => !isUnlocked(HAT_UNLOCK[h], level, streak);
    const glassesLocked = (g: Glasses) => !isUnlocked(GLASSES_UNLOCK[g], level, streak);
    const bowLocked = !isUnlocked(BOWTIE_UNLOCK, level, streak);

    // 아직 잠긴 것만 조건을 알려 준다
    const lockedNotes = [
        ...HATS.filter((h) => hatLocked(h.key)).map((h) => `${h.label} ${unlockLabel(HAT_UNLOCK[h.key])}`),
        ...GLASSES.filter((g) => glassesLocked(g.key)).map((g) => `${g.label} ${unlockLabel(GLASSES_UNLOCK[g.key])}`),
        ...(bowLocked ? [`나비넥타이 ${unlockLabel(BOWTIE_UNLOCK)}`] : []),
    ];

    const randomize = () => {
        haptic('medium');
        const hats = HATS.filter((h) => !hatLocked(h.key));
        const glasses = GLASSES.filter((g) => !glassesLocked(g.key));
        update({
            shape: pick(SHAPE_KEYS),
            color: pick(BODY_COLORS).key,
            texture: pick(TEXTURES).key,
            hat: Math.random() < 0.4 ? pick(hats).key : 'none',
            glasses: Math.random() < 0.3 ? pick(glasses).key : 'none',
        });
    };

    const onSave = async () => {
        setSaving(true);
        await save(draft);
        haptic('success');
        cheer();
        setSaving(false);
        setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/main/MainScreen' as any)), 500);
    };

    const bare = { ...draft, hat: 'none' as Hat, glasses: 'none' as Glasses, bowTie: false };
    const rise = (i: number) => FadeInDown.delay(Math.min(i, 12) * 25).springify().damping(18);

    return (
        <View style={styles.root}>
            <Aura height={insets.top + 400} glow={mood === 'cheer'} />

            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                    <IconButton icon="chevron-back" onPress={() => router.back()} />
                    <View style={styles.flex} />
                    <IconButton icon="dice-outline" onPress={randomize} haptic="none" />
                </View>

                {/* 미리보기 — 끌면 고개를 돌리고, 톡 치면 깡충 */}
                <View style={styles.stage}>
                    <Supervisor config={draft} size={196} mood={mood} fluff={0.6} glow={0.6} />
                    <View style={[styles.nameRow, focus && styles.nameRowFocus]}>
                        <TextInput
                            value={draft.name}
                            onChangeText={(t) => setDraft((d) => ({ ...d, name: t.slice(0, 8) }))}
                            placeholder="이름 짓기"
                            placeholderTextColor={V4.ink4}
                            style={styles.name}
                            maxLength={8}
                            onFocus={() => setFocus(true)}
                            onBlur={() => setFocus(false)}
                            returnKeyType="done"
                            accessibilityLabel="감독관 이름"
                        />
                        <Ionicons name="pencil" size={14} color={focus ? V4.red : V4.ink3} />
                    </View>
                </View>

                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.panel}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <Segment tabs={TABS} active={tab} onChange={setTab} />

                    <Animated.View key={tab} entering={FadeIn.duration(200)} style={styles.grid}>
                        {/* 모양 */}
                        {tab === 0 && SHAPE_KEYS.map((k, i) => (
                            <Animated.View key={k} entering={rise(i)}>
                                <Tile on={draft.shape === k} label={SHAPES[k].label} onPress={() => update({ shape: k })}>
                                    <Supervisor still interactive={false} size={MINI} config={{ ...bare, shape: k }} />
                                </Tile>
                            </Animated.View>
                        ))}

                        {/* 색 */}
                        {tab === 1 && BODY_COLORS.map((c, i) => (
                            <Animated.View key={c.key} entering={rise(i)}>
                                <Tile on={draft.color === c.key} label={c.label} onPress={() => update({ color: c.key })}>
                                    <Swatch color={c.key} shade={c.shade} />
                                </Tile>
                            </Animated.View>
                        ))}

                        {/* 질감 */}
                        {tab === 2 && TEXTURES.map((t, i) => (
                            <Animated.View key={t.key} entering={rise(i)}>
                                <Tile on={draft.texture === t.key} label={t.label} onPress={() => update({ texture: t.key })}>
                                    <Supervisor still interactive={false} size={MINI} config={{ ...bare, texture: t.key }} />
                                </Tile>
                            </Animated.View>
                        ))}

                        {/* 꾸미기 — 모자 · 안경 · 나비넥타이를 한 줄로 */}
                        {tab === 3 && [
                            ...HATS.filter((h) => h.key !== 'none').map((h) => (
                                <Tile key={`h${h.key}`} on={draft.hat === h.key} locked={hatLocked(h.key)} label={h.label} onPress={() => update({ hat: h.key })}>
                                    <Supervisor still interactive={false} size={MINI} config={{ ...draft, hat: h.key }} />
                                </Tile>
                            )),
                            ...GLASSES.filter((g) => g.key !== 'none').map((g) => (
                                <Tile key={`g${g.key}`} on={draft.glasses === g.key} locked={glassesLocked(g.key)} label={g.label} onPress={() => update({ glasses: g.key })}>
                                    <Supervisor still interactive={false} size={MINI} config={{ ...draft, glasses: g.key }} />
                                </Tile>
                            )),
                            <Tile key="bow" on={draft.bowTie} locked={bowLocked} label="나비넥타이" onPress={() => update({ bowTie: !draft.bowTie })}>
                                <Supervisor still interactive={false} size={MINI} config={{ ...draft, bowTie: true }} />
                            </Tile>,
                        ].map((el, i) => <Animated.View key={i} entering={rise(i)}>{el}</Animated.View>)}
                    </Animated.View>

                    <Text style={styles.hint}>
                        {tab === 2
                            ? TEXTURES.find((t) => t.key === draft.texture)?.desc
                            : '끌어서 고개를 돌려 보세요'}
                    </Text>

                    <Animated.View entering={FadeInDown.delay(120).springify().damping(18)} style={[styles.card, S4.card]}>
                        <ChipGroup title="질감">
                            {TEXTURES.map((t) => (
                                <OptionChip key={t.key} label={t.label} on={draft.texture === t.key} onPress={() => update({ texture: t.key })} />
                            ))}
                        </ChipGroup>
                        <ChipGroup title="표정">
                            <OptionChip label="눈만" on={draft.face === 'eyes'} onPress={() => update({ face: 'eyes' })} />
                            <OptionChip label="눈 + 입" on={draft.face === 'mouth'} onPress={() => update({ face: 'mouth' })} />
                        </ChipGroup>
                        <ChipGroup title="모자">
                            {HATS.map((h) => (
                                <OptionChip key={h.key} label={h.label} on={draft.hat === h.key} locked={hatLocked(h.key)} onPress={() => update({ hat: h.key })} />
                            ))}
                        </ChipGroup>
                        <ChipGroup title="안경">
                            {GLASSES.map((g) => (
                                <OptionChip key={g.key} label={g.label} on={draft.glasses === g.key} locked={glassesLocked(g.key)} onPress={() => update({ glasses: g.key })} />
                            ))}
                        </ChipGroup>
                        <ChipGroup title="나비넥타이">
                            <OptionChip label="없음" on={!draft.bowTie} onPress={() => update({ bowTie: false })} />
                            <OptionChip label="매기" on={draft.bowTie} locked={bowLocked} onPress={() => update({ bowTie: true })} />
                        </ChipGroup>

                        {lockedNotes.length > 0 && (
                            <View style={styles.note}>
                                <Ionicons name="lock-open-outline" size={14} color={V4.ink3} />
                                <Text style={styles.noteText}>
                                    차량 레벨이나 최장 연속 기록이 쌓이면 열려요. 한 번 열린 건 다시 잠기지 않아요.
                                    {'\n'}지금 LV {level} · 최장 {streak}일 — {lockedNotes.join(', ')}
                                </Text>
                            </View>
                        )}
                    </Animated.View>
                </ScrollView>

                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    <Button
                        label={dirty ? '저장하기' : '저장됨'}
                        icon={dirty ? 'checkmark' : undefined}
                        variant={dirty ? 'primary' : 'secondary'}
                        disabled={!dirty || !draft.name.trim()}
                        loading={saving}
                        onPress={onSave}
                    />
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 0 },

    stage: { alignItems: 'center', marginTop: -16 },
    nameRow: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        borderBottomWidth: 1.5, borderBottomColor: 'transparent', paddingHorizontal: 6, marginTop: -4,
    },
    nameRowFocus: { borderBottomColor: V4.red },
    name: { ...T.title, fontSize: 22, color: V4.ink, textAlign: 'center', minWidth: 60, padding: 0 },

    panel: { paddingHorizontal: L4.pad, paddingTop: 14, paddingBottom: 24 },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: 12 },
    tileCell: { width: TILE },
    tile: {
        width: TILE, height: TILE - 2, alignItems: 'center', justifyContent: 'center',
        borderRadius: 16, borderCurve: 'continuous', backgroundColor: V4.bg,
        borderWidth: 1.5, borderColor: 'transparent',
    },
    tileOn: { borderColor: V4.red },
    tileLock: {
        position: 'absolute', top: 5, right: 5, width: 16, height: 16, borderRadius: 8,
        backgroundColor: V4.ink, alignItems: 'center', justifyContent: 'center',
    },
    dim: { opacity: 0.35 },
    hint: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 10 },

    card: {
        marginTop: 16, backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        padding: 18, gap: 14,
    },
    group: { gap: 8 },
    section: { ...T.h, color: V4.ink },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 14, paddingVertical: 9, borderRadius: R4.full, backgroundColor: V4.surface,
    },
    chipOn: { backgroundColor: V4.ink },
    chipLocked: { opacity: 0.6 },
    chipText: { ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.ink2 },
    chipTextOn: { color: V4.bg },
    chipTextLocked: { color: V4.ink3 },

    note: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 8,
        backgroundColor: V4.surface, borderRadius: R4.md, padding: 12,
    },
    noteText: { flex: 1, ...T.small, color: V4.ink3 },

    footer: { paddingHorizontal: L4.pad, paddingTop: 10, backgroundColor: V4.page },
});
