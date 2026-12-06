import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
    Extrapolation,
    FadeInDown,
    interpolate,
    SharedValue,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useSharedValue,
    ZoomIn,
} from 'react-native-reanimated';
import Press, { haptic } from '@components/v4/Press';
import { resolveImageUrl } from '@utils/image';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, S4, T, V4 } from '@/constants/v4';
import { CoachCard, dayOf, EmptyCard, cleanFeedback, md, openFeedback } from './recordKit';

/** 필름은 다크 모드에서도 검은 필름이다 — 바탕 토큰을 쓰지 않는다 */
const FILM = '#0C0C0E';
const HOLE = '#E9E9EC';
const FILM_DATE = '#9C9CA6';
const FILM_TITLE = '#FAFAFA';

const FRAME_W = 150;
const FRAME_GAP = 10;
const STEP = FRAME_W + FRAME_GAP;
const PAGE = 20;

const byNewest = (a: CheckInFeedItem, b: CheckInFeedItem) =>
    `${b.checkinDate}${b.checkinTime ?? ''}`.localeCompare(`${a.checkinDate}${a.checkinTime ?? ''}`);

export function usePhotos(items: CheckInFeedItem[]) {
    return useMemo(() => items.filter((i) => !!i.proofImageUrl).sort(byNewest), [items]);
}

function NoPhotos() {
    return <EmptyCard icon="camera-outline" title="아직 사진 인증이 없어요" sub="사진으로 인증하면 여기에 쌓여요" />;
}

/* ------------------------------------------------------------ 스트립 */

function Holes({ count }: { count: number }) {
    return (
        <View style={styles.holes}>
            {Array.from({ length: count }, (_, i) => <View key={i} style={styles.hole} />)}
        </View>
    );
}

function Frame({ item, index, x, picked, onPick }: {
    item: CheckInFeedItem;
    index: number;
    x: SharedValue<number>;
    picked: boolean;
    onPick: (i: number) => void;
}) {
    // 가운데 칸만 또렷하고 양옆은 살짝 어둡다
    const anim = useAnimatedStyle(() => ({
        opacity: interpolate(x.value, [(index - 2) * STEP, index * STEP, (index + 2) * STEP], [0.55, 1, 0.55], Extrapolation.CLAMP),
    }));
    return (
        <Press scale={0.95} haptic="select" onPress={() => onPick(index)}>
            <Animated.View style={[styles.frame, anim]}>
                <Image source={{ uri: resolveImageUrl(item.proofImageUrl) }} style={[styles.frameImg, picked && styles.frameImgOn]} resizeMode="cover" />
                <Text style={styles.frameDate}>{md(dayOf(item))}</Text>
                <Text style={styles.frameTitle} numberOfLines={1}>{item.actionTitle}</Text>
            </Animated.View>
        </Press>
    );
}

/** 필름 스트립 — 검은 필름이 옆으로 흐르고, 고른 칸의 AI 피드백이 아래에 뜬다 */
export function FilmStrip({ items }: { items: CheckInFeedItem[] }) {
    const shots = usePhotos(items);
    const { width } = useWindowDimensions();
    const x = useSharedValue(0);
    const [current, setCurrent] = useState(0);
    const onScroll = useAnimatedScrollHandler((e) => {
        x.value = e.contentOffset.x;
    });
    const scrollRef = React.useRef<any>(null);

    if (shots.length === 0) return <NoPhotos />;

    const contentW = Math.max(width, shots.length * STEP + 20);
    const holes = Math.ceil(contentW / 16);
    const shot = shots[Math.min(current, shots.length - 1)];
    const advice = cleanFeedback(shot.aiFeedback) || shot.note?.trim() || '이 기록엔 AI 피드백이 없어요. 사진만 남겼어요.';

    const pick = (i: number) => {
        setCurrent(i);
        scrollRef.current?.scrollTo({ x: Math.max(0, i * STEP - (width - FRAME_W) / 2 + 10), animated: true });
    };

    return (
        <View style={styles.stripWrap}>
            <Text style={styles.caption}>사진 인증 {shots.length}장 · 옆으로 넘겨 보세요</Text>
            <View style={styles.film}>
                <Animated.ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    decelerationRate="fast"
                    snapToInterval={STEP}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    onMomentumScrollEnd={(e) => {
                        const i = Math.round(e.nativeEvent.contentOffset.x / STEP);
                        if (i !== current) {
                            haptic('select');
                            setCurrent(Math.min(i, shots.length - 1));
                        }
                    }}
                >
                    <View style={{ width: contentW }}>
                        <Holes count={holes} />
                        <View style={styles.frames}>
                            {shots.map((it, i) => (
                                <Frame key={it.checkInId} item={it} index={i} x={x} picked={i === current} onPick={pick} />
                            ))}
                        </View>
                        <Holes count={holes} />
                    </View>
                </Animated.ScrollView>
            </View>

            <Animated.View key={shot.checkInId} entering={FadeInDown.springify().damping(16)}>
                <CoachCard
                    label="AI 피드백"
                    line={advice}
                    action="자세히 보기"
                    onAction={() => openFeedback(shot)}
                />
            </Animated.View>
        </View>
    );
}

/* ---------------------------------------------------------- 폴라로이드 */

const TILT = [-2.4, 1.8, 1.6, -1.8];

/** 폴라로이드 — 두 줄로 살짝 기울여 붙인 사진. 메모 첫 줄이 손글씨 자리에 들어간다 */
export function FilmPolaroids({ items }: { items: CheckInFeedItem[] }) {
    const shots = usePhotos(items);
    const [limit, setLimit] = useState(PAGE);
    if (shots.length === 0) return <NoPhotos />;

    return (
        <View>
            <View style={styles.polGrid}>
                {shots.slice(0, limit).map((it, i) => (
                    <Animated.View
                        key={it.checkInId}
                        entering={i < 8 ? ZoomIn.delay(i * 60).springify().damping(14) : undefined}
                        style={[styles.polCell, { transform: [{ rotate: `${TILT[i % 4]}deg` }] }]}
                    >
                        <Press scale={0.95} onPress={() => openFeedback(it)} style={[styles.polaroid, S4.card]}>
                            <Image source={{ uri: resolveImageUrl(it.proofImageUrl) }} style={styles.polImg} resizeMode="cover" />
                            <Text style={styles.polText} numberOfLines={1}>
                                {it.note?.split('\n')[0]?.trim() || it.actionTitle}
                            </Text>
                            <Text style={styles.polDate}>{md(dayOf(it))}</Text>
                        </Press>
                    </Animated.View>
                ))}
            </View>
            {shots.length > limit && <More left={shots.length - limit} onPress={() => setLimit((n) => n + PAGE)} />}
        </View>
    );
}

/* -------------------------------------------------------------- 그리드 */

/** 그리드 — 달마다 세 칸씩. 누르면 그 기록의 AI 피드백으로 */
export function FilmGrid({ items }: { items: CheckInFeedItem[] }) {
    const shots = usePhotos(items);
    const { width } = useWindowDimensions();
    const [limit, setLimit] = useState(PAGE * 3);
    const year = new Date().getFullYear();
    const cell = Math.floor((width - 40 - 12) / 3);

    const months = useMemo(() => {
        const out: { key: string; label: string; list: CheckInFeedItem[] }[] = [];
        shots.slice(0, limit).forEach((it) => {
            const key = dayOf(it).slice(0, 7);
            const [y, m] = key.split('-').map(Number);
            let g = out[out.length - 1];
            if (!g || g.key !== key) {
                g = { key, label: y === year ? `${m}월` : `${y}년 ${m}월`, list: [] };
                out.push(g);
            }
            g.list.push(it);
        });
        return out;
    }, [shots, limit, year]);

    if (shots.length === 0) return <NoPhotos />;

    let n = 0;
    return (
        <View style={styles.gridWrap}>
            {months.map((g) => (
                <View key={g.key} style={styles.month}>
                    <Text style={styles.monthLabel}>{g.label}</Text>
                    <View style={styles.grid}>
                        {g.list.map((it) => {
                            const i = n++;
                            return (
                                <Animated.View key={it.checkInId} entering={i < 9 ? FadeInDown.delay(i * 40).springify().damping(18) : undefined}>
                                    <Press scale={0.94} onPress={() => openFeedback(it)}>
                                        <Image
                                            source={{ uri: resolveImageUrl(it.proofImageUrl) }}
                                            style={[styles.gridImg, { width: cell, height: cell }]}
                                            resizeMode="cover"
                                            accessibilityLabel={`${md(dayOf(it))} ${it.actionTitle}`}
                                        />
                                    </Press>
                                </Animated.View>
                            );
                        })}
                    </View>
                </View>
            ))}
            {shots.length > limit && <More left={shots.length - limit} onPress={() => setLimit((v) => v + PAGE * 3)} />}
        </View>
    );
}

function More({ left, onPress }: { left: number; onPress: () => void }) {
    return (
        <Press scale={0.97} onPress={onPress} style={styles.more}>
            <Text style={styles.moreText}>사진 더 보기 · {left}장</Text>
        </Press>
    );
}

const styles = StyleSheet.create({
    stripWrap: { gap: 14 },
    caption: { ...T.small, color: V4.ink2 },
    film: { marginHorizontal: -20, backgroundColor: FILM, paddingVertical: 8 },
    holes: { flexDirection: 'row', gap: 8, paddingHorizontal: 6, height: 10, overflow: 'hidden' },
    hole: { width: 8, height: 8, borderRadius: 2, backgroundColor: HOLE },
    frames: { flexDirection: 'row', gap: FRAME_GAP, paddingHorizontal: 10, paddingVertical: 10 },
    frame: { width: FRAME_W, gap: 2 },
    frameImg: { width: FRAME_W, height: 116, borderRadius: 8, marginBottom: 6, borderWidth: 2, borderColor: FILM },
    frameImgOn: { borderColor: V4.red },
    frameDate: { ...T.caption, color: FILM_DATE },
    frameTitle: { ...T.bodyB, color: FILM_TITLE },

    polGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16, paddingTop: 4 },
    polCell: { width: '48%' },
    polaroid: { backgroundColor: V4.bg, padding: 8, paddingBottom: 12, borderRadius: 6, gap: 2 },
    polImg: { width: '100%', aspectRatio: 1, borderRadius: 4, backgroundColor: V4.surface, marginBottom: 8 },
    polText: { ...T.bodyB, color: V4.ink },
    polDate: { ...T.caption, color: V4.ink3 },

    gridWrap: { gap: 18 },
    month: { gap: 10 },
    monthLabel: { ...T.h, color: V4.ink },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    gridImg: { borderRadius: R4.sm, backgroundColor: V4.surface },

    more: {
        alignItems: 'center', justifyContent: 'center', minHeight: 46, marginTop: 16,
        borderRadius: R4.full, backgroundColor: V4.bg,
    },
    moreText: { ...T.small, color: V4.ink2 },
});

