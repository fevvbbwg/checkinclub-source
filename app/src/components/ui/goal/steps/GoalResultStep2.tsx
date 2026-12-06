import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CandidateGroup, CandidateAction } from '@/types/goal';
import actionService, { ClassifiedAction } from '@services/ActionService';
import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Segment from '@components/v4/Segment';
import StreamText from '@components/v4/StreamText';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { CoachLine, Tag } from '../parts';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 70).springify().damping(18).stiffness(170);

interface Assessment { summary: string; insights: string[]; suggestion: string }
interface CustomAct { title: string }

function cleanValue(v: string): string {
    return v.replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\\t/g, ' ').replace(/\s+/g, ' ').trim();
}

function pullString(text: string, key: string): string {
    const m = text.match(new RegExp('"' + key + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"'));
    return m ? cleanValue(m[1]) : '';
}

function pullArray(text: string, key: string): string[] {
    const m = text.match(new RegExp('"' + key + '"\\s*:\\s*\\[([\\s\\S]*?)\\]'));
    if (!m) return [];
    const items = m[1].match(/"((?:[^"\\]|\\.)*)"/g) || [];
    return items.map((s) => cleanValue(s.slice(1, -1))).filter((s) => s.length > 0);
}

function normalizeAssessment(raw: any): Assessment {
    let summary = '';
    let insights: string[] = [];
    let suggestion = '';

    if (typeof raw === 'string') {
        summary = raw;
    } else if (raw && typeof raw === 'object') {
        summary = typeof raw.summary === 'string' ? raw.summary : '';
        insights = Array.isArray(raw.insights) ? raw.insights : [];
        suggestion = typeof raw.suggestion === 'string' ? raw.suggestion : '';
    }

    const src = typeof raw === 'string' ? raw : (typeof raw?.summary === 'string' ? raw.summary : '');
    const hasEmbedded = src.includes('"summary"') || src.includes('"insights"') || src.includes('"suggestion"');
    if (hasEmbedded) {
        const s = pullString(src, 'summary');
        const ins = pullArray(src, 'insights');
        const sug = pullString(src, 'suggestion');
        if (s) summary = s;
        if (ins.length) insights = ins;
        if (sug) suggestion = sug;
    }

    insights = insights.filter((i) => typeof i === 'string' && i.trim().length > 0);
    return { summary: summary.trim(), insights, suggestion: suggestion.trim() };
}

interface Props {
    goal: any;
    candidates: CandidateGroup[];
    loadingCandidates: boolean;
    handleSelectCandidates: (candidateGroupId: number) => Promise<void>;
    handleRegenerate: () => Promise<void>;
    handleBack: () => void;
    userContext?: string;
    onComplete?: () => void;
}

const KIND_LABEL = (kind?: string) => (kind === 'MEASUREMENT' ? '측정' : '노력');

/** 화면 머리 — 큰 제목과 한 줄 설명 */
function Head({ title, sub }: { title: string; sub?: string }) {
    return (
        <Animated.View entering={rise(0)} style={styles.head}>
            <Text style={styles.title}>{title}</Text>
            {!!sub && <Text style={styles.sub}>{sub}</Text>}
        </Animated.View>
    );
}

/** 입력 칸 하나 — 이름표가 위에 붙는다 */
function Field({ label, value, onChangeText, placeholder, multiline, editable = true }: {
    label: string;
    value: string;
    onChangeText?: (t: string) => void;
    placeholder?: string;
    multiline?: boolean;
    editable?: boolean;
}) {
    const [focus, setFocus] = useState(false);
    return (
        <View style={styles.field}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <TextInput
                style={[styles.fieldInput, focus && styles.inputFocus, !editable && styles.fieldStatic]}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={V4.ink4}
                multiline={multiline}
                editable={editable}
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
                accessibilityLabel={label}
            />
        </View>
    );
}

/** 유형 표시 — 서버가 유형 변경을 받지 않는 곳에선 누를 수 없는 모양으로 둔다 */
function KindStatic({ measure }: { measure: boolean }) {
    return (
        <View style={styles.field}>
            <Text style={styles.fieldLabel}>유형</Text>
            <View style={styles.kindTrack}>
                {['노력형 (O/X)', '측정형 (수치)'].map((t, i) => {
                    const on = (i === 1) === measure;
                    return (
                        <View key={t} style={[styles.kindCell, on && styles.kindCellOn]}>
                            <Text style={[styles.kindText, on && styles.kindTextOn]}>{t}</Text>
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

export default function GoalResultStep2(props: Props) {
    const { candidates, loadingCandidates, handleSelectCandidates, handleRegenerate, handleBack, userContext, onComplete, goal } = props;
    const { supervisor } = useSupervisor();

    const [view, setView] = useState<'candidates' | 'edit' | 'builder' | 'confirmCustom'>('candidates');
    const [picked, setPicked] = useState(0);
    const [classified, setClassified] = useState<ClassifiedAction[]>([]);
    const [classifying, setClassifying] = useState(false);
    const [submitting, setSubmitting] = useState<number | null>(null);
    const [editingGroup, setEditingGroup] = useState<number | null>(null);
    const [edits, setEdits] = useState<Record<number, string>>({});
    const [descEdits, setDescEdits] = useState<Record<number, string>>({});
    const [guideEdits, setGuideEdits] = useState<Record<number, string>>({});
    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [loadingAssessment, setLoadingAssessment] = useState(false);
    const [customActions, setCustomActions] = useState<CustomAct[]>([]);
    const [newTitle, setNewTitle] = useState('');
    const [creating, setCreating] = useState(false);
    const [addFocus, setAddFocus] = useState(false);
    const [guideFocus, setGuideFocus] = useState<number | null>(null);

    const group: CandidateGroup | undefined = candidates[Math.min(picked, Math.max(candidates.length - 1, 0))];

    const startEdit = (g: CandidateGroup) => {
        const initT: Record<number, string> = {};
        const initD: Record<number, string> = {};
        const initG: Record<number, string> = {};
        (g.actions ?? []).forEach((a) => {
            if (a.actionId != null) {
                initT[a.actionId] = a.title;
                initD[a.actionId] = a.description ?? '';
                initG[a.actionId] = a.verificationGuide ?? '';
            }
        });
        setEdits(initT);
        setDescEdits(initD);
        setGuideEdits(initG);
        setEditingGroup(g.candidateGroupId);
        setView('edit');
    };

    const cancelEdit = () => {
        setEditingGroup(null);
        setEdits({});
        setDescEdits({});
        setGuideEdits({});
        setView('candidates');
    };

    const selectGroup = async (g: CandidateGroup) => {
        setSubmitting(g.candidateGroupId);
        try {
            if (editingGroup === g.candidateGroupId) {
                const changed = (g.actions ?? []).filter((a) => {
                    if (a.actionId == null) return false;
                    const t = edits[a.actionId];
                    const d = descEdits[a.actionId];
                    const v = guideEdits[a.actionId];
                    const titleChanged = t != null && t.trim().length > 0 && t.trim() !== a.title;
                    const descChanged = d != null && d !== (a.description ?? '');
                    const guideChanged = v != null && v.trim().length > 0 && v.trim() !== (a.verificationGuide ?? '');
                    return titleChanged || descChanged || guideChanged;
                });
                for (const a of changed) {
                    const v = guideEdits[a.actionId];
                    const guideChanged = v != null && v.trim().length > 0 && v.trim() !== (a.verificationGuide ?? '');
                    await actionService.updateAction(a.actionId, {
                        title: (edits[a.actionId] ?? a.title).trim() || a.title,
                        description: descEdits[a.actionId] ?? a.description ?? '',
                        // 인증 방법은 고쳤을 때만 보낸다
                        ...(guideChanged ? { verificationGuide: v.trim() } : {}),
                    });
                }
            }
            await handleSelectCandidates(g.candidateGroupId);
        } finally {
            setSubmitting(null);
        }
    };

    const goToAssessment = async () => {
        setView('builder');
        if (!assessment && userContext) {
            setLoadingAssessment(true);
            try {
                setAssessment(normalizeAssessment(await actionService.getAssessment(userContext)));
            } catch {
                setAssessment({ summary: '지금은 진단을 불러오지 못했어요.', insights: [], suggestion: '직접 코스를 만들어 볼까요?' });
            } finally {
                setLoadingAssessment(false);
            }
        }
    };

    const addAction = () => {
        const t = newTitle.trim();
        if (!t) return;
        setCustomActions((prev) => [...prev, { title: t }]);
        setNewTitle('');
    };

    const fallbackClassified = (): ClassifiedAction[] =>
        customActions.map((a) => ({
            title: a.title, kind: 'EXECUTION', verificationMethod: 'CHECK_ONLY',
            verificationGuide: '완료 후 체크인', milestoneName: '',
        }));

    const goToConfirm = async () => {
        if (customActions.length === 0) return;
        setClassifying(true);
        try {
            const res = await actionService.classifyActions(
                goal?.title ?? '',
                customActions.map((a) => a.title)
            );
            const items = (res?.items?.length === customActions.length) ? res.items : fallbackClassified();
            setClassified(items);
        } catch {
            setClassified(fallbackClassified());
        } finally {
            setClassifying(false);
            setView('confirmCustom');
        }
    };

    const toggleKind = (i: number) => {
        setClassified((prev) => prev.map((c, idx) => {
            if (idx !== i) return c;
            const next = c.kind === 'MEASUREMENT' ? 'EXECUTION' : 'MEASUREMENT';
            return {
                ...c,
                kind: next,
                verificationMethod: next === 'MEASUREMENT' ? 'NUMERIC_ONLY' : 'CHECK_ONLY',
                milestoneName: next === 'MEASUREMENT' ? (c.milestoneName || c.title) : '',
            };
        }));
    };

    const setGuide = (i: number, g: string) =>
        setClassified((prev) => prev.map((c, idx) => (idx === i ? { ...c, verificationGuide: g } : c)));

    const submitConfirmed = async () => {
        if (!goal?.goalId || classified.length === 0) return;
        setCreating(true);
        try {
            await actionService.createCustomActions(
                goal.goalId,
                classified.map((c) => ({
                    title: c.title,
                    verificationGuide: c.verificationGuide,
                    recurrenceRule: 'DAILY',
                    difficultyLevel: 2,
                    kind: c.kind,
                    verificationMethod: c.verificationMethod,
                    milestoneName: c.milestoneName,
                }))
            );
            (onComplete ?? handleBack)();
        } finally {
            setCreating(false);
        }
    };

    if (loadingCandidates) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.loadingText}>다른 코스를 그리는 중...</Text>
            </View>
        );
    }

    // 직접 코스 만들기 — 진단을 먼저 보여 주고, 그 아래에서 행동을 하나씩 넣는다
    if (view === 'builder') {
        const rows: { k: string; v: string }[] = [];
        if (assessment?.summary) rows.push({ k: '상황', v: assessment.summary });
        (assessment?.insights ?? []).forEach((ins) => rows.push({ k: '살펴볼 점', v: ins }));
        if (assessment?.suggestion) rows.push({ k: '제안', v: assessment.suggestion });

        return (
            <View style={styles.wrap}>
                <Head title="직접 코스 만들기" />

                <Animated.View entering={rise(1)}>
                    <Card padding={20} style={styles.diag}>
                        <Aura height={180} strength={0.8} fade={null} />
                        <View style={styles.diagTop}>
                            <Supervisor config={supervisor} size={56} mood="idle" glow={0.5} />
                            <View style={styles.flex}>
                                <Text style={styles.diagLabel}>{supervisor.name} 진단</Text>
                                <Text style={styles.diagLine}>추천이 안 맞을 수 있죠. 먼저 지금 상황을 정리해 드릴게요.</Text>
                            </View>
                        </View>
                        {loadingAssessment ? (
                            <View style={styles.diagLoading}>
                                <ActivityIndicator color={V4.red} />
                                <Text style={styles.loadingText}>진단하는 중...</Text>
                            </View>
                        ) : rows.length > 0 ? (
                            <View style={styles.dl}>
                                {rows.map((r, i) => (
                                    <Animated.View key={`${r.k}-${i}`} entering={rise(i + 2)} style={styles.dlRow}>
                                        <Text style={styles.dt}>{r.k}</Text>
                                        {i === 0
                                            ? <StreamText text={r.v} style={styles.dd} maxDuration={900} />
                                            : <Text style={styles.dd}>{r.v}</Text>}
                                    </Animated.View>
                                ))}
                            </View>
                        ) : null}
                    </Card>
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <Card padding={20}>
                        <Text style={styles.cardTitle}>어떤 행동을 넣을까요?</Text>
                        <View style={styles.bactList}>
                            {customActions.map((a, i) => (
                                <Animated.View
                                    key={`${i}-${a.title}`}
                                    entering={FadeInDown.springify().damping(18)}
                                    layout={LinearTransition.springify().damping(18)}
                                    style={styles.bact}
                                >
                                    <Text style={styles.bactTitle} numberOfLines={1}>{a.title}</Text>
                                    <Tag label="매일" tone="white" />
                                    <Press
                                        scale={0.85}
                                        onPress={() => setCustomActions((prev) => prev.filter((_, idx) => idx !== i))}
                                        hitSlop={8}
                                        style={styles.del}
                                        accessibilityLabel={`${a.title} 빼기`}
                                    >
                                        <Ionicons name="close" size={14} color={V4.ink3} />
                                    </Press>
                                </Animated.View>
                            ))}
                        </View>

                        <View style={styles.addRow}>
                            <TextInput
                                style={[styles.addInput, addFocus && styles.inputFocus]}
                                placeholder="행동 이름 (예: 영어 단어 30개)"
                                placeholderTextColor={V4.ink4}
                                value={newTitle}
                                onChangeText={setNewTitle}
                                onSubmitEditing={addAction}
                                returnKeyType="done"
                                onFocus={() => setAddFocus(true)}
                                onBlur={() => setAddFocus(false)}
                            />
                            <Press scale={0.88} haptic="medium" onPress={addAction} style={styles.addBtn} accessibilityLabel="행동 넣기">
                                <Ionicons name="add" size={22} color={V4.onRed} />
                            </Press>
                        </View>
                    </Card>
                </Animated.View>

                <View style={styles.btnStack}>
                    <Button
                        label="다음: 행동 유형 확인"
                        onPress={goToConfirm}
                        loading={classifying}
                        disabled={classifying || customActions.length === 0}
                    />
                    <Button label="추천 코스 다시 보기" variant="secondary" onPress={() => setView('candidates')} />
                </View>
            </View>
        );
    }

    if (view === 'confirmCustom') {
        return (
            <View style={styles.wrap}>
                <Head title="행동 유형 확인" />
                <Animated.View entering={rise(1)}>
                    <CoachLine text="입력하신 행동은 그대로 두고, 측정형 · 노력형만 맞춰 봤어요. 맞지 않으면 눌러서 바꿔 주세요." />
                </Animated.View>

                {classified.map((c, i) => {
                    const measure = c.kind === 'MEASUREMENT';
                    return (
                        <Animated.View key={i} entering={rise(i + 2)}>
                            <Card padding={20}>
                                <Field label="행동 이름" value={c.title} editable={false} />
                                <View style={styles.field}>
                                    <Text style={styles.fieldLabel}>유형</Text>
                                    <Segment
                                        tabs={['노력형 (O/X)', '측정형 (수치)']}
                                        active={measure ? 1 : 0}
                                        onChange={(idx) => { if ((idx === 1) !== measure) toggleKind(i); }}
                                    />
                                </View>
                                <View style={styles.field}>
                                    <Text style={styles.fieldLabel}>인증 방법</Text>
                                    <TextInput
                                        style={[styles.fieldInput, guideFocus === i && styles.inputFocus]}
                                        value={c.verificationGuide}
                                        onChangeText={(t) => setGuide(i, t)}
                                        placeholder={measure ? '예: 체중(kg)을 입력해 인증' : '예: 완료 후 사진으로 체크인'}
                                        placeholderTextColor={V4.ink4}
                                        multiline
                                        onFocus={() => setGuideFocus(i)}
                                        onBlur={() => setGuideFocus(null)}
                                    />
                                </View>
                            </Card>
                        </Animated.View>
                    );
                })}

                <View style={styles.btnStack}>
                    <Button
                        label="이 코스로 시작"
                        onPress={submitConfirmed}
                        loading={creating}
                        disabled={creating || classified.length === 0}
                    />
                    <Press scale={0.96} onPress={() => setView('builder')} style={styles.linkBtn}>
                        <Text style={styles.linkText}>행동 다시 편집</Text>
                    </Press>
                </View>
            </View>
        );
    }

    // 코스 직접 수정 — 고른 코스의 행동마다 이름 · 설명 · 인증 방법을 고친다
    if (view === 'edit' && group && editingGroup === group.candidateGroupId) {
        const actions = group.actions ?? [];
        return (
            <View style={styles.wrap}>
                <Head title="코스 직접 수정" sub="행동을 숫자 기준으로 구체적으로 고치면 완주 확률이 올라가요." />
                {actions.map((a: CandidateAction, ai: number) => (
                    <Animated.View key={a.actionId ?? ai} entering={rise(ai + 1)}>
                        <Card padding={20}>
                            {a.actionId != null ? (
                                <>
                                    <Field
                                        label="행동 이름"
                                        value={edits[a.actionId] ?? a.title}
                                        onChangeText={(t) => setEdits((prev) => ({ ...prev, [a.actionId]: t }))}
                                        placeholder="예: 스쿼트 20개"
                                    />
                                    <Field
                                        label="행동 설명"
                                        value={descEdits[a.actionId] ?? a.description ?? ''}
                                        onChangeText={(t) => setDescEdits((prev) => ({ ...prev, [a.actionId]: t }))}
                                        placeholder="예: 천천히 정자세로 20개"
                                        multiline
                                    />
                                    <KindStatic measure={a.kind === 'MEASUREMENT'} />
                                    <Field
                                        label="인증 방법"
                                        value={guideEdits[a.actionId] ?? a.verificationGuide ?? ''}
                                        onChangeText={(t) => setGuideEdits((prev) => ({ ...prev, [a.actionId]: t }))}
                                        placeholder="예: 완료 후 체크"
                                        multiline
                                    />
                                </>
                            ) : (
                                <Field label="행동 이름" value={a.title} editable={false} />
                            )}
                        </Card>
                    </Animated.View>
                ))}
                <View style={styles.btnStack}>
                    <Button
                        label="수정한 코스로 시작"
                        onPress={() => selectGroup(group)}
                        loading={submitting === group.candidateGroupId}
                        disabled={submitting !== null}
                    />
                    <Press scale={0.96} onPress={cancelEdit} style={styles.linkBtn}>
                        <Text style={styles.linkText}>고치지 않고 돌아가기</Text>
                    </Press>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.wrap}>
            <Head title="이 코스로 달려 볼까요?" sub="목표에 맞는 코스를 설계했어요. 어떤 행동이 들어가는지 보고 골라 보세요." />

            {candidates.map((g, gi) => {
                const isRec = gi === 0;
                const on = gi === picked;
                const actions = g.actions ?? [];
                return (
                    <Animated.View key={g.candidateGroupId} entering={rise(gi + 1)}>
                        <Card
                            padding={0}
                            onPress={() => setPicked(gi)}
                            style={[styles.course, on && styles.courseOn]}
                        >
                            {on && <Aura height={160} strength={0.7} fade={null} />}
                            <View style={styles.coursePad} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                                <View style={styles.cardHead}>
                                    <Text style={styles.theme}>{g.theme || `코스 ${g.setIndex}`}</Text>
                                    {isRec ? (
                                        <Animated.View entering={ZoomIn.delay(300).springify().damping(12)} style={styles.recBadge}>
                                            <Text style={styles.recText}>추천</Text>
                                        </Animated.View>
                                    ) : (
                                        <View style={[styles.ring, on && styles.ringOn]}>
                                            {on && <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.ringFill} />}
                                        </View>
                                    )}
                                </View>
                                {!!g.description && <Text style={styles.cdesc}>{g.description}</Text>}

                                <View style={styles.acts}>
                                    {actions.map((a: CandidateAction, ai: number) => (
                                        <View key={a.actionId ?? ai} style={styles.act}>
                                            <Tag label={KIND_LABEL(a.kind)} tone={on ? 'white' : 'soft'} />
                                            <Text style={styles.actTitle} numberOfLines={2}>
                                                {(a.actionId != null && edits[a.actionId]) ? edits[a.actionId] : a.title}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        </Card>
                    </Animated.View>
                );
            })}

            {candidates[0]?.eventId != null && (
                <Press
                    scale={0.96}
                    onPress={() => router.push(`/coach/answer/${candidates[0].eventId}` as any)}
                    style={styles.evidenceLink}
                    accessibilityRole="link"
                >
                    <Text style={[styles.linkText, styles.underline]}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
                </Press>
            )}

            {!!group && (
                <Animated.View entering={FadeIn.duration(220)} style={styles.btnStack}>
                    <Button
                        label="이 코스로 시작"
                        onPress={() => selectGroup(group)}
                        loading={submitting === group.candidateGroupId}
                        disabled={submitting !== null}
                    />
                    <View style={styles.btnRow}>
                        <Button label="직접 수정" variant="secondary" onPress={() => startEdit(group)} disabled={submitting !== null} style={styles.flex} />
                        <Button label="다른 코스 받기" variant="secondary" onPress={handleRegenerate} disabled={submitting !== null} style={styles.flex} />
                    </View>
                </Animated.View>
            )}

            <Press scale={0.96} onPress={goToAssessment} style={styles.linkBtn} accessibilityRole="button">
                <Text style={[styles.linkText, styles.underline]}>마음에 드는 코스가 없어요</Text>
            </Press>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    wrap: { gap: 14, marginTop: 10 },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 12 },
    loadingText: { ...T.small, color: V4.ink3 },

    head: { gap: 8, marginBottom: 2 },
    title: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink },
    sub: { ...T.body, color: V4.ink2 },

    course: { overflow: 'hidden', borderWidth: 1.5, borderColor: 'transparent' },
    courseOn: { backgroundColor: V4.redSoft, borderColor: V4.red },
    coursePad: { padding: 18 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    theme: { flex: 1, ...T.h, color: V4.ink },
    recBadge: { backgroundColor: V4.redTint, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4 },
    recText: { ...T.caption, color: V4.red },
    ring: {
        width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center',
    },
    ringOn: { borderColor: V4.red },
    ringFill: { width: 14, height: 14, borderRadius: 7, backgroundColor: V4.red },
    cdesc: { ...T.small, color: V4.ink3, marginTop: 4 },
    acts: { gap: 8, marginTop: 12 },
    act: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    actTitle: { flex: 1, ...T.body, color: V4.ink },

    btnStack: { gap: 10, marginTop: 6 },
    btnRow: { flexDirection: 'row', gap: 10 },
    linkBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
    linkText: { ...T.small, color: V4.ink3 },
    underline: { textDecorationLine: 'underline' },

    field: { gap: 8, marginBottom: 14 },
    fieldLabel: { ...T.bodyB, color: V4.ink },
    fieldInput: {
        ...T.body, color: V4.ink, minHeight: 48, textAlignVertical: 'top',
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 16, paddingVertical: 13,
    },
    fieldStatic: { color: V4.ink2 },
    inputFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    kindTrack: { flexDirection: 'row', backgroundColor: V4.surface, borderRadius: R4.full, padding: 4 },
    kindCell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: R4.full },
    kindCellOn: { backgroundColor: V4.bg },
    kindText: { ...T.small, color: V4.ink3 },
    kindTextOn: { fontFamily: 'WantedSans-SemiBold', color: V4.ink },

    cardTitle: { ...T.h, color: V4.ink, marginBottom: 12 },

    diag: { overflow: 'hidden' },
    diagTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    diagLabel: { ...T.caption, fontSize: 12, color: V4.red },
    diagLine: { ...T.body, color: V4.ink, marginTop: 2 },
    diagLoading: { alignItems: 'center', gap: 8, paddingVertical: 16 },
    dl: { gap: 10, marginTop: 14 },
    dlRow: { flexDirection: 'row', gap: 14 },
    dt: { width: 60, ...T.small, color: V4.ink3 },
    dd: { flex: 1, ...T.small, fontSize: 13, lineHeight: 19, color: V4.ink },

    bactList: { gap: 8 },
    bact: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 14, paddingVertical: 12,
    },
    bactTitle: { flex: 1, ...T.bodyB, fontSize: 14, color: V4.ink },
    del: {
        width: 26, height: 26, borderRadius: 13, backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center',
    },
    addRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    addInput: {
        flex: 1, height: 50, ...T.body, color: V4.ink,
        backgroundColor: V4.surface, borderRadius: R4.full, borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 18,
    },
    addBtn: {
        width: 50, height: 50, borderRadius: 25, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
});
