import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { TodayTask } from '@/types/goal';
import homeService from '@/services/HomeService';
import checkInService from '@/services/checkinService';
import goalService from '@/services/goalService';
import crewService from '@/services/CrewService';
import CheckInModal from '@/components/ui/checkin/CheckInModal';
import CheckInResultModal from '@/components/ui/checkin/CheckInResultModal';
import Sheet from '@components/v4/Sheet';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Segment from '@components/v4/Segment';
import Supervisor from '@components/supervisor/Supervisor';
import EmptyState from '@components/v4/state/EmptyState';
import ErrorState from '@components/v4/state/ErrorState';
import { SkeletonBlock, SkeletonGroup } from '@components/v4/state/Skeleton';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

interface GoalGroup {
    goalId: number;
    goalTitle: string;
    tasks: TodayTask[];
    doneCount: number;
}

interface CrewGroup {
    folderKey: string;
    crewId: number | null;
    crewName: string;
    isPersonal: boolean;
    goals: GoalGroup[];
    totalDone: number;
    totalCount: number;
}

function buildGroups(
    tasks: TodayTask[],
    goalCrewMap: Map<number, { crewId: number; crewName: string } | null>,
): CrewGroup[] {
    const folderMap = new Map<string, CrewGroup>();

    for (const task of tasks) {
        const info = goalCrewMap.get(task.goalId) ?? null;
        const key = info ? `crew_${info.crewId}` : `goal_${task.goalId}`;

        if (!folderMap.has(key)) {
            folderMap.set(key, {
                folderKey: key,
                crewId: info?.crewId ?? null,
                crewName: info ? info.crewName : (task.goalTitle ?? `목표 #${task.goalId}`),
                isPersonal: !info,
                goals: [],
                totalDone: 0,
                totalCount: 0,
            });
        }
        const folder = folderMap.get(key)!;
        let g = folder.goals.find(x => x.goalId === task.goalId);
        if (!g) {
            g = { goalId: task.goalId, goalTitle: task.goalTitle ?? `목표 #${task.goalId}`, tasks: [], doneCount: 0 };
            folder.goals.push(g);
        }
        g.tasks.push(task);
        if (task.status === 'COMPLETED') { g.doneCount++; folder.totalDone++; }
        folder.totalCount++;
    }

    for (const folder of folderMap.values()) {
        for (const goal of folder.goals) {
            goal.tasks.sort((a, b) =>
                (a.status === 'COMPLETED' ? 1 : 0) - (b.status === 'COMPLETED' ? 1 : 0),
            );
        }
        // 덜 끝난 목표를 위로
        folder.goals.sort((a, b) =>
            a.doneCount / (a.tasks.length || 1) - b.doneCount / (b.tasks.length || 1),
        );
    }

    const crewFolders: CrewGroup[] = [];
    const personalFolders: CrewGroup[] = [];
    for (const [key, folder] of folderMap) {
        if (key.startsWith('crew_')) crewFolders.push(folder);
        else personalFolders.push(folder);
    }
    // 남은 게 많은 순
    const remain = (f: CrewGroup) => f.totalCount - f.totalDone;
    crewFolders.sort((a, b) => remain(b) - remain(a));
    personalFolders.sort((a, b) => remain(b) - remain(a));
    return [...crewFolders, ...personalFolders];
}


interface QuickCheckInSheetProps {
    visible: boolean;
    onClose: () => void;
}

type CheckInResult = {
    aiFeedback?: string; currentStreak?: number; distanceEarned?: number;
    expGained?: number; isVehicleUpgraded?: boolean; newVehicleLevel?: number; newVehicleName?: string;
    remainingTodayTasks?: number; paceDown?: boolean; goalCompletionRate?: number; actionTitle?: string;
    totalExp?: number; checkInId?: number; todayDone?: number; todayTotal?: number;
};

const PEEK = 112;
const MODES = ['전체', '목표별', '크루별'];

type Row = { task: TodayTask; sub: string };
type Section = { key: string; title?: string; icon?: React.ComponentProps<typeof Ionicons>['name']; meta?: string; rows: Row[] };

/**
 * 빠른 체크인 — 하단 시트.
 * 오늘 할 일을 한 목록에 펼쳐 두고 해낸 것을 동그라미로 고른다. 고르기만으로는 아무것도 보내지 않는다.
 * '체크인 N개'를 누르면 고른 순서대로 하나씩 입력창(길게 눌러 제출)이 열린다 — 체크인은 지울 수 없어서
 * 한 건 한 건 사용자가 직접 확인하고 보내야 한다.
 */
export default function QuickCheckInSheet({ visible, onClose }: QuickCheckInSheetProps) {
    const { supervisor } = useSupervisor();
    const reduced = useReducedMotion();
    const [tasks, setTasks] = useState<TodayTask[]>([]);
    const [goalCrewMap, setGoalCrewMap] = useState<Map<number, { crewId: number; crewName: string } | null>>(new Map());
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);

    // 고른 할 일 — 보내기 전의 표시일 뿐이다
    const [picked, setPicked] = useState<Set<number>>(new Set());
    const [mode, setMode] = useState(0);
    // 지금 입력 중인 것 다음으로 이어서 열 할 일들
    const [queue, setQueue] = useState<TodayTask[]>([]);

    const [checkInVisible, setCheckInVisible] = useState(false);
    const [selectedTask, setSelectedTask] = useState<TodayTask | null>(null);
    const [checkInNote, setCheckInNote] = useState('');
    const [valueReported, setValueReported] = useState('');
    const [checkInPhoto, setCheckInPhoto] = useState<string | null>(null);
    const [checkingIn, setCheckingIn] = useState(false);
    const [result, setResult] = useState<CheckInResult | null>(null);

    useEffect(() => {
        if (!visible) return;
        setPicked(new Set());
        loadTasks();
    }, [visible]);

    const loadTasks = async () => {
        try {
            setLoadingTasks(true);
            setLoadFailed(false);
            const [homeData, myCrews] = await Promise.all([
                homeService.getDashboard(),
                crewService.getMyCrews().catch(() => []),
            ]);
            const newTasks = homeData.todayTasks ?? [];
            const crews = myCrews ?? [];
            const entries = await Promise.all(
                crews.map(async crew => {
                    try {
                        const goal = await goalService.getMyGoalInCrew(crew.crewId);
                        return { goalId: goal.goalId, crewId: crew.crewId, crewName: crew.crewName };
                    } catch { return null; }
                }),
            );
            const map = new Map<number, { crewId: number; crewName: string } | null>();
            for (const e of entries) if (e) map.set(e.goalId, { crewId: e.crewId, crewName: e.crewName });
            setTasks(newTasks);
            setGoalCrewMap(map);
        } catch {
            setTasks([]); setGoalCrewMap(new Map());
            setLoadFailed(true);
        } finally {
            setLoadingTasks(false);
        }
    };

    const groups = useMemo(() => buildGroups(tasks, goalCrewMap), [tasks, goalCrewMap]);
    // 묶음 순서(크루 → 개인, 남은 게 많은 순)를 그대로 한 줄로 편다
    const rows = useMemo(() => groups.flatMap(g => g.goals.flatMap(goal => goal.tasks.map(t => ({
        task: t,
        sub: g.isPersonal ? goal.goalTitle : `${g.crewName} · ${goal.goalTitle}`,
    })))), [groups]);
    const open = rows.filter(r => r.task.status !== 'COMPLETED');
    const finished = rows.filter(r => r.task.status === 'COMPLETED');
    const totalDone = finished.length;
    const pickedCount = open.filter(r => picked.has(r.task.taskId)).length;

    // 고른 보기에 맞춰 남은 할 일을 묶는다 — 목표별은 목표마다, 크루별은 크루마다(크루 밖 목표는 '개인 목표'로)
    const sections = useMemo<Section[]>(() => {
        const left = (t: TodayTask) => t.status !== 'COMPLETED';
        if (mode === 1) {
            return groups.flatMap(g => g.goals.map(goal => ({
                key: `goal_${goal.goalId}`,
                title: goal.goalTitle,
                icon: (g.isPersonal ? 'flag' : 'people') as Section['icon'],
                meta: g.isPersonal ? `${goal.doneCount}/${goal.tasks.length}` : `${g.crewName} · ${goal.doneCount}/${goal.tasks.length}`,
                rows: goal.tasks.filter(left).map(t => ({ task: t, sub: t.milestoneName || '오늘 할 일' })),
            }))).filter(sct => sct.rows.length > 0);
        }
        if (mode === 2) {
            const crews: Section[] = groups.filter(g => !g.isPersonal).map(g => ({
                key: g.folderKey,
                title: g.crewName,
                icon: 'people' as Section['icon'],
                meta: `${g.totalDone}/${g.totalCount}`,
                rows: g.goals.flatMap(goal => goal.tasks.filter(left).map(t => ({ task: t, sub: goal.goalTitle }))),
            }));
            const solo = groups.filter(g => g.isPersonal);
            const soloDone = solo.reduce((n, g) => n + g.totalDone, 0);
            const soloAll = solo.reduce((n, g) => n + g.totalCount, 0);
            const personal: Section = {
                key: 'personal',
                title: '개인 목표',
                icon: 'person' as Section['icon'],
                meta: `${soloDone}/${soloAll}`,
                rows: solo.flatMap(g => g.goals.flatMap(goal => goal.tasks.filter(left).map(t => ({ task: t, sub: goal.goalTitle })))),
            };
            return [...crews, personal].filter(sct => sct.rows.length > 0);
        }
        return [{ key: 'all', rows: open }];
    }, [mode, groups, open]);

    // 묶음 머리의 '모두' — 그 묶음의 남은 할 일을 한꺼번에 고르거나 푼다
    const toggleAll = (list: Row[]) => {
        setPicked(prev => {
            const next = new Set(prev);
            const all = list.every(r => next.has(r.task.taskId));
            list.forEach(r => (all ? next.delete(r.task.taskId) : next.add(r.task.taskId)));
            return next;
        });
    };

    const toggle = (taskId: number) => {
        setPicked(prev => {
            const next = new Set(prev);
            if (next.has(taskId)) next.delete(taskId); else next.add(taskId);
            return next;
        });
    };

    const openTask = (task: TodayTask) => {
        setSelectedTask(task);
        setCheckInNote('');
        setValueReported('');
        setCheckInPhoto(null);
        setCheckInVisible(true);
    };

    // 고른 것들을 화면 순서대로 줄 세우고 첫 번째 입력창만 연다
    const startPicked = () => {
        const list = sections.flatMap(sct => sct.rows).filter(r => picked.has(r.task.taskId)).map(r => r.task);
        if (list.length === 0) return;
        setQueue(list.slice(1));
        onClose();
        openTask(list[0]);
    };

    const handlePhotoPress = () => {
        Alert.alert('인증 사진', '사진을 어떻게 추가할까요?', [
            {
                text: '카메라로 촬영', onPress: async () => {
                    const { status } = await ImagePicker.requestCameraPermissionsAsync();
                    if (status !== 'granted') { Alert.alert('권한 필요', '카메라 접근 권한이 필요해요'); return; }
                    const r = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.7 });
                    if (!r.canceled) setCheckInPhoto(r.assets[0].uri);
                },
            },
            {
                text: '갤러리에서 선택', onPress: async () => {
                    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (status !== 'granted') { Alert.alert('권한 필요', '사진 접근 권한이 필요해요'); return; }
                    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [4, 3], quality: 0.7 });
                    if (!r.canceled) setCheckInPhoto(r.assets[0].uri);
                },
            },
            { text: '취소', style: 'cancel' },
        ]);
    };

    // 입력창 안에서 길게 눌러 완료했을 때만 불린다
    const handleCheckInSubmit = async () => {
        if (!selectedTask) return;
        const method = selectedTask.verificationMethod;
        const needsPhoto = ['PHOTO_ONLY', 'PHOTO_TEXT', 'NUMERIC_PHOTO'].includes(method);
        const needsText = ['TEXT_ONLY', 'PHOTO_TEXT'].includes(method);
        const needsNum = selectedTask.actionKind === 'MEASUREMENT' || ['NUMERIC_ONLY', 'NUMERIC_PHOTO'].includes(method);
        if (needsPhoto && !checkInPhoto) { Alert.alert('입력 필요', '인증 사진을 추가해 주세요.'); return; }
        if (needsText && !checkInNote.trim()) { Alert.alert('입력 필요', '오늘 기록을 입력해 주세요.'); return; }
        if (needsNum && (!valueReported.trim() || isNaN(Number(valueReported)))) { Alert.alert('입력 필요', '올바른 측정값을 입력해 주세요.'); return; }
        setCheckingIn(true);
        try {
            const res = await checkInService.checkInWithPhoto(
                selectedTask.taskId, checkInNote, checkInPhoto,
                needsNum ? Number(valueReported) : undefined,
            );
            const sentId = selectedTask.taskId;
            // 서버가 받아 준 것만 완료로 표시한다
            const nextTasks = tasks.map(t => (t.taskId === sentId ? { ...t, status: 'COMPLETED' as TodayTask['status'] } : t));
            setTasks(nextTasks);
            setCheckInVisible(false);
            setSelectedTask(null);
            setResult({
                aiFeedback: res.aiFeedback,
                currentStreak: res.currentStreak,
                distanceEarned: res.distanceEarned,
                expGained: res.expGained,
                isVehicleUpgraded: res.isVehicleUpgraded,
                newVehicleLevel: res.newVehicleLevel,
                newVehicleName: res.newVehicleName,
                remainingTodayTasks: res.remainingTodayTasks,
                paceDown: res.paceDown,
                goalCompletionRate: res.goalCompletionRate,
                actionTitle: res.actionTitle,
                totalExp: res.totalExp,
                checkInId: res.checkInId,
                todayDone: nextTasks.filter(t => t.status === 'COMPLETED').length,
                todayTotal: nextTasks.length,
            });
        } catch (e: any) {
            Alert.alert('알림', e?.response?.data?.message || '체크인 중 오류가 발생했어요');
        } finally {
            setCheckingIn(false);
        }
    };

    // 결과를 닫으면 줄 서 있던 다음 할 일의 입력창을 연다 — 보내는 건 여전히 사용자가 길게 눌러야 한다
    const handleResultClose = () => {
        setResult(null);
        const [next, ...rest] = queue;
        setQueue(rest);
        if (next) openTask(next);
    };

    // 피드백 보기나 '오늘은 여기까지'로 떠나면 줄을 비우고 시트도 닫는다
    const handleResultLeave = () => {
        setResult(null);
        setQueue([]);
        onClose();
    };

    const handleCheckInClose = () => {
        if (checkingIn) return;
        setCheckInVisible(false);
        setSelectedTask(null);
        // 중간에 닫으면 남은 줄도 접는다
        setQueue([]);
    };

    const rise = (i: number) => (reduced ? undefined : FadeInDown.delay(80 + Math.min(i, 8) * 45).springify().damping(18).stiffness(180));

    return (
        <>
            <Sheet visible={visible} onClose={onClose} height={0.72}>
                {() => (
                    <>
                        {/* 감독관이 시트 위로 고개를 내민다 */}
                        <View pointerEvents="none" style={styles.peek}>
                            <Supervisor config={supervisor} size={PEEK} mood="happy" interactive={false} />
                        </View>

                        <View style={styles.header}>
                            <Text style={styles.title}>오늘 어떤 걸 해냈나요?</Text>
                            {tasks.length > 0 && (
                                <Text style={styles.sub}>오늘 {totalDone}/{tasks.length} 완료</Text>
                            )}
                        </View>

                        {tasks.length > 0 && !loadFailed && (
                            <Segment tabs={MODES} active={mode} onChange={setMode} style={styles.segment} />
                        )}

                        {loadingTasks && tasks.length === 0 ? (
                            <SkeletonGroup style={styles.skeleton}>
                                {[0, 1, 2].map(i => (
                                    <View key={i} style={styles.skRow}>
                                        <SkeletonBlock width={26} height={26} radius={13} />
                                        <View style={styles.flex}>
                                            <SkeletonBlock width="62%" height={13} radius={6} />
                                            <SkeletonBlock width="38%" height={10} radius={5} style={styles.mt6} />
                                        </View>
                                    </View>
                                ))}
                            </SkeletonGroup>
                        ) : loadFailed ? (
                            <ErrorState title="할 일을 불러오지 못했어요" onRetry={loadTasks} />
                        ) : tasks.length === 0 ? (
                            <EmptyState
                                compact
                                title="오늘 할 일이 없어요"
                                body="목표를 만들고 레이스를 시작해 보세요."
                            />
                        ) : (
                            <ScrollView style={styles.flex} showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
                                {open.length > 0 ? (
                                    <Animated.View key={mode} entering={reduced ? undefined : FadeInDown.duration(180)} style={styles.sections}>
                                        {sections.map((sct, si) => {
                                            const allOn = sct.rows.every(r => picked.has(r.task.taskId));
                                            return (
                                                <View key={sct.key} style={styles.section}>
                                                    {!!sct.title && (
                                                        <View style={styles.groupHead}>
                                                            <View style={styles.groupIcon}>
                                                                <Ionicons name={sct.icon ?? 'flag'} size={13} color={V4.red} />
                                                            </View>
                                                            <View style={styles.flex}>
                                                                <Text style={styles.groupTitle} numberOfLines={1}>{sct.title}</Text>
                                                                {!!sct.meta && <Text style={styles.groupMeta} numberOfLines={1}>{sct.meta} 완료</Text>}
                                                            </View>
                                                            <Press
                                                                scale={0.94}
                                                                haptic="select"
                                                                hitSlop={8}
                                                                onPress={() => toggleAll(sct.rows)}
                                                                style={[styles.allBtn, allOn && styles.allBtnOn]}
                                                                accessibilityLabel={`${sct.title} ${allOn ? '모두 풀기' : '모두 고르기'}`}
                                                            >
                                                                <Text style={[styles.allText, allOn && styles.allTextOn]}>{allOn ? '모두 풀기' : '모두'}</Text>
                                                            </Press>
                                                        </View>
                                                    )}
                                                    <View style={styles.card}>
                                                        {sct.rows.map((r, i) => {
                                                            const on = picked.has(r.task.taskId);
                                                            return (
                                                                <Animated.View key={r.task.taskId} entering={rise(si * 2 + i)}>
                                                                    <Press
                                                                        scale={0.98}
                                                                        haptic="select"
                                                                        onPress={() => toggle(r.task.taskId)}
                                                                        style={[styles.row, i > 0 && styles.divider]}
                                                                        accessibilityRole="checkbox"
                                                                        accessibilityState={{ checked: on }}
                                                                        accessibilityLabel={`${r.task.title}, ${r.sub}`}
                                                                    >
                                                                        <Mark on={on} />
                                                                        <View style={styles.flex}>
                                                                            <Text style={styles.rowTitle} numberOfLines={1}>{r.task.title}</Text>
                                                                            <Text style={styles.rowSub} numberOfLines={1}>{r.sub}</Text>
                                                                        </View>
                                                                    </Press>
                                                                </Animated.View>
                                                            );
                                                        })}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </Animated.View>
                                ) : (
                                    <EmptyState compact art={['flag']} title="오늘 몫을 다 했어요" body="내일 또 이어 가요." />
                                )}

                                {finished.length > 0 && (
                                    <>
                                        <Text style={styles.doneHead}>끝낸 일 {finished.length}</Text>
                                        <View style={styles.card}>
                                            {finished.map((r, i) => (
                                                <View key={r.task.taskId} style={[styles.row, i > 0 && styles.divider]}>
                                                    <View style={[styles.mark, styles.markDone]}>
                                                        <Ionicons name="checkmark" size={15} color={V4.onRed} />
                                                    </View>
                                                    <View style={styles.flex}>
                                                        <Text style={[styles.rowTitle, styles.rowTitleDone]} numberOfLines={1}>{r.task.title}</Text>
                                                        <Text style={styles.rowSub} numberOfLines={1}>{r.sub}</Text>
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                    </>
                                )}
                            </ScrollView>
                        )}

                        {open.length > 0 && !loadFailed && (
                            <View style={styles.footer}>
                                <Button
                                    label={pickedCount > 0 ? `체크인 ${pickedCount}개` : '해낸 일을 골라 주세요'}
                                    disabled={pickedCount === 0}
                                    onPress={startPicked}
                                />
                            </View>
                        )}
                    </>
                )}
            </Sheet>

            <CheckInModal
                visible={checkInVisible}
                action={selectedTask}
                note={checkInNote}
                setNote={setCheckInNote}
                valueReported={valueReported}
                setValueReported={setValueReported}
                photo={checkInPhoto}
                loading={checkingIn}
                onPhotoPress={handlePhotoPress}
                onSubmit={handleCheckInSubmit}
                onClose={handleCheckInClose}
            />

            <CheckInResultModal
                visible={result !== null}
                {...(result ?? {})}
                onClose={handleResultClose}
                onLeave={handleResultLeave}
            />
        </>
    );
}

/** 둥근 체크 — 고르면 빨갛게 차오른다 */
function Mark({ on }: { on: boolean }) {
    if (!on) return <View style={styles.mark} />;
    return (
        <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={[styles.mark, styles.markOn]}>
            <Ionicons name="checkmark" size={15} color={V4.onRed} />
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    mt6: { marginTop: 6 },

    peek: { position: 'absolute', top: -PEEK * 0.86, left: 0, right: 0, alignItems: 'center' },

    header: { paddingTop: 4, paddingBottom: 12, gap: 4 },
    title: { ...T.title, color: V4.ink },
    sub: { ...T.small, color: V4.ink3 },

    list: { paddingBottom: 16, gap: 10 },
    card: { backgroundColor: V4.surface, borderRadius: R4.card, borderCurve: 'continuous', paddingHorizontal: 16 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 12 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    rowTitleDone: { color: V4.ink3, textDecorationLine: 'line-through' },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 2 },
    mark: {
        width: 26, height: 26, borderRadius: 13,
        borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center',
    },
    markOn: { backgroundColor: V4.red, borderColor: V4.red },
    markDone: { backgroundColor: V4.ink4, borderColor: V4.ink4 },
    doneHead: { ...T.caption, color: V4.ink3, marginTop: 8, marginLeft: 4 },

    skeleton: { gap: 18, paddingTop: 8, paddingHorizontal: 4 },
    skRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },

    footer: { paddingTop: 10 },

    segment: { marginBottom: 12 },
    sections: { gap: 14 },
    section: { gap: 8 },
    groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
    groupIcon: {
        width: 24, height: 24, borderRadius: 8, borderCurve: 'continuous',
        backgroundColor: 'rgba(245,38,74,0.12)', alignItems: 'center', justifyContent: 'center',
    },
    groupTitle: { ...T.bodyB, fontSize: 14, color: V4.ink },
    groupMeta: { ...T.caption, color: V4.ink3 },
    allBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: R4.full, backgroundColor: V4.surface },
    allBtnOn: { backgroundColor: V4.red },
    allText: { ...T.caption, fontWeight: '700', color: V4.ink2 },
    allTextOn: { color: V4.onRed },
});
