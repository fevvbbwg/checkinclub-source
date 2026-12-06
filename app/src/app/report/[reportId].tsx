import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, {
    FadeIn,
    FadeInDown,
    useAnimatedReaction,
    useAnimatedRef,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withSpring,
    withTiming,
    ZoomIn,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useReportDetail } from '@hooks/report/useReportDetail';
import { ProfileSource, ReportContent, ReportDetail, ReportInsight, ReportProfile } from '@/types/report';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import IconButton from '@components/v4/IconButton';
import Press, { haptic } from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import Supervisor from '@components/supervisor/Supervisor';
import type { Mood } from '@components/supervisor/config';
import { Evidence } from '@components/coach/CoachTabs';
import CalendarPlanView, {
    AiCard,
    CheckRow,
    Closing,
    Pair,
    periodKo,
    ReportShell,
    Rise,
    Stat,
    useShell,
    useShown,
} from '@components/ui/report/CalendarPlanView';
import { useSupervisor } from '@/context/SupervisorContext';
import { storage } from '@utils/storage';
import { Ease, R4, S4, Spring, T, V4 } from '@/constants/v4';

const RESULT_LABEL = { COMPLETED: '완주 성공', PARTIAL: '부분 달성', FAILED: '미완주' } as const;
const MEDAL_LABEL: Record<string, string> = { PLATINUM: '플래티넘', GOLD: '금메달', SILVER: '은메달', BRONZE: '동메달', NONE: '없음' };

// 책이 열린 뒤 크로스페이드가 끝날 즈음 아래쪽 장을 붙인다 — 첫 화면을 가볍게
const LATER_MS = 280;

/** 감독관 표정은 결과를 따라간다 — 기록이 부족하면 졸고, 잘 달렸으면 환호한다 */
function moodOf(c: ReportContent): Mood {
    if (!c.enoughData) return 'sleepy';
    if (c.stats.completionRate >= 80) return 'cheer';
    if (c.stats.completionRate >= 50) return 'happy';
    return 'idle';
}

/** 이름 끝 글자에 받침이 있는지 */
function batchim(word: string) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return code >= 0 && code <= 11171 && code % 28 !== 0;
}
const subj = (w: string) => (batchim(w) ? '이' : '가');
const and = (w: string) => (batchim(w) ? '과' : '와');

function useLater() {
    const [later, setLater] = useState(false);
    useEffect(() => {
        const t = setTimeout(() => setLater(true), LATER_MS);
        return () => clearTimeout(t);
    }, []);
    return later;
}

/* ───────── 작은 조각 ───────── */

/** 장 머리 — 빨간 번호와 제목, 그 아래 한 줄 */
function SecHead({ no, title, sub }: { no: number; title: string; sub?: string }) {
    return (
        <View style={styles.secHead}>
            <Text style={styles.secNo}>{String(no).padStart(2, '0')}</Text>
            <Text style={styles.secTitle}>{title}</Text>
            {!!sub && <Text style={styles.secSub}>{sub}</Text>}
        </View>
    );
}

let gradSeq = 0;

/** 큰 퍼센트 — 빨강에서 산호로 번지는 글자 */
function GradNum({ value, label }: { value: number; label: string }) {
    const id = React.useMemo(() => `rpnum${gradSeq++}`, []);
    return (
        <Animated.View entering={ZoomIn.delay(80).springify().damping(14)} style={styles.hero}>
            <Svg width="100%" height={66} accessibilityLabel={`${label} ${value}퍼센트`}>
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.2">
                        <Stop offset="0" stopColor={V4.redDeep} />
                        <Stop offset="0.55" stopColor={V4.red} />
                        <Stop offset="1" stopColor={V4.coral} />
                    </LinearGradient>
                </Defs>
                <SvgText
                    x="50%"
                    y={56}
                    textAnchor="middle"
                    fontFamily="WantedSans-Bold"
                    fontSize={58}
                    letterSpacing={-3}
                    fill={`url(#${id})`}
                >
                    {`${value}%`}
                </SvgText>
            </Svg>
            <Text style={styles.heroLabel}>{label}</Text>
        </Animated.View>
    );
}

/** 강점 · 약점 한 덩이. 근거 숫자는 항상 같이 — AI 문장이 근거 없이 떠다니지 않게 */
function Items({ items, source }: { items: ReportInsight[]; source: string }) {
    return (
        <>
            {items.map((it, i) => (
                <View key={`${it.title}-${i}`} style={[styles.item, i > 0 && styles.divider]}>
                    <Text style={styles.itemTitle}>{it.title}</Text>
                    {!!it.detail && <Text style={styles.itemDetail}>{it.detail}</Text>}
                    {!!it.evidence && <Evidence text={it.evidence} source={source} />}
                </View>
            ))}
        </>
    );
}

function InsightCard({ label, tone, items, empty, source = '체크인' }: {
    label: string;
    tone: 'good' | 'bad';
    items: ReportInsight[];
    empty: string;
    source?: string;
}) {
    return (
        <Card padding={18}>
            <Text style={[styles.nm, { color: tone === 'good' ? V4.ok : V4.red }]}>{label}</Text>
            {items.length === 0 ? <Text style={styles.muted}>{empty}</Text> : <Items items={items} source={source} />}
        </Card>
    );
}

/** 세로 막대 — 장이 나타날 때 바닥에서 자라 오른다. 칸마다 조금씩 늦게 */
function GrowBar({ percent, index }: { percent: number; index: number }) {
    const shown = useShown();
    const g = useSharedValue(0);
    useEffect(() => {
        g.value = withDelay(120 + index * 60, withSpring(1, Spring.bouncy));
    }, [g, index]);
    const anim = useAnimatedStyle(() => {
        const s = shown ? Math.min(shown.value, 1) : 1;
        return { height: `${Math.max(0, percent * g.value * s)}%` };
    });
    return <Animated.View style={[styles.vbFill, anim]} />;
}

/** 가로 막대 — 왼쪽에서 밀려 나온다 */
function SlideBar({ percent, index = 0, muted }: { percent: number; index?: number; muted?: boolean }) {
    const shown = useShown();
    const w = useSharedValue(0);
    useEffect(() => {
        w.value = withDelay(160 + index * 70, withTiming(1, { duration: 750, easing: Ease.out }));
    }, [w, index]);
    const anim = useAnimatedStyle(() => {
        const s = shown ? Math.min(shown.value, 1) : 1;
        return { width: `${Math.max(0, Math.min(100, percent)) * w.value * s}%` };
    });
    return (
        <View style={styles.track}>
            <Animated.View style={[styles.trackFill, muted && { backgroundColor: V4.ink4 }, anim]} />
        </View>
    );
}

/** 요일 막대 아래 한 줄 — 규칙으로 고른 가장 높은 날과 가장 낮은 날 */
function dayHint(c: ReportContent) {
    const days = c.dayRates.filter((d) => d.total >= 2);
    if (days.length < 2) return null;
    const best = days.reduce((a, b) => (b.rate > a.rate ? b : a));
    const worst = days.reduce((a, b) => (b.rate < a.rate ? b : a));
    if (best.rate === worst.rate) return `할 일이 있던 날은 모두 ${best.rate}%였어요`;
    return best.rate === 100
        ? `${best.day}요일은 다 끝냈는데 ${worst.day}요일은 ${worst.rate}%예요`
        : `${best.day}요일이 ${best.rate}%로 가장 높고, ${worst.day}요일은 ${worst.rate}%예요`;
}

function bandHint(c: ReportContent) {
    const sorted = [...c.timeBands].filter((b) => b.count > 0).sort((a, b) => b.count - a.count);
    if (sorted.length === 0) return null;
    const [a, b] = sorted;
    if (b && b.count >= a.count * 0.7) return `체크인이 ${a.label}${and(a.label)} ${b.label}에 몰렸어요`;
    return `체크인이 ${a.label}에 가장 많았어요`;
}

function Hint({ text }: { text: string | null }) {
    if (!text) return null;
    return <Text style={styles.hint}>{text}</Text>;
}

/** 요일별 달성률 · 시간대별 체크인 */
function Pattern({ c }: { c: ReportContent }) {
    const bandMax = Math.max(...c.timeBands.map((b) => b.count), 0);
    return (
        <>
            <Card padding={18}>
                <View style={styles.cardTitle}>
                    <Ionicons name="calendar-outline" size={16} color={V4.ink2} />
                    <Text style={styles.cardTitleText}>요일별 달성률</Text>
                </View>
                <View style={styles.vb}>
                    {c.dayRates.map((d, i) => (
                        <View
                            key={d.day}
                            style={styles.vbCol}
                            accessibilityLabel={`${d.day}요일 할 일 ${d.total}개, 달성 ${d.rate}퍼센트`}
                        >
                            <Text style={[styles.vbRate, d.total === 0 && { color: V4.ink4 }]}>{d.total ? `${d.rate}%` : ''}</Text>
                            <View style={styles.vbTrack}>
                                {d.total > 0 ? <GrowBar percent={Math.max(3, d.rate)} index={i} /> : <View style={styles.vbStub} />}
                            </View>
                            <Text style={styles.vbDay}>{d.day}</Text>
                            <Text style={styles.vbCount}>{d.total ? `${d.total}개` : '–'}</Text>
                        </View>
                    ))}
                </View>
                <Hint text={dayHint(c)} />
            </Card>

            <Card padding={18}>
                <View style={styles.cardTitle}>
                    <Ionicons name="time-outline" size={16} color={V4.ink2} />
                    <Text style={styles.cardTitleText}>시간대별 체크인</Text>
                </View>
                {bandMax === 0 ? (
                    <Text style={styles.muted}>아직 체크인 시각 기록이 없어요</Text>
                ) : (
                    <View style={styles.hb}>
                        {c.timeBands.map((b, i) => (
                            <View key={b.key}>
                                <View style={styles.hbRow}>
                                    <Text style={styles.hbLabel} numberOfLines={1}>
                                        {b.label} <Text style={styles.hbRange}>{b.range}</Text>
                                    </Text>
                                    <Text style={styles.hbCount}>{b.count}건</Text>
                                </View>
                                <SlideBar percent={(b.count / bandMax) * 100} index={i} muted={b.count === 0} />
                            </View>
                        ))}
                    </View>
                )}
                <Hint text={bandHint(c)} />
            </Card>
        </>
    );
}

/** 미션 — 리포트마다 체크를 따로 기억한다 */
function Missions({ reportId, missions, title }: { reportId: number; missions: string[]; title: string }) {
    const key = `report.missions.${reportId}`;
    const [done, setDone] = useState<boolean[]>(missions.map(() => false));

    useEffect(() => {
        storage.getItem(key).then((v) => {
            if (!v) return;
            try {
                const saved = JSON.parse(v) as boolean[];
                setDone(missions.map((_, i) => !!saved[i]));
            } catch {
                // 망가진 값이면 처음부터
            }
        });
    }, [key, missions]);

    const toggle = (i: number) => {
        const next = done.map((d, j) => (j === i ? !d : d));
        haptic(next[i] ? (next.every(Boolean) ? 'success' : 'medium') : 'select');
        setDone(next);
        storage.setItem(key, JSON.stringify(next)).catch(() => {});
    };

    const count = done.filter(Boolean).length;

    return (
        <Card padding={18}>
            <View style={styles.missionHead}>
                <View style={styles.cardTitleRow}>
                    <Ionicons name="flag-outline" size={16} color={V4.ink2} />
                    <Text style={styles.cardTitleText}>{title}</Text>
                </View>
                <Text style={styles.missionCount}>{count} / {missions.length}</Text>
            </View>
            <Progress percent={missions.length ? (count / missions.length) * 100 : 0} height={7} style={styles.missionBar} />
            {missions.map((m, i) => (
                <CheckRow key={i} first={i === 0} text={m} done={done[i]} onToggle={() => toggle(i)} />
            ))}
        </Card>
    );
}

const SOURCE_SHORT: Record<ProfileSource, string> = { '설문': '설문', '캘린더': '캘린더', '체크인 기록': '체크인' };

/** 나라는 사람 — 말한 것(설문) · 비어 있는 것(캘린더) · 실제로 한 것(체크인) */
function Person({ p }: { p: ReportProfile }) {
    return (
        <>
            {p.traits.length > 0 && (
                <Card padding={18}>
                    {p.traits.map((t, i) => (
                        <View key={t.label} style={[styles.trait, i > 0 && styles.traitGap]}>
                            <Text style={styles.traitLabel}>{t.label}</Text>
                            <Text style={styles.traitValue} numberOfLines={2}>{t.value}</Text>
                            <Text style={styles.traitSource}>{SOURCE_SHORT[t.source] ?? t.source}</Text>
                        </View>
                    ))}
                </Card>
            )}

            {p.tendencies.length > 0 && (
                <Card padding={18}>
                    <View style={styles.cardTitle}>
                        <Ionicons name="sparkles-outline" size={16} color={V4.ink2} />
                        <Text style={styles.cardTitleText}>이런 경향이 보여요</Text>
                    </View>
                    <Items items={p.tendencies} source={p.surveyDone ? '설문 · 체크인' : '체크인'} />
                </Card>
            )}

            {p.freeWindows.length > 0 ? (
                <Card padding={18}>
                    <View style={styles.cardTitle}>
                        <Ionicons name="cafe-outline" size={16} color={V4.ink2} />
                        <Text style={styles.cardTitleText}>여유 있는 시간</Text>
                    </View>
                    {p.freeWindows.map((w, i) => (
                        <View key={`${w.day}-${w.time}-${i}`} style={[styles.window, i > 0 && styles.divider]}>
                            <View style={[styles.windowDay, i === 0 && styles.windowDayOn]}>
                                <Text style={[styles.windowDayText, i === 0 && { color: V4.onRed }]}>{w.day}</Text>
                            </View>
                            <View style={styles.flex}>
                                <Text style={styles.windowTime}>{w.time}</Text>
                                {!!w.note && <Text style={styles.windowNote}>{w.note}</Text>}
                            </View>
                            <Text style={styles.traitSource}>{SOURCE_SHORT[w.source] ?? w.source}</Text>
                        </View>
                    ))}
                    {p.busyPercent != null && (
                        <View style={[styles.busy, styles.divider]}>
                            <Text style={styles.busyLabel}>이번 주 일정 밀도</Text>
                            <View style={styles.flex}><SlideBar percent={p.busyPercent} /></View>
                            <Text style={styles.busyValue}>{p.busyPercent}%</Text>
                        </View>
                    )}
                </Card>
            ) : (
                <Card padding={16} onPress={p.calendarConnected ? undefined : () => router.push('/profile/calendar-settings' as any)}>
                    <View style={styles.linkRow}>
                        <View style={styles.linkIcon}>
                            <Ionicons name="calendar-outline" size={18} color={V4.red} />
                        </View>
                        <View style={styles.flex}>
                            <Text style={styles.linkTitle}>빈 시간 분석</Text>
                            <Text style={styles.linkSub}>
                                {p.calendarConnected
                                    ? '체크인이 더 쌓이면 실제로 움직이는 시간을 찾아 드릴게요'
                                    : '캘린더를 연결하면 빈 시간까지 봐요'}
                            </Text>
                        </View>
                        {!p.calendarConnected && <Text style={styles.linkAction}>연결</Text>}
                    </View>
                </Card>
            )}
        </>
    );
}

/** 기록이 부족할 때 — 몇 개로 사람을 단정하지 않는다 */
function WarmUp({ total }: { total: number }) {
    return (
        <Card padding={18}>
            <View style={styles.cardTitle}>
                <Ionicons name="hourglass-outline" size={16} color={V4.red} />
                <Text style={styles.cardTitleText}>유형 판정까지 할 일 {total} / 5개</Text>
            </View>
            <Progress percent={Math.min(100, (total / 5) * 100)} height={8} delay={200} />
            <Text style={[styles.muted, styles.warmText]}>
                기록 몇 개로 사람을 단정하지 않으려고 해요. 할 일이 5개 이상 쌓이면 패턴 · 강약점 · 처방까지 보여 드릴게요.
            </Text>
        </Card>
    );
}

/* ───────── 목차 ───────── */

type TocItem = { key: string; label: string };

/** 위에 붙어 따라오는 목차. 누르면 그 장으로 가고, 지금 읽는 장이 먹색으로 바뀐다 */
function Toc({ items, ys, anchor, onJump }: {
    items: TocItem[];
    ys: React.MutableRefObject<Record<string, number>>;
    anchor: number;
    onJump: (key: string) => void;
}) {
    const shell = useShell();
    const [active, setActive] = useState(0);
    const offsets = useSharedValue<number[]>([]);
    const row = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const chipX = useRef<number[]>([]);

    // 장 위치가 늦게 잡히므로 목록이 바뀔 때마다 다시 읽는다
    useEffect(() => {
        const t = setInterval(() => {
            offsets.value = items.map((it) => ys.current[it.key] ?? 1e9);
        }, 400);
        return () => clearInterval(t);
    }, [items, ys, offsets]);

    const top = shell?.top ?? 0;
    useAnimatedReaction(
        () => {
            const y = shell ? shell.y.value : 0;
            const o = offsets.value;
            let i = 0;
            for (let k = 0; k < o.length; k += 1) {
                if (o[k] - top - TOC_H - 24 <= y) i = k;
            }
            return i;
        },
        (i, prev) => {
            if (i !== prev) scheduleOnRN(setActive, i);
        },
    );

    useEffect(() => {
        const x = chipX.current[active];
        if (x != null) row.current?.scrollTo({ x: Math.max(0, x - 40), animated: true });
    }, [active]);

    const pos = useAnimatedStyle(() => {
        const y = shell ? shell.y.value : 0;
        return {
            opacity: anchor > 0 ? 1 : 0,
            transform: [{ translateY: Math.max(top, anchor - y) }],
        };
    });

    return (
        <Animated.View style={[styles.toc, pos]} pointerEvents={anchor > 0 ? 'box-none' : 'none'}>
            <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tocRow}>
                {items.map((it, i) => (
                    <Press
                        key={it.key}
                        scale={0.92}
                        haptic="select"
                        onPress={() => onJump(it.key)}
                        onLayout={(e: LayoutChangeEvent) => { chipX.current[i] = e.nativeEvent.layout.x; }}
                        style={[styles.tocChip, i === active && styles.tocChipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: i === active }}
                    >
                        <Text style={[styles.tocText, i === active && styles.tocTextOn]}>{it.label}</Text>
                    </Press>
                ))}
            </ScrollView>
        </Animated.View>
    );
}

const TOC_H = 44;

/* ───────── 화면 ───────── */

export default function ReportDetailScreen() {
    const { reportId } = useLocalSearchParams<{ reportId: string }>();
    const { detail, loading, togglePin } = useReportDetail(Number(reportId));

    if (loading || !detail) {
        return (
            <ReportShell barTitle="퍼스널 리포트" barTitleFixed>
                <View style={styles.center}>
                    {loading ? (
                        <ActivityIndicator color={V4.red} />
                    ) : (
                        <>
                            <Ionicons name="alert-circle-outline" size={32} color={V4.ink4} />
                            <Text style={styles.muted}>리포트를 불러오지 못했어요</Text>
                        </>
                    )}
                </View>
            </ReportShell>
        );
    }

    if (detail.summary.type === 'CALENDAR' && detail.content.plan) return <CalendarPlanView detail={detail} togglePin={togglePin} />;
    if (detail.content.race) return <RaceReport detail={detail} togglePin={togglePin} />;
    return <WeeklyReport detail={detail} togglePin={togglePin} />;
}

// 서버(ReportNudge)와 같은 표: 체크인이 가장 많았던 시간대에 이 시각 알림을 보낸다
const BAND_HOUR: Record<string, number> = { dawn: 7, morning: 9, afternoon: 14, evening: 19, night: 21 };

/** 처방 카드 아래 — 이 리포트로 언제 알림이 오는지. 기록이 모자라면 그리지 않는다 */
function ReminderNote({ content }: { content: ReportContent }) {
    if (!content.enoughData) return null;
    // 체크인 3번 미만이면 서버도 시간대를 정하지 않는다
    if (content.timeBands.reduce((sum, b) => sum + b.count, 0) < 3) return null;
    const top = [...content.timeBands].filter((b) => b.count > 0).sort((a, b) => b.count - a.count)[0];
    const hour = top ? BAND_HOUR[top.key] : undefined;
    if (!top || hour == null) return null;
    const when = hour < 12 ? `오전 ${hour}시` : `오후 ${hour === 12 ? 12 : hour - 12}시`;
    return (
        <Press
            scale={0.98}
            onPress={() => router.push('/profile/notification-settings' as any)}
            style={styles.reminder}
            accessibilityRole="button"
        >
            <Ionicons name="alarm-outline" size={18} color={V4.red} />
            <View style={{ flex: 1 }}>
                <Text style={styles.reminderTitle}>매일 {when}, 체크인 알림을 보내요</Text>
                <Text style={styles.reminderSub}>
                    {top.label}({top.range})에 가장 잘 됐어요. 남은 체크인이 있을 때만, 약한 요일엔 하나만 하자고 알려요
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={V4.ink3} />
        </Press>
    );
}

/** AI 가 문장을 쓴 리포트에만 있다. 체키가 쓴 근거를 보고 틀린 걸 고치는 화면으로 간다 */
function EvidenceLink({ eventId }: { eventId?: number | null }) {
    if (eventId == null) return null;
    return (
        <Press
            scale={0.96}
            onPress={() => router.push(`/coach/answer/${eventId}` as any)}
            style={styles.evidenceLink}
            accessibilityRole="link"
        >
            <Text style={styles.linkText}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
        </Press>
    );
}

function PinButton({ pinned, onPress }: { pinned: boolean; onPress: () => void }) {
    return (
        <IconButton
            icon={pinned ? 'pin' : 'pin-outline'}
            color={pinned ? V4.red : V4.ink}
            haptic="select"
            onPress={onPress}
        />
    );
}

/** 주간 리포트 전문 — 목차와 여덟 개의 장 */
function WeeklyReport({ detail, togglePin }: { detail: ReportDetail; togglePin: () => void }) {
    const { supervisor } = useSupervisor();
    const { summary: s, content: c } = detail;
    const st = c.stats;
    const later = useLater();
    const scrollRef = useAnimatedRef<Animated.ScrollView>();
    const barTop = useSafeAreaInsets().top + 52;
    const ys = useRef<Record<string, number>>({});
    const [anchor, setAnchor] = useState(0);
    const delta = st.prevCompletionRate == null ? null : st.completionRate - st.prevCompletionRate;
    const full = c.enoughData;
    const period = periodKo(s.periodStart, s.periodEnd);

    const toc: TocItem[] = [
        { key: 'sum', label: '결론' },
        { key: 'num', label: '숫자' },
        ...(full ? [{ key: 'pat', label: '패턴' }, { key: 'sw', label: '강약점' }] : []),
        ...(c.profile ? [{ key: 'me', label: '나' }] : []),
        ...(full && c.goalFits.length > 0 ? [{ key: 'goal', label: '목표' }] : []),
        ...(full ? [{ key: 'rx', label: '처방' }] : []),
        { key: 'src', label: '근거' },
    ];
    const no = (key: string) => toc.findIndex((t) => t.key === key) + 1;
    const at = (key: string) => (y: number) => { ys.current[key] = y; };

    const jump = useCallback((key: string) => {
        const y = ys.current[key];
        if (y == null) return;
        scrollRef.current?.scrollTo({ y: Math.max(0, y - barTop - TOC_H - 8), animated: true });
    }, [scrollRef, barTop]);

    const share = () => {
        Share.share({ message: `${s.title}\n${c.headline}\n할 일 달성률 ${s.completionRate}%` }).catch(() => {});
    };

    const deltaText = delta == null ? '비교할 기록 없음' : delta === 0 ? '같아요' : `${Math.abs(delta)}% ${delta > 0 ? '상승' : '하락'}`;

    return (
        <ReportShell
            barTitle={s.title}
            scrollRef={scrollRef}
            right={<PinButton pinned={s.pinned} onPress={togglePin} />}
            overlay={<Toc items={toc} ys={ys} anchor={anchor} onJump={jump} />}
        >
            <View style={styles.head}>
                <Animated.View entering={ZoomIn.delay(60).springify().damping(12)}>
                    <Supervisor config={supervisor} size={52} mood={moodOf(c)} glow={full ? 0.6 : 0.2} />
                </Animated.View>
                <Text style={styles.eyebrow}>주간 리포트 · {period}</Text>
                <Text style={styles.display}>{c.headline || s.title}</Text>
            </View>

            {/* 목차가 처음 놓이는 자리 */}
            <View style={styles.tocSpace} onLayout={(e) => setAnchor(e.nativeEvent.layout.y)} />

            <Rise onY={at('sum')} style={styles.block}>
                <SecHead no={no('sum')} title="결론" />
                <Card padding={18} style={styles.gap8}>
                    <Text style={styles.nm}>
                        {supervisor.name}{subj(supervisor.name)} 본 나 · {c.persona.name}
                    </Text>
                    {!!c.persona.tagline && <Text style={styles.big}>{c.persona.tagline}</Text>}
                    {!!c.persona.description && <Text style={styles.body}>{c.persona.description}</Text>}
                    {c.persona.traits.length > 0 && (
                        <View style={styles.chips}>
                            {c.persona.traits.map((t, i) => (
                                <Animated.View key={t} entering={FadeIn.delay(200 + i * 70)} style={styles.chip}>
                                    <Text style={styles.chipText}>{t}</Text>
                                </Animated.View>
                            ))}
                        </View>
                    )}
                    <Evidence
                        text={full
                            ? `기록 ${st.activeDays}일 · 체크인 ${st.checkinCount}건으로 분석했어요`
                            : `기록 ${st.activeDays}일 · 체크인 ${st.checkinCount}건이라 참고용으로 봐 주세요`}
                        source="근거 수준"
                    />
                </Card>
                {!full && <WarmUp total={st.totalTasks} />}
            </Rise>

            <Rise onY={at('num')} style={styles.block}>
                <SecHead no={no('num')} title="숫자로 보면" />
                <Card padding={18} style={styles.gap8}>
                    <GradNum value={s.completionRate} label="할 일 달성률" />
                    <Progress percent={Math.min(s.completionRate, 100)} height={8} delay={260} style={styles.heroBar} />
                    <View style={styles.stats}>
                        <Stat value={`${st.totalTasks}개`} label="전체 할 일" />
                        <Stat value={`${st.completedTasks}개`} label="완료" />
                        <Stat value={`${st.missedTasks}개`} label="놓침" />
                    </View>
                    <View style={styles.stats}>
                        <Stat value={`${st.skippedTasks}개`} label="건너뜀" />
                        <Stat value={`${st.checkinCount}건`} label="체크인" />
                        <Stat value={`${st.lateCount}건`} label="지각" />
                    </View>
                    <View style={styles.stats}>
                        <Stat value={`${st.activeDays}/${st.periodDays}일`} label="움직인 날" />
                        <Stat value={`${st.longestStreak}일`} label="최장 연속" />
                    </View>
                    <View style={styles.pairs}>
                        <Pair k="지난 리포트 대비" v={deltaText} />
                        <Pair k="난이도 응답" v={`어려움 ${st.tooHard} · 적당 ${st.justRight} · 쉬움 ${st.tooEasy}`} />
                    </View>
                </Card>
            </Rise>

            {later && (
                <>
                    {full && (
                        <Rise onY={at('pat')} style={styles.block}>
                            <SecHead no={no('pat')} title="패턴" sub="언제 잘 됐고 언제 막혔는지" />
                            <Pattern c={c} />
                        </Rise>
                    )}

                    {full && (
                        <Rise onY={at('sw')} style={styles.block}>
                            <SecHead no={no('sw')} title="강점과 약점" />
                            <InsightCard label="강점" tone="good" items={c.strengths} empty="다음 리포트에서 강점을 찾아볼게요" />
                            <InsightCard label="약점" tone="bad" items={c.weaknesses} empty="이번엔 뚜렷한 약점이 보이지 않아요" />
                        </Rise>
                    )}

                    {!!c.profile && (
                        <Rise onY={at('me')} style={styles.block}>
                            <SecHead no={no('me')} title="나라는 사람" sub={c.profile.summary} />
                            <Person p={c.profile} />
                        </Rise>
                    )}

                    {full && c.goalFits.length > 0 && (
                        <Rise onY={at('goal')} style={styles.block}>
                            <SecHead no={no('goal')} title="목표별 진단" sub={c.fitSummary || undefined} />
                            <Card padding={18} style={styles.gap14}>
                                {c.goalFits.map((g, i) => (
                                    <View key={g.goalId} style={styles.goal}>
                                        <View style={styles.goalRow}>
                                            <Text style={styles.goalTitle} numberOfLines={1}>{g.title}</Text>
                                            <Text style={styles.goalRate}>{g.rate}% · {g.total}개</Text>
                                        </View>
                                        <SlideBar percent={g.rate} index={i} />
                                        <Text style={styles.goalType}>{g.typeLabel}</Text>
                                    </View>
                                ))}
                            </Card>
                        </Rise>
                    )}

                    {full && (
                        <Rise onY={at('rx')} style={styles.block}>
                            <SecHead no={no('rx')} title="처방" />
                            <AiCard label={c.aiGenerated ? 'AI 처방' : '처방'}>
                                <Text style={styles.big}>{c.prescription.title}</Text>
                                {!!c.prescription.detail && <Text style={styles.body}>{c.prescription.detail}</Text>}
                                {!!c.prescription.frequency && (
                                    <View style={styles.ft}>
                                        <View style={styles.ftBox}>
                                            <Text style={styles.ftLabel}>지금</Text>
                                            <Text style={styles.ftValue}>
                                                {st.periodDays === 7 ? `주 ${st.totalTasks}개` : `${st.periodDays}일 ${st.totalTasks}개`}
                                            </Text>
                                        </View>
                                        <Ionicons name="arrow-forward" size={14} color={V4.ink3} />
                                        <View style={styles.ftBox}>
                                            <Text style={styles.ftLabel}>제안</Text>
                                            <Text style={styles.ftValue}>{c.prescription.frequency}</Text>
                                        </View>
                                    </View>
                                )}
                                <View>
                                    {!!c.prescription.timeSlot && <Pair wide k="시간대" v={c.prescription.timeSlot} />}
                                    {c.prescription.focusDays.length > 0 && (
                                        <Pair wide k="잘 되는 날" v={c.prescription.focusDays.join(' · ')} />
                                    )}
                                </View>
                                <ReminderNote content={c} />
                            </AiCard>
                            {c.missions.length > 0 && <Missions reportId={s.reportId} missions={c.missions} title="다음 주 미션" />}
                            <Closing text={c.closing} />
                            <Button
                                label="감독관과 조정하기"
                                icon="chatbubble-ellipses-outline"
                                onPress={() => router.push({
                                    pathname: '/aiChat/AIChattingScreen',
                                    params: { draft: `'${c.prescription.title}' 처방을 내 일정에 맞게 조정하고 싶어요` },
                                } as any)}
                            />
                            <Button
                                label="처방대로 새 목표 설계하기"
                                variant="secondary"
                                onPress={() => router.push('/goal/create/CreateGoalScreen' as any)}
                            />
                        </Rise>
                    )}

                    {!full && <Closing text={c.closing} />}

                    <Rise onY={at('src')} style={styles.block}>
                        <SecHead no={no('src')} title="이 리포트의 근거" />
                        <Card padding={18} style={styles.pairs}>
                            <Pair k="기간" v={period} />
                            <Pair k="체크인 기록" v={`${st.checkinCount}건 · ${st.activeDays}일`} />
                            {!!c.profile && <Pair k="설문" v={c.profile.surveyDone ? '완료' : '안 함'} />}
                            {!!c.profile && <Pair k="캘린더" v={c.profile.calendarConnected ? '바쁜 시간만' : '연결 안 됨'} />}
                            <Pair k="문장" v={c.aiGenerated ? 'AI 작성' : '규칙 작성'} />
                            <Pair k="숫자" v="규칙 계산" />
                        </Card>
                        <EvidenceLink eventId={detail.eventId} />
                        <View style={styles.two}>
                            <Button
                                label={s.pinned ? '고정 해제' : '고정'}
                                icon={s.pinned ? 'pin' : 'pin-outline'}
                                variant="secondary"
                                onPress={togglePin}
                                style={styles.flex}
                            />
                            <Button label="공유하기" icon="share-outline" variant="secondary" onPress={share} style={styles.flex15} />
                        </View>
                    </Rise>
                </>
            )}
        </ReportShell>
    );
}

let skySeq = 0;

/** 완주 리포트 머리 — 빨강 · 산호 · 보라가 번지는 노을 */
function DuskSky() {
    const id = React.useMemo(() => `rpsky${skySeq++}`, []);
    return (
        <View style={[StyleSheet.absoluteFill, styles.sky]} pointerEvents="none">
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={V4.red} />
                        <Stop offset="1" stopColor="#C64BC9" />
                    </LinearGradient>
                    <RadialGradient id={`${id}a`} cx="15%" cy="5%" rx="75%" ry="65%">
                        <Stop offset="0" stopColor="#FF4D6D" stopOpacity={1} />
                        <Stop offset="1" stopColor="#FF4D6D" stopOpacity={0} />
                    </RadialGradient>
                    <RadialGradient id={`${id}c`} cx="95%" cy="20%" rx="60%" ry="60%">
                        <Stop offset="0" stopColor={V4.coral} stopOpacity={1} />
                        <Stop offset="1" stopColor={V4.coral} stopOpacity={0} />
                    </RadialGradient>
                    <RadialGradient id={`${id}d`} cx="60%" cy="95%" rx="80%" ry="70%">
                        <Stop offset="0" stopColor="#9B6BFF" stopOpacity={1} />
                        <Stop offset="1" stopColor="#9B6BFF" stopOpacity={0} />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${id}b)`} />
                <Rect width="100%" height="100%" fill={`url(#${id}d)`} />
                <Rect width="100%" height="100%" fill={`url(#${id}a)`} />
                <Rect width="100%" height="100%" fill={`url(#${id}c)`} />
            </Svg>
        </View>
    );
}

/** 완주 리포트 전문 — 노을 머리 위에 결과 카드가 겹쳐 올라온다 */
function RaceReport({ detail, togglePin }: { detail: ReportDetail; togglePin: () => void }) {
    const { summary: s, content: c } = detail;
    const race = c.race!;
    const st = c.stats;
    const later = useLater();
    const period = periodKo(s.periodStart, s.periodEnd);
    const medal = race.medal ? MEDAL_LABEL[race.medal] ?? race.medal : '없음';

    return (
        <ReportShell aura={false} barTitle={s.title} right={<PinButton pinned={s.pinned} onPress={togglePin} />}>
            <RaceHead eyebrow={`Race report · ${RESULT_LABEL[race.resultStatus]}`} title={c.headline || s.title} sub={`${race.goalTitle} · ${period}`} />

            <Animated.View entering={FadeInDown.delay(80).springify().damping(18)} style={styles.up}>
                <Card padding={18} style={styles.gap8}>
                    <GradNum value={s.completionRate} label="최종 달성률" />
                    <View style={styles.stats}>
                        <Stat value={`${st.totalTasks}개`} label="전체" />
                        <Stat value={`${st.completedTasks}개`} label="완료" />
                        <Stat value={`${st.missedTasks}개`} label="놓침" />
                    </View>
                    <View style={styles.pairs}>
                        <Pair k="유형" v={race.goalType} />
                        <Pair k="메달" v={medal} />
                        <Pair k="AI 재설계" v={`${race.aiRedesignCount}회`} />
                    </View>
                </Card>
            </Animated.View>

            {later && (
                c.enoughData ? (
                    <>
                        <Rise>
                            <InsightCard label="강점" tone="good" items={c.strengths} empty="다음 레이스에서 강점을 찾아볼게요" />
                        </Rise>
                        <Rise>
                            <InsightCard label="막힌 지점" tone="bad" items={c.weaknesses} empty="뚜렷하게 막힌 지점은 없었어요" />
                        </Rise>
                        <Rise style={styles.block}>
                            <Pattern c={c} />
                        </Rise>
                        <Rise>
                            <AiCard label="다음 레이스 처방">
                                <Text style={styles.big}>{c.prescription.title}</Text>
                                {!!c.prescription.detail && <Text style={styles.body}>{c.prescription.detail}</Text>}
                                <View>
                                    {!!c.prescription.frequency && <Pair wide k="빈도" v={c.prescription.frequency} />}
                                    {!!c.prescription.timeSlot && <Pair wide k="시간대" v={c.prescription.timeSlot} />}
                                    {c.prescription.focusDays.length > 0 && (
                                        <Pair wide k="잘 되는 날" v={c.prescription.focusDays.join(' · ')} />
                                    )}
                                </View>
                            </AiCard>
                        </Rise>
                        {c.missions.length > 0 && (
                            <Rise>
                                <Missions reportId={s.reportId} missions={c.missions} title="다음 레이스 미션" />
                            </Rise>
                        )}
                        <Rise style={styles.block}>
                            <Closing text={c.closing} />
                            <EvidenceLink eventId={detail.eventId} />
                            <Button
                                label="다음 레이스 준비하기"
                                icon="arrow-forward"
                                onPress={() => router.push('/goal/create/CreateGoalScreen' as any)}
                            />
                        </Rise>
                    </>
                ) : (
                    <Rise style={styles.block}>
                        <WarmUp total={st.totalTasks} />
                        <Closing text={c.closing} />
                    </Rise>
                )
            )}
        </ReportShell>
    );
}

function RaceHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
    const shell = useShell();
    const top = shell?.top ?? 0;
    const h = top + 200;
    return (
        <View style={[styles.raceHead, { marginTop: -top, paddingTop: top + 14, minHeight: h }]}>
            <DuskSky />
            <Text style={styles.raceEyebrow}>{eyebrow}</Text>
            <Text style={styles.raceTitle}>{title}</Text>
            <Text style={styles.raceSub}>{sub}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
    linkText: { ...T.small, color: V4.ink2, textDecorationLine: 'underline' },
    flex: { flex: 1 },
    flex15: { flex: 1.5 },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 10 },
    muted: { ...T.body, color: V4.ink3 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    block: { gap: 12 },
    gap8: { gap: 10 },
    gap14: { gap: 14 },

    head: { paddingHorizontal: 4, paddingTop: 4, gap: 8 },
    eyebrow: { ...T.bodyB, fontSize: 13, color: V4.ink2, marginTop: 4 },
    display: { ...T.hero, fontSize: 27, lineHeight: 35, letterSpacing: -1.1, color: V4.ink },

    tocSpace: { height: TOC_H },
    toc: { position: 'absolute', left: 0, right: 0, top: 0, height: TOC_H },
    tocRow: { paddingHorizontal: 16, gap: 6, alignItems: 'center', height: TOC_H },
    tocChip: {
        backgroundColor: V4.bg, borderRadius: R4.full, borderCurve: 'continuous',
        paddingHorizontal: 13, paddingVertical: 7, ...S4.card,
    },
    tocChipOn: { backgroundColor: V4.ink },
    tocText: { ...T.caption, fontSize: 12.5, color: V4.ink },
    tocTextOn: { color: V4.bg },

    secHead: { paddingHorizontal: 4, marginTop: 14, gap: 2 },
    secNo: { ...T.caption, fontSize: 12, color: V4.red, fontVariant: ['tabular-nums'] },
    secTitle: { ...T.title, fontSize: 20, lineHeight: 27, color: V4.ink },
    secSub: { ...T.body, color: V4.ink2, marginTop: 4 },

    nm: { ...T.caption, fontSize: 12, color: V4.red },
    reminder: {
        flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12,
        paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(245,38,74,0.08)',
    },
    reminderTitle: { ...T.bodyB, fontSize: 14, color: V4.ink },
    reminderSub: { ...T.small, color: V4.ink2, marginTop: 2, lineHeight: 17 },
    big: { ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 18, lineHeight: 25, letterSpacing: -0.6, color: V4.ink },
    body: { ...T.body, fontSize: 14, lineHeight: 21, color: V4.ink2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 12, paddingVertical: 7 },
    chipText: { ...T.small, color: V4.ink },

    hero: { alignItems: 'center' },
    heroLabel: { ...T.small, fontSize: 13, color: V4.ink2, marginTop: -2 },
    heroBar: { marginVertical: 6 },
    stats: { flexDirection: 'row', gap: 8 },
    pairs: { marginTop: 2 },

    item: { paddingVertical: 12, gap: 4 },
    itemTitle: { ...T.bodyB, fontFamily: 'WantedSans-Bold', color: V4.ink },
    itemDetail: { ...T.body, fontSize: 13.5, color: V4.ink2 },

    cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    cardTitleText: { ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 15, color: V4.ink },
    hint: { ...T.small, color: V4.ink2, marginTop: 12 },

    vb: { flexDirection: 'row', height: 150, gap: 3 },
    vbCol: { flex: 1, alignItems: 'center', gap: 3 },
    vbRate: { ...T.caption, color: V4.ink, fontVariant: ['tabular-nums'] },
    vbTrack: { flex: 1, width: 12, justifyContent: 'flex-end' },
    vbFill: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: V4.red },
    vbStub: { height: 2, width: '100%', backgroundColor: V4.surface2, borderRadius: 1 },
    vbDay: { ...T.small, color: V4.ink2 },
    vbCount: { ...T.caption, fontSize: 10, color: V4.ink3 },

    hb: { gap: 10 },
    hbRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
    hbLabel: { ...T.small, fontSize: 13, color: V4.ink, flexShrink: 1 },
    hbRange: { ...T.caption, color: V4.ink3 },
    hbCount: { ...T.bodyB, fontSize: 13, color: V4.ink, fontVariant: ['tabular-nums'] },
    track: { height: 7, borderRadius: 4, backgroundColor: V4.surface2, overflow: 'hidden' },
    trackFill: { height: '100%', borderRadius: 4, backgroundColor: V4.red },

    trait: { flexDirection: 'row', alignItems: 'baseline', gap: 14 },
    traitGap: { marginTop: 10 },
    traitLabel: { ...T.small, fontSize: 13, color: V4.ink3, width: 92 },
    traitValue: { ...T.bodyB, fontSize: 13.5, color: V4.ink, flex: 1 },
    traitSource: { ...T.caption, fontFamily: 'WantedSans-Medium', color: V4.ink3 },

    window: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    windowDay: { width: 34, height: 34, borderRadius: 17, backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center' },
    windowDayOn: { backgroundColor: V4.red },
    windowDayText: { ...T.bodyB, color: V4.ink },
    windowTime: { ...T.bodyB, color: V4.ink },
    windowNote: { ...T.caption, color: V4.ink3, marginTop: 1 },
    busy: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, marginTop: 4 },
    busyLabel: { ...T.small, color: V4.ink3 },
    busyValue: { ...T.bodyB, color: V4.ink, minWidth: 36, textAlign: 'right' },

    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    linkIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center' },
    linkTitle: { ...T.bodyB, color: V4.ink },
    linkSub: { ...T.small, color: V4.ink3, marginTop: 1 },
    linkAction: { ...T.bodyB, fontSize: 13, color: V4.red },

    goal: { gap: 6 },
    goalRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    goalTitle: { ...T.small, fontSize: 13.5, color: V4.ink, flex: 1 },
    goalRate: { ...T.bodyB, fontSize: 13.5, color: V4.ink, fontVariant: ['tabular-nums'] },
    goalType: { ...T.caption, fontFamily: 'WantedSans-Medium', color: V4.ink3 },

    ft: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 2 },
    ftBox: { flex: 1, backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 12, paddingVertical: 8 },
    ftLabel: { ...T.caption, fontFamily: 'WantedSans-Medium', color: V4.ink3 },
    ftValue: { ...T.bodyB, color: V4.ink },

    missionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    missionCount: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    missionBar: { marginTop: 10, marginBottom: 4 },
    warmText: { marginTop: 12 },

    two: { flexDirection: 'row', gap: 8 },

    up: { marginTop: -58 },
    raceHead: {
        marginHorizontal: -16, paddingHorizontal: 22, paddingBottom: 70,
        borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden', gap: 6,
    },
    sky: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
    raceEyebrow: { ...T.bodyB, fontSize: 13, color: V4.onRed, opacity: 0.9 },
    raceTitle: { ...T.hero, fontSize: 26, lineHeight: 34, letterSpacing: -1.1, color: V4.onRed },
    raceSub: { ...T.small, fontSize: 13, color: V4.onRed, opacity: 0.88 },
});
