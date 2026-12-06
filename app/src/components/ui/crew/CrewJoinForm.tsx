import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { SURVEY_OPTIONS } from '@hooks/goal/useCreateGoal';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import ErrorState from '@components/v4/state/ErrorState';
import { PickChip, SaysLine } from './CrewKit';
import { R4, S4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18).stiffness(170);

/** 질문 하나. 답을 고르면 번호가 빨갛게 바뀐다 — 어디까지 했는지 훑어보면 보인다 */
function Question({
    n,
    title,
    options,
    value,
    onChange,
}: {
    n: number;
    title: string;
    options: { label: string; value: string }[];
    value: string;
    onChange: (v: string) => void;
}) {
    return (
        <View style={styles.question}>
            <Text style={styles.qTitle}>
                <Text style={[styles.qNum, !!value && styles.qNumOn]}>Q{n}  </Text>
                {title}
            </Text>
            <View style={styles.chipRow}>
                {options.map((opt) => (
                    <PickChip key={opt.value} label={opt.label} active={value === opt.value} onPress={() => onChange(opt.value)} />
                ))}
            </View>
        </View>
    );
}

export default function CrewJoinForm(props: any) {
    const insets = useSafeAreaInsets();

    if (props.loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
            </View>
        );
    }

    if (props.error && !props.hasCrew) {
        return (
            <View style={styles.root}>
                <Screen showBack onBack={props.handleBack} title="크루 가입하기">
                    <ErrorState title="크루 정보를 불러오지 못했어요" onRetry={props.loadCrewDetail} />
                </Screen>
            </View>
        );
    }

    if (props.step === 'done' && props.joinResult) {
        const { actions, crewStartDate } = props.joinResult;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const crewStart = crewStartDate ? new Date(crewStartDate) : null;
        const isLocked = crewStart && crewStart > today;

        return (
            <View style={styles.root}>
                <Screen aura>
                    <View style={styles.doneHero}>
                        <Animated.View
                            entering={ZoomIn.springify().damping(11).stiffness(220)}
                            style={[styles.doneBadge, S4.red]}
                        >
                            <Ionicons name="people" size={38} color={V4.onRed} />
                        </Animated.View>
                        <Animated.Text entering={rise(1)} style={styles.doneEyebrow}>크루 합류 완료</Animated.Text>
                        <Animated.Text entering={rise(2)} style={styles.doneTitle}>{props.crewInfo.title}</Animated.Text>
                        <Animated.Text entering={rise(3)} style={styles.doneSub}>
                            AI가 나만의 레이스 코스를 설계했어요
                        </Animated.Text>
                    </View>

                    {isLocked && crewStart && (
                        <Animated.View entering={rise(4)} style={styles.lock}>
                            <Ionicons name="lock-closed" size={18} color={V4.red} />
                            <View style={styles.flex}>
                                <Text style={styles.lockText}>크루가 시작되면 체크인할 수 있어요</Text>
                                <Text style={styles.lockDate}>D-DAY {crewStart.toLocaleDateString('ko-KR')}</Text>
                            </View>
                        </Animated.View>
                    )}

                    <Animated.View entering={rise(5)} style={styles.courseHead}>
                        <Ionicons name="flash" size={16} color={V4.red} />
                        <Text style={styles.section}>나만의 레이스 코스</Text>
                    </Animated.View>

                    <Animated.View entering={rise(6)}>
                        <Card padding={0}>
                            {(actions ?? []).map((action: any, index: number) => (
                                <View
                                    key={action.actionId}
                                    style={[styles.actionRow, index > 0 && styles.divider]}
                                >
                                    <View style={styles.indexBadge}>
                                        <Text style={styles.indexText}>{index + 1}</Text>
                                    </View>
                                    <View style={styles.flex}>
                                        <Text style={styles.actionTitle}>{action.title}</Text>
                                        <View style={styles.actionMeta}>
                                            <Ionicons name="calendar-outline" size={13} color={V4.ink3} />
                                            <Text style={styles.actionMetaText}>
                                                {isLocked
                                                    ? `크루 시작일(${crewStart?.toLocaleDateString('ko-KR')})부터 체크인 가능`
                                                    : `다음 체크인: ${new Date(action.nextCheckinDue).toLocaleDateString('ko-KR')}`}
                                            </Text>
                                        </View>
                                    </View>
                                    {isLocked && <Ionicons name="lock-closed" size={16} color={V4.ink4} />}
                                </View>
                            ))}
                        </Card>
                    </Animated.View>
                </Screen>

                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    <Button label="크루 대시보드 가기" icon="people" onPress={props.handleGoToMyCrew} />
                </View>
            </View>
        );
    }

    const cover = resolveImageUrl(props.crewInfo.coverImageUrl) || null;

    const questions = [
        { title: '어떤 상황인가요?', options: SURVEY_OPTIONS.lifestyle, value: props.lifestyle, set: props.setLifestyle },
        { title: '하루에 쓸 수 있는 시간은?', options: SURVEY_OPTIONS.availableTime, value: props.availableTime, set: props.setAvailableTime },
        { title: '가장 힘든 시간대는?', options: SURVEY_OPTIONS.hardTime, value: props.hardTime, set: props.setHardTime },
        { title: '관련 경험은?', options: SURVEY_OPTIONS.experienceLevel, value: props.experienceLevel, set: props.setExperienceLevel },
        { title: '비슷한 목표를 시도한 적 있나요?', options: SURVEY_OPTIONS.pastAttempt, value: props.pastAttempt, set: props.setPastAttempt },
        { title: '주요 동기는 무엇인가요?', options: SURVEY_OPTIONS.motivation, value: props.motivation, set: props.setMotivation },
    ];

    return (
        <View style={styles.root}>
            <Screen
                showBack
                onBack={props.handleBack}
                aura
                title="크루 가입하기"
                subtitle="크루 목표에 맞게 AI가 나만의 코스를 설계해드려요"
            >
                <Animated.View entering={rise(0)}>
                    <Card padding={0} style={styles.crewCard}>
                        {cover ? (
                            <Image source={{ uri: cover }} style={styles.crewImage} />
                        ) : (
                            <View style={[styles.crewImage, styles.crewImageEmpty]}>
                                <Text style={styles.crewImageText}>{String(props.crewInfo.title ?? '?').slice(0, 1)}</Text>
                            </View>
                        )}
                        <View style={styles.crewBody}>
                            <Text style={styles.crewTitle}>{props.crewInfo.title}</Text>
                            {props.crewInfo.crewGoal ? (
                                <View style={styles.goalRow}>
                                    <Ionicons name="flag" size={13} color={V4.red} />
                                    <Text style={styles.goalText}>{props.crewInfo.crewGoal}</Text>
                                </View>
                            ) : null}
                            <Text style={styles.members}>
                                {props.crewInfo.memberCount} / {props.crewInfo.maxMembers}명 참여 중
                            </Text>
                        </View>
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(1)}>
                    <SaysLine text="크루 목표에 맞게 내 상황을 알려 주세요. 답에 맞춰 코스를 짜 드려요." />
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <Card padding={18} style={styles.qCard}>
                        {questions.map((q, i) => (
                            <Question
                                key={q.title}
                                n={i + 1}
                                title={q.title}
                                options={q.options as any}
                                value={q.value}
                                onChange={q.set}
                            />
                        ))}
                    </Card>
                </Animated.View>
            </Screen>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <Button
                    label={props.submitting ? 'AI 설계 중...' : '크루 합류하기'}
                    icon={props.submitting ? undefined : 'people'}
                    loading={props.submitting}
                    disabled={props.submitting}
                    onPress={props.handleJoinSubmit}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: V4.bg },

    crewCard: { overflow: 'hidden' },
    crewImage: { width: '100%', height: 130, backgroundColor: V4.surface },
    crewImageEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: V4.redSoft },
    crewImageText: { ...T.hero, color: V4.red },
    crewBody: { padding: 18, gap: 6 },
    crewTitle: { ...T.h, color: V4.ink },
    goalRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    goalText: { flex: 1, ...T.small, color: V4.red },
    members: { ...T.caption, color: V4.ink3 },

    section: { ...T.h, color: V4.ink, marginTop: 6 },

    qCard: { gap: 20 },
    question: { gap: 10 },
    qNum: { fontFamily: 'WantedSans-Bold', color: V4.ink3 },
    qNumOn: { color: V4.red },
    qTitle: { ...T.bodyB, fontSize: 15, lineHeight: 21, color: V4.ink },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    doneHero: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
    doneBadge: {
        width: 88, height: 88, borderRadius: 44, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    doneEyebrow: { ...T.small, color: V4.red, marginTop: 18 },
    doneTitle: { ...T.title, color: V4.ink, marginTop: 4, textAlign: 'center' },
    doneSub: { ...T.body, color: V4.ink3, marginTop: 6, textAlign: 'center' },

    lock: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: V4.redSoft, borderRadius: R4.md, padding: 16,
    },
    lockText: { ...T.small, color: V4.ink },
    lockDate: { ...T.caption, color: V4.red, marginTop: 2 },

    courseHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 15 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    indexBadge: {
        width: 28, height: 28, borderRadius: 14, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center',
    },
    indexText: { ...T.caption, color: V4.red },
    actionTitle: { ...T.bodyB, color: V4.ink },
    actionMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
    actionMetaText: { flex: 1, ...T.caption, color: V4.ink3 },

    footer: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        paddingHorizontal: 20, paddingTop: 12,
        backgroundColor: V4.page,
    },
});
