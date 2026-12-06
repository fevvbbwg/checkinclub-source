import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import {
    CardTitle,
    IconTile,
    rise,
    SettingRow,
    SettingsCard,
    StatusDot,
    Toggle,
} from '@components/ui/profile/settings/SettingsKit';
import { useCalendarConnection } from '@hooks/calendar/useCalendarConnection';
import { CalendarSummary } from '@/types/calendar';
import { R4, T, V4 } from '@/constants/v4';

const BLUE = '#4D8DFF';
const PURPLE = '#B05CE0';

// 서버가 서울 시각 LocalDateTime 으로 준다 — 시간대를 붙이지 않고 글자 그대로 읽는다
const parseSynced = (value: string | null) => {
    const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    return { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5] };
};

const formatSyncedAt = (value: string | null) => {
    const t = parseSynced(value);
    if (!t) return '아직 동기화 전';
    const now = new Date();
    const today = now.getFullYear() === t.y && now.getMonth() + 1 === t.mo && now.getDate() === t.d;
    const ampm = t.h < 12 ? '오전' : '오후';
    const h12 = t.h % 12 === 0 ? 12 : t.h % 12;
    const time = `${ampm} ${h12}:${String(t.mi).padStart(2, '0')}`;
    return today ? `오늘 ${time}` : `${t.mo}월 ${t.d}일 ${time}`;
};

/** 마지막 동기화가 얼마나 지났는지 — 기기 시각과 서울 시각이 같다고 본다 */
const freshness = (value: string | null) => {
    const t = parseSynced(value);
    if (!t) return null;
    const mins = Math.max(0, Math.round((Date.now() - new Date(t.y, t.mo - 1, t.d, t.h, t.mi).getTime()) / 60000));
    if (mins < 1440) {
        const ago = mins < 1 ? '방금' : mins < 60 ? `${mins}분 전에` : `${Math.floor(mins / 60)}시간 전에`;
        return { text: `${ago} 동기화했어요.`, tag: '최신' };
    }
    return { text: `${Math.floor(mins / 1440)}일 전 일정이에요. 동기화하면 AI가 최신 일정을 봐요`, tag: '오래됨' };
};

const STATUS_LABEL = {
    ACTIVE: { text: '연결됨', color: V4.ok },
    ERROR: { text: '동기화 오류', color: V4.coral },
    REVOKED: { text: '권한 만료', color: V4.red },
} as const;

export default function CalendarSettingsScreen() {
    const { status, loading, busy, connect, sync, disconnect, setAutoRegister } = useCalendarConnection();
    const [allowWrites, setAllowWrites] = useState(true);
    const [summary, setSummary] = useState<CalendarSummary | null>(null);

    const confirmDisconnect = () => {
        Alert.alert('캘린더 연결을 해제할까요?', '이미 등록한 일정은 캘린더에 남아요.', [
            { text: '취소', style: 'cancel' },
            { text: '해제', style: 'destructive', onPress: disconnect },
        ]);
    };

    const runSync = async () => {
        const result = await sync();
        if (result) setSummary(result);
    };

    if (loading) {
        return (
            <Screen showBack title="캘린더 연동">
                <ActivityIndicator color={V4.red} style={styles.loader} />
            </Screen>
        );
    }

    const connected = !!status?.connected;
    const revoked = status?.status === 'REVOKED';
    const badge = status?.status ? STATUS_LABEL[status.status] : null;
    const fresh = freshness(status?.lastSyncedAt ?? null);

    if (!connected) {
        return (
            <Screen showBack title="캘린더 연동">
                <Animated.View entering={rise(0)} style={styles.intro}>
                    <Ionicons name="calendar-outline" size={36} color={V4.ink} />
                    <Text style={styles.introTitle}>Google 캘린더</Text>
                    <Text style={styles.introDesc}>빈 시간에 맞춰 코스를 짜요. 실행 시간도 캘린더에 등록해요.</Text>
                </Animated.View>

                <Animated.View entering={rise(1)}>
                    <Button
                        label="Google 캘린더 연결"
                        loading={busy === 'connect'}
                        onPress={() => connect(allowWrites)}
                    />
                </Animated.View>

                <Animated.View entering={rise(2)}>
                    <SettingsCard>
                        <CardTitle title="연결하면 달라져요" />
                        <SettingRow
                            first
                            left={<IconTile icon="ellipsis-vertical" color={PURPLE} />}
                            title="빈 시간 분석"
                            sub="리포트와 브리핑이 일정을 함께 봐요"
                        />
                        <SettingRow
                            left={<IconTile icon="calendar" color={BLUE} />}
                            title="실행 시간 자동 등록"
                            sub="‘CheckInClub’ 캘린더에만 써요 · 쓰기 권한 필요"
                            right={<Toggle value={allowWrites} onValueChange={setAllowWrites} />}
                        />
                    </SettingsCard>
                </Animated.View>

                <Animated.View entering={rise(3)}>
                    <Text style={styles.note}>일정 제목은 읽지 않고 바쁜 시간대만 봐요.</Text>
                </Animated.View>
            </Screen>
        );
    }

    return (
        <Screen showBack title="캘린더 연동">
            <Animated.View entering={rise(0)}>
                <Card padding={16} style={styles.gap}>
                    <View style={styles.head}>
                        <IconTile icon="calendar" color={BLUE} size={40} />
                        <View style={styles.flex}>
                            <Text style={styles.headTitle}>Google 캘린더</Text>
                            <Text style={styles.headSub} numberOfLines={1}>
                                {revoked ? '권한이 철회됐어요' : status?.writeGranted ? '연결됨 · 읽기와 등록 권한' : '연결됨 · 읽기 권한'}
                            </Text>
                        </View>
                        {badge && <StatusDot text={badge.text} color={badge.color} />}
                    </View>

                    {!!status?.googleEmail && <Pair label="Google 계정" value={status.googleEmail} />}
                    <Pair label="마지막 동기화" value={formatSyncedAt(status?.lastSyncedAt ?? null)} />
                    {summary && (
                        <>
                            <Pair label={`앞으로 ${summary.rangeDays}일 일정`} value={`${summary.eventCount}개`} />
                            <Pair label="빡빡한 날" value={summary.heavyDays.length ? `${summary.heavyDays.length}일` : '없음'} />
                        </>
                    )}

                    {revoked ? (
                        <>
                            <View style={styles.ev}>
                                <Text style={styles.evText}>Google 에서 권한이 철회됐어요. 다시 연결해야 일정을 읽을 수 있어요.</Text>
                            </View>
                            <Button
                                label="다시 연결"
                                loading={busy === 'connect'}
                                onPress={() => connect(status?.writeGranted ?? true)}
                            />
                        </>
                    ) : (
                        <>
                            {fresh && (
                                <View style={styles.ev}>
                                    <Text style={styles.evText}>{fresh.text}</Text>
                                    <Text style={styles.evTag}>{fresh.tag}</Text>
                                </View>
                            )}
                            <Button label="지금 동기화" loading={busy === 'sync'} onPress={runSync} />
                        </>
                    )}
                </Card>
            </Animated.View>

            {/* 어떤 정보가 넘어가는지 먼저 안심시킨다 */}
            <Animated.View entering={rise(1)}>
                <Card padding={0} style={styles.ai}>
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Defs>
                            <LinearGradient id="calAi" x1="0" y1="0" x2="0" y2="110" gradientUnits="userSpaceOnUse">
                                <Stop offset="0" stopColor={V4.red} stopOpacity={0.12} />
                                <Stop offset="1" stopColor={V4.red} stopOpacity={0} />
                            </LinearGradient>
                        </Defs>
                        <Rect width="100%" height="100%" fill="url(#calAi)" />
                    </Svg>
                    <Text style={styles.aiTitle}>AI가 보는 내 일정</Text>
                    <Text style={styles.aiBody}>제목은 보지 않고 바쁜 시간과 빈 시간만 봐요.</Text>
                </Card>
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <SettingsCard>
                    <CardTitle title="일정 등록" icon="settings" color={BLUE} />
                    <SettingRow
                        first
                        title="실행 시간 자동 등록"
                        sub="코스 일정을 내 캘린더에 넣어요"
                        right={
                            <Toggle
                                value={!!status?.autoRegisterEnabled}
                                onValueChange={setAutoRegister}
                                disabled={!status?.writeGranted || revoked || busy === 'settings'}
                            />
                        }
                    />
                    {!status?.writeGranted && !revoked && (
                        <SettingRow
                            title="쓰기 권한 추가"
                            sub="지금은 읽기만 허용돼 있어요"
                            chevron
                            onPress={() => connect(true)}
                        />
                    )}
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(3)}>
                <SettingsCard>
                    <CardTitle title="내 일정" icon="calendar" color={BLUE} />
                    <SettingRow
                        first
                        title="연결 해제"
                        sub="이미 등록한 일정은 캘린더에 남아요"
                        chevron
                        disabled={busy === 'disconnect'}
                        onPress={confirmDisconnect}
                    />
                </SettingsCard>
            </Animated.View>
        </Screen>
    );
}

function Pair({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.pair}>
            <Text style={styles.pairLabel}>{label}</Text>
            <Text style={styles.pairValue} numberOfLines={1}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    loader: { marginTop: 48 },
    gap: { gap: 12 },

    intro: { alignItems: 'center', gap: 8, paddingTop: 8, paddingBottom: 6 },
    introTitle: { ...T.title, color: V4.ink, marginTop: 6 },
    introDesc: { ...T.body, color: V4.ink2, textAlign: 'center', paddingHorizontal: 12 },
    note: { ...T.small, color: V4.ink3, textAlign: 'center' },

    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headTitle: { ...T.h, fontFamily: 'WantedSans-Bold', color: V4.ink },
    headSub: { ...T.small, color: V4.ink3, marginTop: 1 },

    pair: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
    pairLabel: { ...T.body, color: V4.ink2 },
    pairValue: { ...T.bodyB, color: V4.ink, flexShrink: 1 },

    ev: {
        flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8,
        backgroundColor: V4.surface, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10,
    },
    evText: { ...T.small, color: V4.ink, flex: 1 },
    evTag: { ...T.caption, color: V4.ink3 },

    ai: { paddingHorizontal: 18, paddingVertical: 16, gap: 6, overflow: 'hidden', borderRadius: R4.card },
    aiTitle: { ...T.h, fontSize: 18, lineHeight: 24, fontFamily: 'WantedSans-Bold', color: V4.ink },
    aiBody: { ...T.body, color: V4.ink2 },
});
