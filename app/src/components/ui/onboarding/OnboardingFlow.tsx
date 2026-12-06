import React, { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
    FadeInLeft,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { Canvas, Circle, LinearGradient, Path as SkPath, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import Svg, { Circle as SvgCircle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { RACERS } from '@components/supervisor/config';
import Kart from '@components/race/Kart';
import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Card from '@components/v4/Card';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { SURVEY_OPTIONS } from '@/hooks/goal/useCreateGoal';
import type { GoalDraft } from '@utils/goalDraft';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 아이콘 칸 색 — 분야를 한눈에 가르는 데만 쓴다. 투명도로 깔아 다크에서도 그대로 읽힌다 */
const TONE = {
    red: { fg: V4.red, bg: 'rgba(245,38,74,0.12)' },
    blue: { fg: '#3D7BF0', bg: 'rgba(61,123,240,0.13)' },
    amber: { fg: '#F08A1C', bg: 'rgba(240,138,28,0.15)' },
    green: { fg: V4.ok, bg: 'rgba(31,175,98,0.14)' },
};

type Tone = keyof typeof TONE;

const AREAS: {
    value: string; label: string; desc: string; icon: IconName; tone: Tone;
    /** 코스 예시 — 1주차 · 4주차 · 12주차에 하는 일 */
    course: [string, string, string];
}[] = [
    {
        value: '건강', label: '건강 · 운동', desc: '감량, 달리기, 체력', icon: 'barbell-outline', tone: 'red',
        course: ['걷기와 가벼운 조깅부터', '쉬지 않고 3km 달리기', '5km 완주'],
    },
    {
        value: '공부', label: '공부 · 시험', desc: '어학, 자격증, 전공', icon: 'book-outline', tone: 'blue',
        course: ['파트 5 단어부터', 'LC 파트 3·4', '실전 모의고사'],
    },
    {
        value: '개발', label: '커리어 · 일', desc: '포트폴리오, 이직, 사이드 프로젝트', icon: 'ribbon-outline', tone: 'amber',
        course: ['프로젝트 한 줄 소개부터', '기능 하나씩 완성하기', '포트폴리오 공개'],
    },
    {
        value: '습관', label: '생활 습관', desc: '기상, 독서, 일기', icon: 'leaf-outline', tone: 'green',
        course: ['잠드는 시간부터 맞추기', '7시 기상 이어 가기', '한 달 연속 달성'],
    },
];

const TIMES: Record<string, { desc: string; icon: IconName; tone: Tone; minutes: [number, number] }> = {
    UNDER_30M: { desc: '바쁜 날에도 끊기지 않게 작게 나눠요', icon: 'hourglass-outline', tone: 'green', minutes: [15, 25] },
    UNDER_1H: { desc: '할 일 두세 개를 무리 없이 넣어요', icon: 'time-outline', tone: 'blue', minutes: [25, 40] },
    OVER_1H: { desc: '집중해서 깊게 파는 시간을 넣어요', icon: 'flame-outline', tone: 'red', minutes: [50, 70] },
};

const rise = (i: number) => FadeInDown.delay(i * 60).springify().damping(18);

/** 큰 선택 카드 한 줄. 고르면 바로 다음 장으로 넘어간다 */
function OptionCard({
    label,
    desc,
    icon,
    tone,
    selected,
    onPress,
}: {
    label: string;
    desc?: string;
    icon: IconName;
    tone: Tone;
    selected: boolean;
    onPress: () => void;
}) {
    return (
        <Press scale={0.98} haptic="select" onPress={onPress} style={[styles.option, selected && styles.optionOn]}>
            <View style={[styles.optionIcon, { backgroundColor: TONE[tone].bg }]}>
                <Ionicons name={icon} size={22} color={TONE[tone].fg} />
            </View>
            <View style={styles.flex}>
                <Text style={styles.optionLabel}>{label}</Text>
                {!!desc && <Text style={styles.optionDesc}>{desc}</Text>}
            </View>
            <View style={[styles.radio, selected && styles.radioOn]} />
        </Press>
    );
}

/** 소개 장의 노을 하늘. 빨강에서 보라로 번지고, 가운데 빛이 천천히 숨 쉰다 */
function DuskSky({ width, height }: { width: number; height: number }) {
    const reduce = useReducedMotion();
    const breathe = useSharedValue(0.45);

    useEffect(() => {
        if (reduce) return;
        breathe.value = withRepeat(withTiming(0.7, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true);
    }, [breathe, reduce]);

    const sunStyle = useAnimatedStyle(() => ({ opacity: breathe.value }));
    const sunR = 120;
    const hill = `M0 ${height - 120} C ${width * 0.3} ${height - 170} ${width * 0.6} ${height - 90} ${width} ${height - 140} L ${width} ${height} L 0 ${height} Z`;

    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Canvas style={StyleSheet.absoluteFill}>
                <Rect x={0} y={0} width={width} height={height}>
                    <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={[V4.red, '#C64BC9']} />
                </Rect>
                <Rect x={0} y={0} width={width} height={height}>
                    <RadialGradient c={vec(width * 0.15, height * 0.05)} r={width * 0.9} colors={['#FF4D6D', 'rgba(255,77,109,0)']} />
                </Rect>
                <Rect x={0} y={0} width={width} height={height}>
                    <RadialGradient c={vec(width * 0.95, height * 0.2)} r={width * 0.7} colors={['#FF8A5C', 'rgba(255,138,92,0)']} />
                </Rect>
                <Rect x={0} y={0} width={width} height={height}>
                    <RadialGradient c={vec(width * 0.6, height * 0.95)} r={width * 0.95} colors={['#9B6BFF', 'rgba(155,107,255,0)']} />
                </Rect>
                <SkPath path={hill} color="rgba(255,255,255,0.07)" />
            </Canvas>
            <Animated.View style={[styles.sun, { left: width / 2 - sunR, top: height * 0.44 - sunR }, sunStyle]}>
                <Canvas style={{ width: sunR * 2, height: sunR * 2 }}>
                    <Circle cx={sunR} cy={sunR} r={sunR}>
                        <RadialGradient
                            c={vec(sunR, sunR)}
                            r={sunR}
                            colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']}
                            positions={[0, 0.46, 1]}
                        />
                    </Circle>
                </Canvas>
            </Animated.View>
        </View>
    );
}

/** 카트가 제자리에서 살짝 들썩인다 — 출발선에 선 느낌만 */
function Idle({ delay, children }: { delay: number; children: React.ReactNode }) {
    const reduce = useReducedMotion();
    const y = useSharedValue(0);

    useEffect(() => {
        if (reduce) return;
        const t = setTimeout(() => {
            y.value = withRepeat(withTiming(-3, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true);
        }, delay);
        return () => clearTimeout(t);
    }, [delay, reduce, y]);

    const s = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
    return <Animated.View style={s}>{children}</Animated.View>;
}

/** 굽이도는 코스 — 출발에서 결승까지 구간 표시가 놓인다 (가로 320 기준 좌표) */
const ROAD = 'M-10 280C60 270 40 255 40 250S200 240 245 205 90 165 70 135 230 110 260 70';
const NODES = [[40, 250], [245, 205], [70, 135], [260, 70]];

function CourseRoad({ width }: { width: number }) {
    const k = width / 320;
    return (
        <Animated.View entering={FadeIn.delay(80).duration(320)} style={{ width, height: 300 * k }}>
            <Svg width={width} height={300 * k} viewBox="0 0 320 300">
                <Path d="M0 140c70-40 130-40 200-10s90 20 120 0v170H0z" fill={V4.red} fillOpacity={0.13} />
                <Path d="M0 210c60-30 130-20 190-6s90 6 130-12v108H0z" fill={V4.lavender} fillOpacity={0.22} />
                <Path d={ROAD} fill="none" stroke={V4.bg} strokeWidth={16} strokeLinecap="round" />
                <Path d={ROAD} fill="none" stroke={V4.ink3} strokeWidth={1.5} strokeDasharray="4 7" />
                {NODES.map(([x, y]) => (
                    <SvgCircle key={`${x}-${y}`} cx={x} cy={y} r={7} fill={V4.bg} stroke={V4.ink} strokeWidth={2} />
                ))}
                <Path d="M260 70V34M260 34h22l-5 7 5 7h-22" stroke={V4.ink} strokeWidth={2} fill={V4.red} />
            </Svg>
            <Animated.View entering={FadeInLeft.delay(220).springify().damping(16)} style={[styles.abs, { left: 6 * k, top: 182 * k }]}>
                <Kart driver={RACERS[0]} level={4} width={108 * k} />
            </Animated.View>
            <Text style={[styles.courseLabel, { left: 112 * k, top: 262 * k }]}>출발</Text>
            <Text style={[styles.courseLabel, { right: 12 * k, top: 18 * k }]}>결승</Text>
        </Animated.View>
    );
}

/**
 * 첫 실행 흐름. 기능을 설명하는 대신 사용자의 답으로 코스 예시를 바로 보여 준다.
 * 여기서 고른 답은 가입 뒤 첫 목표를 만들 때 미리 채워진다.
 * 로그인 전이라 감독관 대신 기본 레이서들이 나온다.
 */
export default function OnboardingFlow({ onFinish }: { onFinish: (draft: GoalDraft | null) => void }) {
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const [step, setStep] = useState(0);
    const [area, setArea] = useState<string | null>(null);
    const [time, setTime] = useState<string | null>(null);

    const back = () => setStep((s) => Math.max(0, s - 1));

    // 안드로이드 뒤로가기는 앞 장으로 먼저 돌아간다
    useEffect(() => {
        if (step === 0) return;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            back();
            return true;
        });
        return () => sub.remove();
    }, [step]);

    const advance = (fn: () => void) => {
        fn();
        setTimeout(() => setStep((s) => s + 1), 160);
    };

    const picked = AREAS.find((a) => a.value === area) ?? AREAS[0];
    const pace = TIMES[time ?? 'UNDER_30M'] ?? TIMES.UNDER_30M;
    const draft = area && time ? { category: area, availableTime: time } : null;

    if (step === 0) {
        const skyH = Math.round(Math.min(height * 0.62, 520));
        const kw = Math.min(width * 0.4, 170);
        return (
            <View style={styles.root}>
                <View style={[styles.sky, { height: skyH }]}>
                    <DuskSky width={width} height={skyH} />
                    <Animated.View entering={rise(0)} style={[styles.skyText, { paddingTop: insets.top + 40 }]}>
                        <Text style={styles.welcome}>Welcome</Text>
                        <Text style={styles.display}>목표만 말해 주세요.{'\n'}코스는 감독관이 짜요.</Text>
                    </Animated.View>
                    <Animated.View entering={FadeInLeft.delay(160).springify().damping(16)} style={[styles.abs, { left: 2, bottom: skyH * 0.1 }]}>
                        <Idle delay={0}>
                            <Kart driver={RACERS[1]} level={4} width={kw} body={V4.red} />
                        </Idle>
                    </Animated.View>
                    <Animated.View entering={FadeInLeft.delay(240).springify().damping(16)} style={[styles.abs, { left: width * 0.3, bottom: 4 }]}>
                        <Idle delay={300}>
                            <Kart driver={RACERS[2]} level={4} width={kw} body="#FFC94D" />
                        </Idle>
                    </Animated.View>
                    <Animated.View entering={FadeInLeft.delay(320).springify().damping(16)} style={[styles.abs, { right: -4, bottom: skyH * 0.11 }]}>
                        <Idle delay={600}>
                            <Kart driver={RACERS[0]} level={4} width={kw * 1.06} body="#FF8E7A" />
                        </Idle>
                    </Animated.View>
                </View>

                <View style={styles.spring} />
                <Animated.View entering={rise(3)} style={[styles.introFoot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    <Text style={styles.introBody}>막히면 AI 감독관이 난이도와 일정을 다시 맞춰 줘요.</Text>
                    <Button label="내 코스 만들어 보기" onPress={() => setStep(1)} />
                    <Press scale={0.96} haptic="none" onPress={() => onFinish(null)} hitSlop={8} style={styles.haveAccount}>
                        <Text style={styles.haveAccountText}>이미 계정이 있어요</Text>
                    </Press>
                </Animated.View>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <Aura height={insets.top + 360} />

            <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                <IconButton icon="chevron-back" onPress={back} />
                <Press scale={0.96} haptic="none" onPress={() => onFinish(draft)} hitSlop={12} style={styles.skip}>
                    <Text style={styles.skipText}>건너뛰기</Text>
                </Press>
            </View>

            <View style={styles.head}>
                <Progress percent={(step / 3) * 100} height={7} />
            </View>

            {step === 1 && (
                <Animated.View key="area" entering={FadeIn.duration(200)} style={styles.page}>
                    <Text style={styles.eyebrow}>Step 1 of 3</Text>
                    <Text style={styles.qTitle}>어떤 걸 이루고 싶나요?</Text>
                    <Text style={styles.qSub}>감독관이 이 분야에 맞춰 코스를 짜요.</Text>
                    <View style={styles.options}>
                        {AREAS.map((a, i) => (
                            <Animated.View key={a.value} entering={rise(i + 1)}>
                                <OptionCard
                                    label={a.label}
                                    desc={a.desc}
                                    icon={a.icon}
                                    tone={a.tone}
                                    selected={area === a.value}
                                    onPress={() => advance(() => setArea(a.value))}
                                />
                            </Animated.View>
                        ))}
                    </View>
                </Animated.View>
            )}

            {step === 2 && (
                <Animated.View key="time" entering={FadeIn.duration(200)} style={styles.page}>
                    <Text style={styles.eyebrow}>Step 2 of 3</Text>
                    <Text style={styles.qTitle}>하루에 얼마나 쓸 수 있나요?</Text>
                    <Text style={styles.qSub}>적게 골라도 괜찮아요. 작은 실천이 더 오래가요.</Text>
                    <View style={styles.options}>
                        {SURVEY_OPTIONS.availableTime.map((o, i) => {
                            const t = TIMES[o.value];
                            return (
                                <Animated.View key={o.value} entering={rise(i + 1)}>
                                    <OptionCard
                                        label={o.label}
                                        desc={t?.desc}
                                        icon={t?.icon ?? 'time-outline'}
                                        tone={t?.tone ?? 'blue'}
                                        selected={time === o.value}
                                        onPress={() => advance(() => setTime(o.value))}
                                    />
                                </Animated.View>
                            );
                        })}
                    </View>
                </Animated.View>
            )}

            {step === 3 && (
                <View style={styles.flex}>
                    <ScrollView contentContainerStyle={styles.planScroll} showsVerticalScrollIndicator={false}>
                        <View style={styles.planHead}>
                            <Text style={styles.eyebrow}>Course preview</Text>
                            <Text style={styles.qTitle}>이런 코스로 달려요</Text>
                        </View>

                        <CourseRoad width={width} />

                        <View style={styles.planBody}>
                            <Animated.View entering={rise(4)}>
                                <Card padding={0}>
                                    {[
                                        { t: '1주차 · 몸풀기', s: `하루 ${pace.minutes[0]}분, ${picked.course[0]}` },
                                        { t: '4주차 · 속도 올리기', s: `하루 ${pace.minutes[1]}분, ${picked.course[1]}` },
                                        { t: '12주차 · 결승', s: picked.course[2] },
                                    ].map((r, i) => (
                                        <View key={r.t} style={[styles.planRow, i > 0 && styles.planRowLine]}>
                                            <Text style={styles.planTitle}>{r.t}</Text>
                                            <Text style={styles.planSub}>{r.s}</Text>
                                        </View>
                                    ))}
                                </Card>
                            </Animated.View>
                            <Text style={styles.hint}>답변을 바탕으로 만든 예시 문구예요</Text>
                        </View>
                    </ScrollView>
                    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        <Button label="이 코스로 시작하기" onPress={() => onFinish(draft)} />
                    </View>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },
    spring: { flex: 1 },
    abs: { position: 'absolute' },

    // 소개
    sky: { overflow: 'hidden', borderBottomLeftRadius: R4.sheet, borderBottomRightRadius: R4.sheet, borderCurve: 'continuous' },
    sun: { position: 'absolute' },
    skyText: { paddingHorizontal: 24 },
    welcome: { ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.onRed },
    display: { ...T.hero, fontSize: 31, lineHeight: 40, letterSpacing: -1.3, color: V4.onRed, marginTop: 10 },
    introFoot: { paddingHorizontal: 20, paddingTop: 20, gap: 16 },
    introBody: { ...T.body, color: V4.ink2 },
    haveAccount: { alignItems: 'center', justifyContent: 'center', minHeight: 40 },
    haveAccountText: { ...T.bodyB, fontSize: 13, color: V4.ink },

    // 질문
    bar: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 12, paddingBottom: 6, minHeight: 52,
    },
    skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
    skipText: { ...T.bodyB, fontSize: 13, color: V4.ink },
    head: { paddingHorizontal: 20, paddingTop: 8 },

    page: { flex: 1, paddingHorizontal: 20, paddingTop: 14 },
    eyebrow: { ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.ink2 },
    qTitle: { ...T.title, color: V4.ink, marginTop: 8 },
    qSub: { ...T.body, color: V4.ink2, marginTop: 8 },
    options: { gap: 10, marginTop: 20 },
    option: {
        flexDirection: 'row', alignItems: 'center', gap: 14,
        minHeight: 68, paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: V4.bg, borderRadius: R4.md + 4, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
    },
    optionOn: { backgroundColor: V4.redSoft, borderColor: V4.red },
    optionIcon: {
        width: 44, height: 44, borderRadius: 14, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center',
    },
    optionLabel: { ...T.bodyB, fontSize: 15, color: V4.ink },
    optionDesc: { ...T.small, color: V4.ink3, marginTop: 2 },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: V4.ink3 },
    radioOn: { backgroundColor: V4.red, borderColor: V4.red },

    // 코스 예시
    planScroll: { paddingTop: 14, paddingBottom: 16 },
    planHead: { paddingHorizontal: 20 },
    planBody: { paddingHorizontal: 20, gap: 12 },
    planRow: { paddingHorizontal: 18, paddingVertical: 14, marginHorizontal: 0, gap: 3 },
    planRowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    planTitle: { ...T.bodyB, color: V4.ink },
    planSub: { ...T.small, color: V4.ink2 },
    hint: { ...T.small, color: V4.ink3, paddingHorizontal: 2 },
    courseLabel: { position: 'absolute', ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.ink },
    footer: { paddingTop: 12, paddingHorizontal: 20 },
});
