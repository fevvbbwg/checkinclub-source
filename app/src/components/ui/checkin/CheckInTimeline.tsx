import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { resolveImageUrl } from '@utils/image';
import { isDone } from '@utils/checkinInsights';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';
import { clock, cleanFeedback, dayOf, EmptyCard, firstSentence, md, openFeedback, stamp } from './recordKit';

const PAGE = 20;

function Entry({ item, index, last }: { item: CheckInFeedItem; index: number; last: boolean }) {
    const { supervisor } = useSupervisor();
    const done = isDone(item);
    const photo = resolveImageUrl(item.proofImageUrl);
    const advice = cleanFeedback(item.aiFeedback);

    return (
        <Animated.View
            entering={index < 8 ? FadeInDown.delay(index * 60).springify().damping(18) : undefined}
            style={styles.entry}
        >
            {/* 왼쪽 레일 — 끝낸 기록은 빨간 체크 */}
            <View style={styles.rail}>
                <View style={[styles.railLine, last && styles.railLineEnd]} />
                {done ? (
                    <Animated.View entering={index < 8 ? ZoomIn.delay(120 + index * 60).springify().damping(12) : undefined} style={[styles.node, styles.nodeOn]}>
                        <Ionicons name="checkmark" size={13} color={V4.onRed} />
                    </Animated.View>
                ) : (
                    <View style={styles.node}>
                        <Ionicons name="ellipse" size={7} color={V4.ink4} />
                    </View>
                )}
            </View>

            <Card padding={14} onPress={() => openFeedback(item)} style={styles.card}>
                <Text style={styles.when}>{stamp(item)}</Text>
                <Text style={styles.title} numberOfLines={2}>{item.actionTitle}</Text>
                {!!item.note && <Text style={styles.note} numberOfLines={3}>{item.note}</Text>}
                {item.valueReported != null && (
                    <Text style={styles.value}>측정값 {item.valueReported}</Text>
                )}
                {!!photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />}
                {!!advice && (
                    <View style={styles.ai}>
                        <Supervisor config={supervisor} size={26} still interactive={false} />
                        <Text style={styles.aiText} numberOfLines={2}>{firstSentence(advice)}</Text>
                    </View>
                )}
            </Card>
        </Animated.View>
    );
}

/** 타임라인 — 최근 체크인부터 한 장씩. 카드를 누르면 AI 피드백 상세로 */
export default function CheckInTimeline({ items }: { items: CheckInFeedItem[] }) {
    const [limit, setLimit] = useState(PAGE);
    const sorted = useMemo(
        () => [...items].sort((a, b) =>
            `${b.checkinDate}${b.checkinTime ?? ''}`.localeCompare(`${a.checkinDate}${a.checkinTime ?? ''}`)),
        [items],
    );

    if (sorted.length === 0) {
        return <EmptyCard icon="git-commit-outline" title="아직 체크인 기록이 없어요" sub="오늘의 체크인을 시작하면 쌓여요" />;
    }

    const shown = sorted.slice(0, limit);
    return (
        <View>
            {shown.map((it, i) => (
                <Entry key={it.checkInId} item={it} index={i} last={i === shown.length - 1 && shown.length === sorted.length} />
            ))}
            {sorted.length > limit && (
                <Press scale={0.97} onPress={() => setLimit((n) => n + PAGE)} style={styles.more}>
                    <Text style={styles.moreText}>이전 기록 더 보기 · {sorted.length - limit}개</Text>
                </Press>
            )}
        </View>
    );
}

/* ───────── 날짜별 ───────── */

const DAY_PAGE = 30;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

type DayKind = 'done' | 'missed' | 'today';
type RailRow =
    | { kind: 'day'; date: string; status: DayKind; checkIns: CheckInFeedItem[]; streak: number }
    | { kind: 'gap'; from: string; to: string; n: number }
    | { kind: 'month'; label: string; key: string };

const ymdLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const dayLabel = (key: string) => {
    const d = new Date(`${key}T00:00:00`);
    return `${md(key)} ${WEEK[d.getDay()]}`;
};

/** 첫 체크인 날부터 오늘까지 하루씩 — 빈 날은 미완주, 사흘 넘게 비면 한 줄로 묶는다 */
function buildRail(items: CheckInFeedItem[], limit: number) {
    const byDay = new Map<string, CheckInFeedItem[]>();
    items.forEach((it) => {
        const k = dayOf(it);
        if (!k) return;
        if (!byDay.has(k)) byDay.set(k, []);
        byDay.get(k)!.push(it);
    });
    const keys = Array.from(byDay.keys()).sort();
    if (keys.length === 0) return { rows: [] as RailRow[], more: 0, reachedStart: true };

    const today = new Date();
    const todayKey = ymdLocal(today);
    const first = new Date(`${keys[0]}T00:00:00`);
    const last = keys[keys.length - 1] > todayKey ? new Date(`${keys[keys.length - 1]}T00:00:00`) : today;

    // 오래된 날부터 걸으며 연속 일수를 센다
    const all: Extract<RailRow, { kind: 'day' }>[] = [];
    let run = 0;
    for (const d = new Date(first); ymdLocal(d) <= ymdLocal(last); d.setDate(d.getDate() + 1)) {
        const key = ymdLocal(d);
        const checkIns = (byDay.get(key) ?? []).sort((a, b) => (a.checkinTime ?? '').localeCompare(b.checkinTime ?? ''));
        const status: DayKind = checkIns.length > 0 ? 'done' : key === todayKey ? 'today' : 'missed';
        run = status === 'done' ? run + 1 : status === 'today' ? run : 0;
        all.push({ kind: 'day', date: key, status, checkIns, streak: status === 'done' ? run : 0 });
    }

    const newest = all.reverse();
    const shown = newest.slice(0, limit);

    const grouped: RailRow[] = [];
    for (let i = 0; i < shown.length; i++) {
        const r = shown[i];
        if (r.status !== 'missed') { grouped.push(r); continue; }
        let j = i;
        while (j + 1 < shown.length && shown[j + 1].status === 'missed') j++;
        const n = j - i + 1;
        if (n >= 3) {
            grouped.push({ kind: 'gap', from: shown[j].date, to: r.date, n });
        } else {
            for (let k = i; k <= j; k++) grouped.push(shown[k]);
        }
        i = j;
    }

    // 달이 바뀌는 자리에 그 아래 달 이름을 끼운다
    const rows: RailRow[] = [];
    let month = '';
    grouped.forEach((r, i) => {
        const key = r.kind === 'day' ? r.date : r.kind === 'gap' ? r.to : '';
        const m = key.slice(0, 7);
        if (i > 0 && m && m !== month) rows.push({ kind: 'month', label: `${Number(m.slice(5))}월`, key: m });
        if (m) month = m;
        rows.push(r);
    });

    return { rows, more: Math.max(0, newest.length - limit), reachedStart: newest.length <= limit };
}

function Marker({ label }: { label: string }) {
    return (
        <View style={styles.marker}>
            <Text style={styles.markerText}>{label}</Text>
        </View>
    );
}

function RailNode({ status, index }: { status: DayKind; index: number }) {
    if (status === 'done') {
        return (
            <Animated.View
                entering={index < 10 ? ZoomIn.delay(100 + index * 50).springify().damping(12) : undefined}
                style={[styles.dot, styles.dotDone]}
            >
                <Ionicons name="checkmark" size={14} color={V4.onRed} />
            </Animated.View>
        );
    }
    if (status === 'missed') {
        return (
            <View style={[styles.dot, styles.dotMissed]}>
                <Ionicons name="close" size={14} color={V4.red} />
            </View>
        );
    }
    return (
        <View style={styles.halo}>
            <View style={[styles.dot, styles.dotToday]} />
        </View>
    );
}

function DayCard({ row, index }: { row: Extract<RailRow, { kind: 'day' }>; index: number }) {
    const [open, setOpen] = useState(false);
    const n = row.checkIns.length;
    const isToday = row.date === ymdLocal(new Date());
    const when = `${dayLabel(row.date)}${isToday && row.status === 'done' ? ' · 오늘' : ''}`;

    let title: string;
    let sub: string | null = null;
    if (row.status === 'done') {
        title = `${row.checkIns[0].actionTitle || '체크인'}${n > 1 ? ` 외 ${n - 1}개` : ''}`;
        sub = row.streak >= 2 ? `${row.streak}일 연속` : null;
    } else if (row.status === 'today') {
        title = '오늘';
        sub = '아직 체크인 전이에요';
    } else {
        title = '미완주';
        sub = '이날은 체크인 기록이 없어요';
    }

    return (
        <Animated.View
            entering={index < 10 ? FadeInDown.delay(index * 50).springify().damping(18) : undefined}
            style={styles.dayRow}
        >
            <View style={styles.nodeCol}>
                <RailNode status={row.status} index={index} />
            </View>
            <Card
                padding={14}
                style={styles.dayCard}
                onPress={n > 0 ? () => (n === 1 ? openFeedback(row.checkIns[0]) : setOpen((v) => !v)) : undefined}
            >
                <Text style={styles.when}>{when}</Text>
                <Text style={[styles.dayTitle, row.status === 'missed' && styles.dayTitleMissed]} numberOfLines={2}>{title}</Text>
                {!!sub && <Text style={styles.daySub}>{sub}</Text>}
                {open && (
                    <View style={styles.dayList}>
                        {row.checkIns.map((c) => (
                            <Press key={c.checkInId} scale={0.98} onPress={() => openFeedback(c)} style={styles.dayItem}>
                                <Text style={styles.dayItemTime}>{clock(c.checkinTime) || ' '}</Text>
                                <Text style={styles.dayItemTitle} numberOfLines={1}>{c.actionTitle || '체크인'}</Text>
                                <Ionicons name="chevron-forward" size={14} color={V4.ink4} />
                            </Press>
                        ))}
                    </View>
                )}
            </Card>
        </Animated.View>
    );
}

/** 타임라인 · 날짜별 — 오늘(NOW)부터 첫 체크인(START)까지 하루씩 내려간다 */
export function CheckInDayRail({ items }: { items: CheckInFeedItem[] }) {
    const [limit, setLimit] = useState(DAY_PAGE);
    const { rows, more, reachedStart } = useMemo(() => buildRail(items, limit), [items, limit]);

    if (rows.length === 0) {
        return <EmptyCard icon="calendar-outline" title="아직 체크인 기록이 없어요" sub="오늘의 체크인을 시작하면 날짜별로 쌓여요" />;
    }

    let n = 0;
    return (
        <View style={styles.railWrap}>
            <View style={styles.railBar} pointerEvents="none" />
            <Marker label="NOW" />
            {rows.map((r) => {
                if (r.kind === 'month') {
                    return <Text key={`m-${r.key}`} style={styles.month}>{r.label}</Text>;
                }
                if (r.kind === 'gap') {
                    const i = n++;
                    return (
                        <Animated.View
                            key={`g-${r.to}`}
                            entering={i < 10 ? FadeInDown.delay(i * 50).springify().damping(18) : undefined}
                            style={styles.dayRow}
                        >
                            <View style={styles.nodeCol}>
                                <RailNode status="missed" index={i} />
                            </View>
                            <Card padding={14} style={styles.dayCard}>
                                <Text style={styles.when}>{`${dayLabel(r.from)} ~ ${dayLabel(r.to)}`}</Text>
                                <Text style={[styles.dayTitle, styles.dayTitleMissed]}>{`미완주 ${r.n}일`}</Text>
                                <Text style={styles.daySub}>이 기간엔 체크인 기록이 없어요</Text>
                            </Card>
                        </Animated.View>
                    );
                }
                return <DayCard key={r.date} row={r} index={n++} />;
            })}
            {more > 0 ? (
                <Press scale={0.97} onPress={() => setLimit((v) => v + DAY_PAGE)} style={[styles.more, styles.moreRail]}>
                    <Text style={styles.moreText}>{`이전 날짜 더 보기 · ${more}일`}</Text>
                </Press>
            ) : null}
            {reachedStart && <Marker label="START" />}
        </View>
    );
}

const styles = StyleSheet.create({
    entry: { flexDirection: 'row', gap: 10 },
    rail: { width: 24, alignItems: 'center' },
    railLine: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: V4.surface2 },
    railLineEnd: { bottom: '90%' },
    node: {
        width: 22, height: 22, borderRadius: 11, marginTop: 14,
        backgroundColor: V4.surface2, alignItems: 'center', justifyContent: 'center',
    },
    nodeOn: { backgroundColor: V4.red },
    card: { flex: 1, marginBottom: 12, gap: 4 },
    when: { ...T.caption, color: V4.ink3 },
    title: { ...T.h, color: V4.ink },
    note: { ...T.small, color: V4.ink2 },
    value: { ...T.small, color: V4.ink2 },
    photo: { width: '100%', height: 150, borderRadius: R4.md, marginTop: 6, backgroundColor: V4.surface },
    ai: {
        flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
        backgroundColor: V4.redSoft, borderRadius: R4.sm, paddingHorizontal: 10, paddingVertical: 8,
    },
    aiText: { flex: 1, ...T.small, color: V4.ink },
    more: {
        alignItems: 'center', justifyContent: 'center', minHeight: 46, marginLeft: 34,
        borderRadius: R4.full, backgroundColor: V4.bg,
    },
    moreText: { ...T.small, color: V4.ink2 },

    railWrap: { gap: 10 },
    railBar: { position: 'absolute', left: 17, top: 12, bottom: 12, width: 2, borderRadius: 1, backgroundColor: V4.coral, opacity: 0.55 },
    marker: { alignSelf: 'flex-start', backgroundColor: V4.ink, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4 },
    markerText: { ...T.caption, fontSize: 10.5, letterSpacing: 1, color: V4.bg },
    month: { ...T.bodyB, color: V4.ink2, marginLeft: 48, marginTop: 4 },
    dayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    nodeCol: { width: 36, alignItems: 'center', paddingTop: 12 },
    dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: V4.bg },
    dotDone: { backgroundColor: V4.red },
    dotMissed: { borderWidth: 2, borderColor: V4.red },
    dotToday: { borderWidth: 2, borderColor: V4.red },
    halo: { width: 36, height: 36, borderRadius: 18, marginTop: -4, backgroundColor: V4.redTint, alignItems: 'center', justifyContent: 'center' },
    dayCard: { flex: 1, gap: 2 },
    dayTitle: { ...T.h, color: V4.ink, marginTop: 2 },
    dayTitleMissed: { color: V4.red },
    daySub: { ...T.small, color: V4.ink2 },
    dayList: { marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    dayItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
    dayItemTime: { ...T.caption, color: V4.ink3, width: 62 },
    dayItemTitle: { flex: 1, ...T.bodyB, color: V4.ink },
    moreRail: { marginLeft: 48 },
});
