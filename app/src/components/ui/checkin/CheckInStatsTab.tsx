import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
    Easing,
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSpring,
    withTiming,
    ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { CheckInFeedItem, GoalResponse } from '@/types/goal';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import MorphText from '@components/v4/MorphText';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { chartStats, computeInsights, DOW_LABELS, goalCounts, TIME_BANDS } from '@utils/checkinInsights';
import { streakRuns } from '@utils/checkinSummary';
import { Spring, T, V4 } from '@/constants/v4';
import { CardHead, CoachCard, EmptyCard } from './recordKit';

const INK = V4.ink;
const MUTED = V4.ink2;
const FAINT = V4.ink3;
const ACCENT = V4.red;
const GROOVE = V4.surface2;
const LINE = V4.line;

/** 히트맵 단계 — 목표 히트맵과 같은 5단 빨강 */
const HEAT = [V4.surface2, V4.redTint, '#FF9AA6', V4.coral, V4.red];

const LANE_DAYS = 35;
const HEAT_WEEKS = 52;
const DOW = ['월', '화', '수', '목', '금', '토', '일'];
const MON = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);

let gid = 0;
const useGradientId = (p: string) => useMemo(() => `${p}${gid++}`, [p]);

function ymd(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dowIndex(d: Date) {
    return (d.getDay() + 6) % 7;
}

function dayKey(item: CheckInFeedItem) {
    return (item.checkinDate || item.checkinTime || '').slice(0, 10);
}

function SectionLabel({ children, sub }: { children: string; sub?: string }) {
    return (
        <View style={styles.sectionRow}>
            <Text style={styles.sectionLabel}>{children}</Text>
            {!!sub && <Text style={styles.sectionSub}>{sub}</Text>}
        </View>
    );
}

/* ------------------------------------------------------------- 목표 선택 */

export function goalsOf(items: CheckInFeedItem[]) {
    const count = new Map<string, number>();
    items.forEach((it) => {
        const t = it.goalTitle || it.actionTitle || '기타';
        count.set(t, (count.get(t) ?? 0) + 1);
    });
    return Array.from(count.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([title, n]) => ({ title, n }));
}

/** 목표 칩 — 맨 앞 '전체'(null)부터. 줄이 넘치면 다음 줄로 흐른다 */
export function GoalChips({
    items,
    value,
    onChange,
}: {
    items: CheckInFeedItem[];
    value: string | null;
    onChange: (v: string | null) => void;
}) {
    const goals = useMemo(() => goalsOf(items), [items]);
    if (goals.length < 2) return null;

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            style={styles.chipScroll}
        >
            <Chip label="전체" active={value === null} onPress={() => onChange(null)} />
            {goals.map((g) => (
                <Chip key={g.title} label={g.title} active={g.title === value} onPress={() => onChange(g.title)} />
            ))}
        </ScrollView>
    );
}

/* ---------------------------------------------------------------- 랩 차트 */

function LapChart({ items }: { items: CheckInFeedItem[] }) {
    const { lanes, rangeLabel, isPast } = useMemo(() => {
        const today = new Date();
        const latestKey = items.reduce((max, it) => {
            const k = dayKey(it);
            return k > max ? k : max;
        }, '');
        const latest = latestKey ? new Date(latestKey) : today;
        const anchor = latest > today ? today : latest;
        const past = ymd(anchor) !== ymd(today);
        const end = past ? anchor : today;

        const dates: string[] = [];
        for (let i = LANE_DAYS - 1; i >= 0; i--) {
            const d = new Date(end);
            d.setDate(end.getDate() - i);
            dates.push(ymd(d));
        }

        const byGoal = new Map<string, Set<string>>();
        items.forEach((it) => {
            const title = it.goalTitle || it.actionTitle || '기타';
            if (!byGoal.has(title)) byGoal.set(title, new Set());
            byGoal.get(title)!.add(dayKey(it));
        });

        const built = Array.from(byGoal.entries())
            .map(([title, days]) => {
                const hit = dates.map((d) => days.has(d));
                const done = hit.filter(Boolean).length;
                let streak = 0;
                for (let i = hit.length - 2; i >= 0 && hit[i]; i--) streak++;
                if (hit[hit.length - 1]) streak++;
                return { title, hit, done, streak };
            })
            .filter((l) => l.done > 0)
            .sort((a, b) => b.done - a.done)
            .slice(0, 6);

        return {
            lanes: built,
            isPast: past,
            rangeLabel: past
                ? `${dates[0].slice(5).replace('-', '.')} ~ ${dates[dates.length - 1].slice(5).replace('-', '.')}`
                : `지난 ${LANE_DAYS}일`,
        };
    }, [items]);

    if (lanes.length === 0) return null;

    return (
        <Card style={styles.card}>
            <SectionLabel sub={rangeLabel}>랩 차트</SectionLabel>
            {lanes.map((lane, li) => (
                <View key={lane.title} style={[styles.lane, li > 0 && styles.laneDivider]}>
                    <View style={styles.laneHead}>
                        <Text style={styles.laneName} numberOfLines={1}>{lane.title}</Text>
                        <Text style={styles.laneLap}>LAP {lane.done} / {LANE_DAYS}</Text>
                    </View>

                    <View style={styles.cells}>
                        {lane.hit.map((on, i) => (
                            <React.Fragment key={i}>
                                {i > 0 && i % 7 === 0 && <View style={styles.weekGap} />}
                                <View
                                    style={[
                                        styles.cell,
                                        on && styles.cellOn,
                                        !isPast && i === lane.hit.length - 1 && !on && styles.cellToday,
                                    ]}
                                />
                            </React.Fragment>
                        ))}
                    </View>

                    <Text style={styles.laneMeta}>
                        {Math.round((lane.done / LANE_DAYS) * 100)}%
                        {'  ·  '}
                        {lane.streak > 0
                            ? <Text style={styles.streak}>{lane.streak}일 연속</Text>
                            : '연속 끊김'}
                    </Text>
                </View>
            ))}
        </Card>
    );
}

/* -------------------------------------------------------------- 1년 히트맵 */

export function YearHeatmap({ items }: { items: CheckInFeedItem[] }) {
    const { weeks, dowRate, total, monthMarks } = useMemo(() => {
        const counts = new Map<string, number>();
        items.forEach((it) => {
            const k = dayKey(it);
            if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
        });

        const today = new Date();
        const end = new Date(today);
        end.setDate(today.getDate() + (6 - dowIndex(today)));

        const cols: { date: Date; count: number }[][] = [];
        const marks: { week: number; label: string }[] = [];
        const hit = [0, 0, 0, 0, 0, 0, 0];
        const tot = [0, 0, 0, 0, 0, 0, 0];
        let sum = 0;
        let lastMonth = -1;

        for (let w = HEAT_WEEKS - 1; w >= 0; w--) {
            const col: { date: Date; count: number }[] = [];
            for (let d = 0; d < 7; d++) {
                const day = new Date(end);
                day.setDate(end.getDate() - (w * 7 + (6 - d)));
                const c = counts.get(ymd(day)) ?? 0;
                col.push({ date: day, count: c });
                if (day <= today) {
                    tot[d]++;
                    if (c > 0) hit[d]++;
                    sum += c > 0 ? 1 : 0;
                }
            }
            const wi = HEAT_WEEKS - 1 - w;
            const m = col[0].date.getMonth();
            if (m !== lastMonth) {
                marks.push({ week: wi, label: MON[m] });
                lastMonth = m;
            }
            cols.push(col);
        }

        return {
            weeks: cols,
            dowRate: hit.map((h, i) => (tot[i] ? Math.round((h / tot[i]) * 100) : 0)),
            total: sum,
            monthMarks: marks,
        };
    }, [items]);

    const heatRef = useRef<ScrollViewInstance>(null);
    const level = (c: number) => (c === 0 ? 0 : c === 1 ? 1 : c === 2 ? 2 : c === 3 ? 3 : 4);
    const lvStyle = HEAT.map((c) => ({ backgroundColor: c }));
    const best = Math.max(...dowRate);

    return (
        <Card style={styles.card}>
            <View style={styles.sectionRow}>
                <Text style={styles.sectionLabel}>1년 히트맵</Text>
                <View style={styles.totalRow}>
                    <Text style={styles.sectionSub}>체크인 </Text>
                    <MorphText value={total} style={styles.totalNum} />
                    <Text style={styles.sectionSub}>일</Text>
                </View>
            </View>

            <View style={styles.heatRow}>
                <View style={styles.dowCol}>
                    {DOW.map((d, i) => (
                        <Text key={d} style={styles.dowTick}>{i % 2 === 1 ? d : ''}</Text>
                    ))}
                </View>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    ref={heatRef}
                    onContentSizeChange={() => heatRef.current?.scrollToEnd({ animated: false })}
                >
                    <View>
                        <View style={styles.monthRow}>
                            {monthMarks.map((m) => (
                                <Text
                                    key={`${m.label}-${m.week}`}
                                    style={[styles.monthLabel, { left: m.week * 15 }]}
                                >
                                    {m.label}
                                </Text>
                            ))}
                        </View>
                        <View style={styles.heatGrid}>
                            {weeks.map((col, wi) => (
                                <Animated.View
                                    key={wi}
                                    entering={FadeInDown.delay(Math.max(0, wi - (HEAT_WEEKS - 16)) * 18).duration(240)}
                                    style={styles.heatCol}
                                >
                                    {col.map((cell, di) => (
                                        <View key={di} style={[styles.heatCell, lvStyle[level(cell.count)]]} />
                                    ))}
                                </Animated.View>
                            ))}
                        </View>
                    </View>
                </ScrollView>
            </View>

            <View style={styles.legend}>
                <Text style={styles.legendText}>적게</Text>
                {[0, 1, 2, 3, 4].map((l) => (
                    <View key={l} style={[styles.legendCell, lvStyle[l]]} />
                ))}
                <Text style={styles.legendText}>많이</Text>
            </View>

            <View style={styles.dowChart}>
                {dowRate.map((pct, i) => (
                    <View key={DOW[i]} style={styles.dowItem}>
                        <Text style={[styles.dowPct, pct === best && pct > 0 && styles.dowPctBest]}>{pct}%</Text>
                        {/* 막대는 바닥에서 솟아오른다 — 가장 잘 지킨 요일만 진한 빨강 */}
                        <Animated.View
                            entering={ZoomIn.delay(120 + i * 50).springify().damping(14)}
                            style={[
                                styles.dowBar,
                                { height: 14 + pct * 0.5 },
                                pct === best && pct > 0 ? styles.dowBarBest : pct < 50 && styles.dowBarLow,
                            ]}
                        />
                        <Text style={styles.dowName}>{DOW[i]}</Text>
                    </View>
                ))}
            </View>
        </Card>
    );
}

/* ----------------------------------------------------------- 통계 차트 조각 */

/** 빨강에서 산호로 번지는 큰 숫자 — 글자 폭을 먼저 재고 그 크기로 그린다 */
function GradientNumber({ value }: { value: number }) {
    const id = useGradientId('statNum');
    const [w, setW] = useState(0);
    const text = value.toLocaleString('ko-KR');
    return (
        <View style={styles.bigWrap}>
            <Text style={[styles.bigNum, styles.measure]} onLayout={(e) => setW(Math.ceil(e.nativeEvent.layout.width))}>
                {text}
            </Text>
            {w > 0 && (
                <Animated.View entering={ZoomIn.springify().damping(14)}>
                    <Svg width={w + 4} height={70}>
                        <Defs>
                            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.3">
                                <Stop offset="0" stopColor={V4.redDeep} />
                                <Stop offset="0.55" stopColor={V4.red} />
                                <Stop offset="1" stopColor={V4.coral} />
                            </LinearGradient>
                        </Defs>
                        <SvgText
                            x={(w + 4) / 2}
                            y={56}
                            textAnchor="middle"
                            fill={`url(#${id})`}
                            fontFamily="WantedSans-Bold"
                            fontSize={58}
                            letterSpacing={-2.4}
                        >
                            {text}
                        </SvgText>
                    </Svg>
                </Animated.View>
            )}
        </View>
    );
}

/** 바닥에서 스프링으로 솟는 기둥 하나 */
function Bar({ height, delay, dim }: { height: number; delay: number; dim?: boolean }) {
    const reduced = useReducedMotion();
    const id = useGradientId('statBar');
    const h = useSharedValue(reduced ? height : 0);
    useEffect(() => {
        h.value = reduced ? height : withDelay(delay, withSpring(height, Spring.gentle));
    }, [height, delay, reduced, h]);
    const style = useAnimatedStyle(() => ({ height: Math.max(0, h.value) }));
    return (
        <Animated.View style={[styles.bar, dim && styles.barDim, style]}>
            <Svg width="100%" height={Math.max(height, 1)} style={styles.barSvg}>
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={V4.coral} />
                        <Stop offset="1" stopColor={V4.red} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height={Math.max(height, 1)} fill={`url(#${id})`} />
            </Svg>
        </Animated.View>
    );
}

/** 막대를 누르면 아래 줄에 그 값이 뜬다. 고른 막대 말고는 살짝 흐려진다 */
function BarChart({
    data,
    plot,
    hint,
    unit = '회',
}: {
    data: { label: string; value: number; tip: string }[];
    plot: number;
    hint: string;
    unit?: string;
}) {
    const [picked, setPicked] = useState<number | null>(null);
    const max = Math.max(1, ...data.map((d) => d.value));
    return (
        <View>
            <View style={styles.bars} accessibilityLabel={data.map((d) => `${d.tip} ${d.value}${unit}`).join(', ')}>
                {data.map((d, i) => (
                    <Pressable
                        key={d.label}
                        style={styles.barCol}
                        onPress={() => setPicked((p) => (p === i ? null : i))}
                    >
                        <Text style={[styles.barValue, picked === i && styles.barValueOn]}>{d.value}</Text>
                        <View style={[styles.barPlot, { height: plot }]}>
                            <Bar
                                height={d.value === 0 ? 3 : Math.max(5, (d.value / max) * plot)}
                                delay={80 + i * 40}
                                dim={picked !== null && picked !== i}
                            />
                        </View>
                        <Text style={[styles.barLabel, picked === i && styles.barLabelOn]} numberOfLines={1}>{d.label}</Text>
                    </Pressable>
                ))}
            </View>
            <Text style={styles.note} accessibilityLiveRegion="polite">
                {picked !== null ? `${data[picked].tip} · ${data[picked].value}${unit}` : hint}
            </Text>
        </View>
    );
}

/** 올해 누적 체크인 — 주마다 쌓인 수를 선으로, 아래는 연한 빨강 면. 왼쪽부터 그려진다 */
function CumulativeChart({ series, total }: { series: number[]; total: number }) {
    const reduced = useReducedMotion();
    const id = useGradientId('statArea');
    const [w, setW] = useState(0);
    const reveal = useSharedValue(reduced ? 1 : 0);
    const H = 116;
    const PAD_T = 24;

    useEffect(() => {
        if (w > 0 && !reduced) reveal.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
    }, [w, reduced, reveal]);
    const clip = useAnimatedStyle(() => ({ width: w * reveal.value }));

    const n = Math.max(series.length, 2);
    const max = Math.max(1, ...series);
    const pts = (series.length === 1 ? [series[0], series[0]] : series).map((v, i) => ({
        x: (i / (n - 1)) * (w - 8) + 4,
        y: H - 4 - (v / max) * (H - PAD_T - 4),
    }));
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${H} L${pts[0].x.toFixed(1)} ${H} Z`;
    const end = pts[pts.length - 1];
    // 한 해를 52주로 펴서 분기 첫 달의 자리를 잡는다
    const ticks = [0, 3, 6, 9].map((m) => ({ m, at: Math.round((new Date(new Date().getFullYear(), m, 1).getTime() - new Date(new Date().getFullYear(), 0, 1).getTime()) / (7 * 86400000)) }))
        .filter((t) => t.at < series.length);

    return (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            <View style={{ height: H }}>
                {w > 0 && (
                    <Animated.View style={[styles.lineClip, clip]}>
                        <Svg width={w} height={H}>
                            <Defs>
                                <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                                    <Stop offset="0" stopColor={V4.red} stopOpacity={0.22} />
                                    <Stop offset="1" stopColor={V4.red} stopOpacity={0.03} />
                                </LinearGradient>
                            </Defs>
                            <Path d={area} fill={`url(#${id})`} />
                            <Path d={line} stroke={V4.red} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                            <Circle cx={end.x} cy={end.y} r={4.5} fill={V4.red} />
                        </Svg>
                    </Animated.View>
                )}
                {w > 0 && (
                    <Text style={[styles.lineTotal, { right: Math.max(0, w - end.x - 4), top: Math.max(0, end.y - 24) }]}>
                        {total}회
                    </Text>
                )}
            </View>
            <View style={styles.lineAxis}>
                {w > 0 && ticks.map((t) => (
                    <Text key={t.m} style={[styles.axisLabel, { left: (t.at / (n - 1)) * (w - 8) }]}>{t.m + 1}월</Text>
                ))}
            </View>
        </View>
    );
}

/** 요일 × 시간대 — 진할수록 많이 한 칸 */
function DowTimeMatrix({ matrix }: { matrix: number[][] }) {
    const max = Math.max(1, ...matrix.flat());
    const lv = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
    return (
        <View style={styles.mx}>
            <View style={styles.mxRow}>
                <View style={styles.mxLabel} />
                {DOW_LABELS.map((d) => <Text key={d} style={styles.mxHead}>{d}</Text>)}
            </View>
            {matrix.map((row, r) => (
                <View key={TIME_BANDS[r]} style={styles.mxRow}>
                    <Text style={[styles.mxLabel, styles.mxLabelText]}>{TIME_BANDS[r]}</Text>
                    {row.map((n, c) => {
                        const l = lv(n);
                        return (
                            <View
                                key={c}
                                style={[styles.mxCell, { backgroundColor: HEAT[l] }]}
                                accessibilityLabel={`${DOW_LABELS[c]}요일 ${TIME_BANDS[r]} ${n}회`}
                            >
                                {n > 0 && <Text style={[styles.mxNum, l >= 3 && styles.mxNumOn]}>{n}</Text>}
                            </View>
                        );
                    })}
                </View>
            ))}
            <View style={styles.legend}>
                <Text style={styles.note}>진할수록 체크인이 많아요</Text>
                <View style={styles.flex} />
                <Text style={styles.legendText}>적게</Text>
                {HEAT.map((c) => <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />)}
                <Text style={styles.legendText}>많이</Text>
            </View>
        </View>
    );
}

function HBars({ rows, unit }: { rows: { title: string; value: number }[]; unit: string }) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return (
        <View style={styles.hb}>
            {rows.map((r, i) => (
                <View key={r.title} style={styles.hbRow}>
                    <View style={styles.hbHead}>
                        <Text style={styles.hbTitle} numberOfLines={1}>{r.title}</Text>
                        <Text style={styles.hbValue}>{r.value}{unit}</Text>
                    </View>
                    <Progress percent={unit === '%' ? r.value : (r.value / max) * 100} height={8} delay={100 + i * 60} />
                </View>
            ))}
        </View>
    );
}

/* ------------------------------------------------------------------- 탭 */

/**
 * 통계 — 감독관의 한 문단 · 올해 큰 숫자 · 쌓인 선 · 달 · 요일 · 시간대 · 목표 순서로.
 * 숫자는 모두 체크인 기록에서 규칙으로 센다. 달성률만 목표 목록에서 가져온다.
 */
export default function CheckInStatsTab({
    items,
    goals,
    goal,
}: {
    items: CheckInFeedItem[];
    goals?: GoalResponse[] | null;
    goal?: string | null;
}) {
    const year = new Date().getFullYear();
    const s = useMemo(() => computeInsights(items), [items]);
    const c = useMemo(() => chartStats(items), [items]);
    const longest = useMemo(() => streakRuns(items)[0]?.days ?? 0, [items]);
    const byGoal = useMemo(() => goalCounts(items).slice(0, 6), [items]);
    const rates = useMemo(
        () => (goals ?? [])
            .filter((g) => !goal || g.title === goal)
            .map((g) => ({ title: g.title, value: Math.round(g.completionRate ?? 0) }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6),
        [goals, goal],
    );

    if (items.length === 0) {
        return <EmptyCard icon="stats-chart-outline" title="아직 통계를 낼 기록이 없어요" sub="체크인이 쌓이면 여기에 그려져요" />;
    }

    const firstMonth = c.months.findIndex((n) => n > 0);
    const thisMonth = new Date().getMonth();
    const monthData = c.months
        .slice(firstMonth < 0 ? thisMonth : firstMonth, thisMonth + 1)
        .map((n, i) => {
            const m = (firstMonth < 0 ? thisMonth : firstMonth) + i;
            return { label: `${m + 1}월`, value: n, tip: `${m + 1}월` };
        });
    const dowData = DOW_LABELS.map((d, i) => ({ label: d, value: c.byDow[i], tip: `${d}요일` }));
    const dowMax = Math.max(...c.byDow);
    const dowMin = Math.min(...c.byDow);
    const dowHint = dowMax === 0
        ? '아직 요일별 기록이 없어요'
        : dowMax - dowMin <= Math.max(2, dowMax * 0.2)
            ? '요일별로 고르게 체크인했어요'
            : `${DOW_LABELS[c.byDow.indexOf(dowMax)]}요일에 가장 많이 체크인했어요`;

    return (
        <View style={styles.stack}>
            <Animated.View entering={rise(0)}>
                <CoachCard
                    line={s.line}
                    mood={s.thisWeek > 0 ? 'happy' : 'idle'}
                    action="감독관과 상의하기"
                    onAction={() => router.push('/aiChat/AIChattingScreen' as any)}
                />
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.hero}>
                <GradientNumber value={c.yearTotal} />
                <Text style={styles.heroLabel}>{year}년 누적 체크인</Text>
            </Animated.View>

            <Animated.View entering={rise(2)} style={styles.tiles}>
                {[
                    { n: `${s.streak}일`, l: '현재 연속' },
                    { n: `${longest}일`, l: '최장 연속' },
                    { n: `${c.distance}km`, l: '누적 거리' },
                ].map((t) => (
                    <View key={t.l} style={styles.tile}>
                        <Text style={styles.tileNum} numberOfLines={1} adjustsFontSizeToFit>{t.n}</Text>
                        <Text style={styles.tileLabel}>{t.l}</Text>
                    </View>
                ))}
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <Card>
                    <CardHead icon="arrow-up-circle" color="#16A085" title="누적 체크인" />
                    <CumulativeChart series={c.cumulative} total={c.yearTotal} />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(4)}>
                <Card>
                    <CardHead icon="bar-chart" color="#4D8DFF" title="월별 체크인" />
                    <BarChart data={monthData} plot={96} hint="막대를 누르면 값이 보여요" />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(5)}>
                <Card>
                    <CardHead icon="calendar" color="#B05CE0" title="요일별 체크인" />
                    <BarChart data={dowData} plot={80} hint={dowHint} />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(6)}>
                <Card>
                    <CardHead icon="time" color={V4.coral} title="요일 × 시간대" />
                    <DowTimeMatrix matrix={c.matrix} />
                </Card>
            </Animated.View>

            {!goal && byGoal.length > 1 && (
                <Animated.View entering={rise(7)}>
                    <Card>
                        <CardHead icon="flag" color={V4.red} title="목표별 체크인" />
                        <HBars rows={byGoal.map((g) => ({ title: g.title, value: g.n }))} unit="회" />
                        <Text style={styles.note}>누적 체크인이 많은 순서예요</Text>
                    </Card>
                </Animated.View>
            )}

            {rates.length > 0 && (
                <Animated.View entering={rise(8)}>
                    <Card>
                        <CardHead icon="trophy" color="#E8A400" title="목표별 달성률" />
                        <HBars rows={rates} unit="%" />
                    </Card>
                </Animated.View>
            )}

            <LapChart items={items} />

            <Press scale={0.98} onPress={() => router.push('/report' as any)} style={styles.report}>
                <Ionicons name="document-text-outline" size={18} color={V4.ink2} />
                <Text style={styles.reportText}>퍼스널 리포트에서 자세히 보기</Text>
                <Ionicons name="chevron-forward" size={16} color={V4.ink4} />
            </Press>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    stack: { gap: 14 },

    card: { paddingVertical: 16, paddingHorizontal: 16 },

    sectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: 14,
    },
    sectionLabel: { ...T.h, color: INK },
    sectionSub: { ...T.caption, color: FAINT },
    totalRow: { flexDirection: 'row', alignItems: 'flex-end' },
    totalNum: { ...T.bodyB, color: ACCENT },

    /* 큰 숫자 · 타일 */
    hero: { alignItems: 'center', marginTop: 4 },
    bigWrap: { height: 70, alignItems: 'center', justifyContent: 'center' },
    bigNum: { fontFamily: 'WantedSans-Bold', fontSize: 58, letterSpacing: -2.4 },
    measure: { position: 'absolute', opacity: 0 },
    heroLabel: { ...T.small, color: MUTED, marginTop: 2 },
    tiles: { flexDirection: 'row', gap: 8 },
    tile: { flex: 1, backgroundColor: V4.bg, borderRadius: 16, borderCurve: 'continuous', padding: 12, gap: 2 },
    tileNum: { ...T.num, fontSize: 20, lineHeight: 25, color: INK, fontVariant: ['tabular-nums'] },
    tileLabel: { ...T.small, color: MUTED },

    /* 누적 선 */
    lineClip: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
    lineTotal: { position: 'absolute', ...T.caption, color: INK },
    lineAxis: { height: 18, marginTop: 6 },
    axisLabel: { position: 'absolute', ...T.caption, fontSize: 11, color: FAINT },

    /* 막대 */
    bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
    barCol: { flex: 1, alignItems: 'center', gap: 4 },
    barPlot: { alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center' },
    bar: { width: '70%', maxWidth: 22, borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden' },
    barDim: { opacity: 0.35 },
    barSvg: { position: 'absolute', bottom: 0 },
    barValue: { ...T.caption, color: INK, fontVariant: ['tabular-nums'] },
    barValueOn: { color: ACCENT },
    barLabel: { ...T.caption, fontSize: 11, color: FAINT },
    barLabelOn: { color: INK },
    note: { ...T.small, color: MUTED, marginTop: 10 },

    /* 요일 × 시간대 */
    mx: { gap: 4 },
    mxRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    mxLabel: { width: 30 },
    mxLabelText: { ...T.caption, fontSize: 11, color: FAINT },
    mxHead: { flex: 1, textAlign: 'center', ...T.caption, fontSize: 11, color: FAINT },
    mxCell: { flex: 1, height: 30, borderRadius: 8, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    mxNum: { ...T.caption, color: INK, fontVariant: ['tabular-nums'] },
    mxNumOn: { color: V4.onRed },

    /* 가로 막대 */
    hb: { gap: 14 },
    hbRow: { gap: 7 },
    hbHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    hbTitle: { flex: 1, ...T.bodyB, color: INK },
    hbValue: { ...T.bodyB, color: INK, fontVariant: ['tabular-nums'] },

    /* 랩 차트 */
    lane: { gap: 9, paddingVertical: 12 },
    laneDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
    laneHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
    laneName: { flex: 1, ...T.bodyB, fontSize: 14, color: INK },
    laneLap: { ...T.caption, color: FAINT },
    cells: { flexDirection: 'row', alignItems: 'stretch', height: 20, gap: 2 },
    weekGap: { width: 4 },
    cell: { flex: 1, borderRadius: 3, backgroundColor: GROOVE },
    cellOn: { backgroundColor: ACCENT },
    cellToday: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: ACCENT },
    laneMeta: { ...T.caption, color: FAINT },
    streak: { color: ACCENT },

    /* 히트맵 */
    monthRow: { height: 15, marginBottom: 4 },
    monthLabel: { position: 'absolute', ...T.caption, fontSize: 11, color: FAINT },
    heatRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-end' },
    dowCol: { gap: 3 },
    dowTick: { width: 16, height: 12, fontSize: 10, lineHeight: 12, fontFamily: 'WantedSans-Medium', color: FAINT },
    heatGrid: { flexDirection: 'row', gap: 3 },
    heatCol: { gap: 3 },
    heatCell: { width: 12, height: 12, borderRadius: 4 },

    legend: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 },
    legendText: { ...T.caption, fontSize: 11, color: FAINT },
    legendCell: { width: 12, height: 12, borderRadius: 4 },

    dowChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 20 },
    dowItem: { flex: 1, alignItems: 'center', gap: 5 },
    dowPct: { ...T.caption, fontSize: 11, color: FAINT },
    dowPctBest: { color: ACCENT },
    dowBar: { alignSelf: 'stretch', backgroundColor: V4.coral, borderRadius: 6 },
    dowBarBest: { backgroundColor: ACCENT },
    dowBarLow: { backgroundColor: V4.redTint },
    dowName: { ...T.caption, color: MUTED },

    /* 목표 칩 */
    chipScroll: { marginHorizontal: -20, flexGrow: 0 },
    chipRow: { gap: 6, paddingHorizontal: 20 },

    report: {
        flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52,
        paddingHorizontal: 16, borderRadius: 16, borderCurve: 'continuous', backgroundColor: V4.bg,
    },
    reportText: { flex: 1, ...T.bodyB, color: V4.ink },
});
