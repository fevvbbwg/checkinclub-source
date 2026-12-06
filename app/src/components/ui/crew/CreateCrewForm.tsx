import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import crewService, { TrackThemeOption } from '@/services/CrewService';
import goalService from '@services/goalService';
import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import MorphText from '@components/v4/MorphText';
import { PickChip, StepBar } from './CrewKit';
import { L4, R4, T, V4 } from '@/constants/v4';
import IconButton from '@components/v4/IconButton';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18).stiffness(170);

function formatDisplayDate(date: Date | null) {
    if (!date) return '날짜를 선택하세요';
    return date.toLocaleDateString('ko-KR');
}

/** 칸 이름. 꼭 채우지 않아도 되는 칸만 '선택'을 작게 붙인다 */
function Label({ text, required }: { text: string; required: boolean }) {
    return (
        <View style={styles.labelRow}>
            <Text style={styles.label}>{text}</Text>
            {!required && <Text style={styles.optional}>선택</Text>}
        </View>
    );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    return <PickChip label={label} active={active} onPress={onPress} onCard={false} />;
}

function DateRow({
    label,
    value,
    onPress,
    icon,
}: {
    label: string;
    value: Date | null;
    onPress: () => void;
    icon: IconName;
}) {
    return (
        <Press scale={0.98} onPress={onPress} style={styles.dateRow} accessibilityLabel={label}>
            <Ionicons name={icon} size={20} color={value ? V4.ink : V4.ink3} />
            <Text style={[styles.dateValue, !value && styles.dateEmpty]}>{formatDisplayDate(value)}</Text>
        </Press>
    );
}

export default function CreateCrewForm(props: any) {
    const insets = useSafeAreaInsets();

    const [trackThemes, setTrackThemes] = useState<TrackThemeOption[]>([]);
    const [loadingThemes, setLoadingThemes] = useState(true);
    const [focus, setFocus] = useState<string | null>(null);

    useEffect(() => {
        crewService.getTrackThemes()
            .then(setTrackThemes)
            .catch(() => {})
            .finally(() => setLoadingThemes(false));
    }, []);

    const [customCategory, setCustomCategory] = useState('');

    const [validatingGoal, setValidatingGoal] = useState(false);
    const [smart, setSmart] = useState<any>(null);

    const checkCrewGoal = async () => {
        const t = (props.crewGoal ?? '').trim();
        if (!t) return;
        setValidatingGoal(true);
        try {
            setSmart(await goalService.validateGoal({ title: t }));
        } catch {
            setSmart(null);
        } finally {
            setValidatingGoal(false);
        }
    };

    const [showRecruitStart, setShowRecruitStart] = useState(false);
    const [showRecruitEnd, setShowRecruitEnd] = useState(false);
    const [showStart, setShowStart] = useState(false);
    const [showEnd, setShowEnd] = useState(false);

    const smartOk = smart ? (smart.valid ?? smart.isValid) : false;

    const field = (key: string, extra?: object) => [styles.field, extra, focus === key && styles.fieldFocus];
    const focusProps = (key: string) => ({ onFocus: () => setFocus(key), onBlur: () => setFocus(null) });

    return (
        <View style={styles.root}>
            <Aura height={insets.top + 300} />

            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                    <IconButton icon={props.currentStep > 1 ? 'chevron-back' : 'close'} onPress={props.handlePrevStep} />
                    <Text style={styles.barTitle}>크루 만들기</Text>
                    <View style={styles.iconSlot} />
                </View>

                {/* 세 단계 — 다음으로 넘어가면 칸이 스프링으로 차오른다 */}
                <View style={styles.stepBar}>
                    <StepBar total={3} at={props.currentStep} />
                </View>

                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.scroll}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {props.currentStep === 1 && (
                        <Animated.View key="s1" entering={FadeIn.duration(200)} style={styles.form}>
                            <Animated.View entering={rise(0)}>
                                <Text style={styles.title}>어떤 크루인가요?</Text>
                            </Animated.View>

                            <Animated.View entering={rise(1)} style={styles.block}>
                                <Label text="크루 이름" required />
                                <View style={field('goal')}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="이름을 정해 주세요"
                                        placeholderTextColor={V4.ink3}
                                        value={props.crewGoal}
                                        onChangeText={props.setCrewGoal}
                                        {...focusProps('goal')}
                                    />
                                </View>

                                <Text style={styles.hint}>이름이 곧 크루 목표가 돼요. 예: 매일 아침 30분 걷기</Text>

                                <Press
                                    scale={0.96}
                                    onPress={checkCrewGoal}
                                    disabled={validatingGoal || !props.crewGoal?.trim()}
                                    style={[styles.smartBtn, (!props.crewGoal?.trim()) && styles.off]}
                                >
                                    {validatingGoal ? (
                                        <ActivityIndicator color={V4.red} />
                                    ) : (
                                        <>
                                            <Ionicons name="sparkles" size={14} color={V4.red} />
                                            <Text style={styles.smartBtnText}>AI로 목표 점검 (정량화)</Text>
                                        </>
                                    )}
                                </Press>

                                {smart ? (
                                    <Animated.View entering={rise(0)} style={styles.smartPanel}>
                                        <View style={styles.smartScoreRow}>
                                            <Text style={styles.smartLabel}>SMART 점수</Text>
                                            <View style={styles.smartScoreWrap}>
                                                <MorphText
                                                    value={smart.score ?? 0}
                                                    style={[styles.smartScore, !smartOk && { color: V4.red }]}
                                                />
                                                <Text style={styles.smartUnit}>점</Text>
                                            </View>
                                        </View>
                                        {(smart.principleChecks ?? []).map((c: any) => (
                                            <View key={c.key} style={styles.smartCheckRow}>
                                                <Ionicons
                                                    name={c.passed ? 'checkmark-circle' : 'close-circle'}
                                                    size={16}
                                                    color={c.passed ? V4.ok : V4.red}
                                                />
                                                <Text style={styles.smartCheckText}>{c.label} · {c.reason}</Text>
                                            </View>
                                        ))}
                                        {smart.refinedGoal?.title ? (
                                            <View style={styles.smartSuggest}>
                                                <Text style={styles.smartSuggestLabel}>AI 정량 목표 제안</Text>
                                                <Text style={styles.smartSuggestText}>{smart.refinedGoal.title}</Text>
                                                <Press
                                                    scale={0.94}
                                                    haptic="medium"
                                                    style={styles.smartApply}
                                                    onPress={() => props.setCrewGoal(smart.refinedGoal.title)}
                                                >
                                                    <Text style={styles.smartApplyText}>이 목표로 적용</Text>
                                                </Press>
                                            </View>
                                        ) : null}
                                    </Animated.View>
                                ) : null}
                            </Animated.View>

                            <Animated.View entering={rise(2)} style={styles.block}>
                                <Label text="소개" required={false} />
                                <View style={field('desc')}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="함께할 목표를 한 줄로"
                                        placeholderTextColor={V4.ink3}
                                        value={props.description}
                                        onChangeText={props.setDescription}
                                        {...focusProps('desc')}
                                    />
                                </View>
                            </Animated.View>

                            <Animated.View entering={rise(3)} style={styles.block}>
                                <Label text="카테고리" required={false} />
                                {loadingThemes ? (
                                    <ActivityIndicator color={V4.red} style={styles.loader} />
                                ) : (
                                    <View style={styles.chipWrap}>
                                        {trackThemes.map((opt) => {
                                            const active = props.trackTheme === opt.key && !customCategory;
                                            return (
                                                <Chip
                                                    key={opt.key}
                                                    label={opt.label}
                                                    active={active}
                                                    onPress={() => {
                                                        setCustomCategory('');
                                                        props.setTrackTheme(active ? '' : opt.key);
                                                    }}
                                                />
                                            );
                                        })}
                                    </View>
                                )}
                                <View style={field('cat')}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="직접 입력 (예: 독서, 다이어트 ...)"
                                        placeholderTextColor={V4.ink3}
                                        value={customCategory}
                                        onChangeText={(text) => {
                                            setCustomCategory(text);
                                            props.setTrackTheme(text.trim());
                                        }}
                                        {...focusProps('cat')}
                                    />
                                </View>
                            </Animated.View>

                            <Animated.View entering={rise(4)} style={styles.block}>
                                <Label text="정원" required />
                                <View style={styles.chipWrap}>
                                    {[5, 10, 20, 30, 50].map((n) => (
                                        <Chip
                                            key={n}
                                            label={`${n}명`}
                                            active={props.maxMembers === n}
                                            onPress={() => props.setMaxMembers(n)}
                                        />
                                    ))}
                                </View>
                            </Animated.View>
                            <Animated.View entering={rise(5)} style={styles.block}>
                                <Label text="커버 사진" required={false} />
                                <Press scale={0.98} style={styles.photoBox} onPress={props.handleImagePick}>
                                    {props.coverImageUri ? (
                                        <Animated.View entering={FadeIn.duration(260)} style={StyleSheet.absoluteFill}>
                                            <Image source={{ uri: props.coverImageUri }} style={styles.photo} resizeMode="cover" />
                                            <View style={styles.photoChip}>
                                                <Ionicons name="camera-reverse-outline" size={14} color={V4.ink} />
                                                <Text style={styles.photoChipText}>변경</Text>
                                            </View>
                                        </Animated.View>
                                    ) : (
                                        <>
                                            <View style={styles.plus}>
                                                <Ionicons name="camera" size={22} color={V4.red} />
                                            </View>
                                            <Text style={styles.photoHint}>사진 추가</Text>
                                        </>
                                    )}
                                </Press>
                            </Animated.View>

                        </Animated.View>
                    )}

                    {props.currentStep === 2 && (
                        <Animated.View key="s2" entering={FadeIn.duration(200)} style={styles.form}>
                            <Animated.View entering={rise(0)}>
                                <Text style={styles.title}>언제까지 모을까요?</Text>
                                <Text style={styles.sub}>이 기간 동안 함께 달릴 멤버를 모아요.</Text>
                            </Animated.View>

                            <Animated.View entering={rise(1)} style={styles.block}>
                                <Label text="모집 시작일" required />
                                <DateRow
                                    label="모집 시작"
                                    value={props.recruitStartDate}
                                    onPress={() => setShowRecruitStart(true)}
                                    icon="calendar-outline"
                                />
                                {showRecruitStart && (
                                    <DateTimePicker
                                        value={props.recruitStartDate ?? new Date()}
                                        mode="date"
                                        minimumDate={new Date()}
                                        onChange={(_, date) => {
                                            setShowRecruitStart(false);
                                            if (date) props.setRecruitStartDate(date);
                                        }}
                                    />
                                )}
                            </Animated.View>

                            <Animated.View entering={rise(2)} style={styles.block}>
                                <Label text="모집 종료일" required />
                                <DateRow
                                    label="모집 마감"
                                    value={props.recruitEndDate}
                                    onPress={() => setShowRecruitEnd(true)}
                                    icon="calendar-outline"
                                />
                                {showRecruitEnd && (
                                    <DateTimePicker
                                        value={props.recruitEndDate ?? props.recruitStartDate ?? new Date()}
                                        mode="date"
                                        minimumDate={props.recruitStartDate ?? new Date()}
                                        onChange={(_, date) => {
                                            setShowRecruitEnd(false);
                                            if (date) props.setRecruitEndDate(date);
                                        }}
                                    />
                                )}
                            </Animated.View>

                            <Animated.View entering={rise(3)} style={styles.info}>
                                <Ionicons name="information-circle-outline" size={16} color={V4.ink3} />
                                <Text style={styles.infoText}>모집 기간이 끝나면 자동으로 크루가 시작돼요.</Text>
                            </Animated.View>
                        </Animated.View>
                    )}

                    {props.currentStep === 3 && (
                        <Animated.View key="s3" entering={FadeIn.duration(200)} style={styles.form}>
                            <Animated.View entering={rise(0)}>
                                <Text style={styles.title}>언제 달릴까요?</Text>
                                <Text style={styles.sub}>크루가 함께 달릴 레이스 기간이에요.</Text>
                            </Animated.View>

                            <Animated.View entering={rise(1)} style={styles.block}>
                                <Label text="시작일" required />
                                <DateRow
                                    label="크루 활동 시작"
                                    value={props.startDate}
                                    onPress={() => setShowStart(true)}
                                    icon="calendar-outline"
                                />
                                {showStart && (
                                    <DateTimePicker
                                        value={props.startDate ?? props.recruitEndDate ?? new Date()}
                                        mode="date"
                                        minimumDate={props.recruitEndDate ?? new Date()}
                                        onChange={(_, date) => {
                                            setShowStart(false);
                                            if (date) props.setStartDate(date);
                                        }}
                                    />
                                )}
                            </Animated.View>

                            <Animated.View entering={rise(2)} style={styles.block}>
                                <Label text="종료일" required />
                                <DateRow
                                    label="크루 활동 마감"
                                    value={props.endDate}
                                    onPress={() => setShowEnd(true)}
                                    icon="calendar-outline"
                                />
                                {showEnd && (
                                    <DateTimePicker
                                        value={props.endDate ?? props.startDate ?? new Date()}
                                        mode="date"
                                        minimumDate={props.startDate ?? new Date()}
                                        onChange={(_, date) => {
                                            setShowEnd(false);
                                            if (date) props.setEndDate(date);
                                        }}
                                    />
                                )}
                            </Animated.View>

                            {/* 마지막 확인 — 빛이 깔린 카드에 지금까지 고른 것을 모아 보여준다 */}
                            <Animated.View entering={rise(3)} style={styles.summary}>
                                <Aura height={180} strength={0.7} fade={null} />
                                <Text style={styles.summaryLabel}>크루 요약</Text>
                                <Text style={styles.summaryGoal}>{props.crewGoal}</Text>
                                {props.trackTheme ? (() => {
                                    const found = trackThemes.find((t) => t.key === props.trackTheme);
                                    const label = found ? found.label : props.trackTheme;
                                    return <Text style={styles.summaryMeta}>카테고리 · {label}</Text>;
                                })() : null}
                                {props.recruitEndDate && props.startDate && (
                                    <Text style={styles.summaryMeta}>
                                        모집 ~{formatDisplayDate(props.recruitEndDate)}  ·  활동 {formatDisplayDate(props.startDate)} ~
                                    </Text>
                                )}
                            </Animated.View>
                        </Animated.View>
                    )}
                </ScrollView>

                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    {props.currentStep < 3 ? (
                        <Button label="다음" onPress={props.handleNextStep} style={styles.footBtn} />
                    ) : (
                        <Button
                            label="크루 만들기"
                            style={styles.footBtn}
                            onPress={props.handleCreateCrew}
                            loading={props.isSubmitting}
                            disabled={props.isSubmitting}
                        />
                    )}
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
    iconSlot: { width: 40 },
    barTitle: { flex: 1, textAlign: 'center', ...T.h, fontSize: 17, color: V4.ink },

    stepBar: { marginTop: 10, paddingHorizontal: L4.pad },

    scroll: { paddingHorizontal: L4.pad, paddingTop: 22, paddingBottom: 24 },
    form: { gap: 20 },
    block: { gap: 10 },
    title: { ...T.title, fontSize: 26, lineHeight: 34, color: V4.ink },
    hint: { ...T.small, color: V4.ink3, marginTop: -2 },
    sub: { ...T.body, color: V4.ink3, marginTop: 6 },

    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { ...T.bodyB, fontFamily: 'WantedSans-Bold', color: V4.ink },
    optional: { ...T.caption, color: V4.ink3 },

    field: {
        borderRadius: 22, borderCurve: 'continuous', backgroundColor: V4.bg,
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 18, minHeight: 58, justifyContent: 'center', paddingVertical: 14,
    },
    // 입력 중인 칸만 테두리가 생긴다 — 회색 면에서 흰 면으로 떠오르듯
    fieldFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    input: { ...T.body, fontSize: 15, color: V4.ink, padding: 0 },
    memo: { minHeight: 110 },
    memoInput: { minHeight: 80, textAlignVertical: 'top' },

    photoBox: {
        height: 168, borderRadius: R4.card,
        backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center', gap: 10,
        overflow: 'hidden',
    },
    plus: {
        width: 52, height: 52, borderRadius: 26, backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center',
    },
    photo: { width: '100%', height: '100%' },
    photoChip: {
        position: 'absolute', right: 12, bottom: 12,
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: R4.full,
        backgroundColor: 'rgba(255,255,255,0.9)',
    },
    photoChipText: { ...T.caption, color: V4.ink },
    photoHint: { ...T.small, color: V4.ink2 },

    smartBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: V4.redSoft, borderRadius: R4.full, height: 44,
    },
    smartBtnText: { ...T.caption, color: V4.red },
    off: { opacity: 0.5 },
    smartPanel: { backgroundColor: V4.bg, borderRadius: R4.md, padding: 16, gap: 8 },
    smartScoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    smartLabel: { ...T.caption, color: V4.ink3 },
    smartScoreWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
    smartScore: { ...T.num, fontSize: 24, lineHeight: 28, color: V4.ink },
    smartUnit: { ...T.small, color: V4.ink3, marginBottom: 2 },
    smartCheckRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
    smartCheckText: { flex: 1, ...T.small, color: V4.ink2 },
    smartSuggest: {
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
        marginTop: 4, paddingTop: 12, gap: 6,
    },
    smartSuggestLabel: { ...T.caption, color: V4.ink3 },
    smartSuggestText: { ...T.bodyB, color: V4.ink },
    smartApply: {
        alignSelf: 'flex-start', backgroundColor: V4.red,
        borderRadius: R4.full, paddingHorizontal: 16, paddingVertical: 9, marginTop: 4,
    },
    smartApplyText: { ...T.caption, color: V4.onRed },

    loader: { alignSelf: 'flex-start', marginVertical: 6 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    dateRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.bg, borderRadius: 22, borderCurve: 'continuous',
        paddingHorizontal: 18, minHeight: 58,
    },
    dateValue: { flex: 1, ...T.body, fontSize: 15, color: V4.ink },
    dateEmpty: { color: V4.ink3 },

    info: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: V4.bg, borderRadius: R4.md,
        paddingHorizontal: 16, paddingVertical: 12,
    },
    infoText: { flex: 1, ...T.small, color: V4.ink2 },

    summary: {
        overflow: 'hidden', backgroundColor: V4.redSoft, borderRadius: R4.card,
        padding: 20, gap: 6,
    },
    summaryLabel: { ...T.caption, color: V4.red },
    summaryGoal: { ...T.h, color: V4.ink },
    summaryMeta: { ...T.small, color: V4.ink2 },

    footer: { paddingHorizontal: L4.pad, paddingTop: 10 },
    footBtn: { height: 58 },
});
