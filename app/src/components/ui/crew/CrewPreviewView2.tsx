import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Supervisor from '@components/supervisor/Supervisor';
import { RACERS } from '@components/supervisor/config';
import { S4, T, V4 } from '@/constants/v4';
import {
    CrewScreen,
    MemberFace,
    monthDay,
    rise,
    Row,
    SectionHead,
    StatTiles,
    statusLabel,
    useThemeLabels,
} from './CrewKit';

/** 가입 전 크루 미리보기. 들어올지 정하는 화면이라 숫자 · 목표 · 함께 달릴 사람만 또렷하게 보여준다. */
export default function CrewPreviewView2(props: any) {
    const { loading, crewDetail, listItem, actions } = props;
    const themeLabel = useThemeLabels();
    const [fav, setFav] = useState(false);

    if (loading && !crewDetail) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
            </View>
        );
    }

    const c = crewDetail ?? {};
    const li = (listItem ?? {}) as any;
    const name = c.name || li.crewName || '크루';
    const members: any[] = Array.isArray(c.members) ? c.members : [];
    const count = members.length || li.currentMembersCount || 0;
    const max = li.maxMembers ?? 0;
    const avg = members.length ? Math.round(members.reduce((s, m) => s + (m.progress ?? 0), 0) / members.length) : null;
    const status = c.status ?? li.status;
    const eyebrow = [statusLabel(status), themeLabel(li.trackTheme)].filter(Boolean).join(' · ');
    const isMember = members.some((m) => m.isMe);
    const description = c.description || li.description;

    const info: { k: string; v: string }[] = [
        li.recruitEndDate ? { k: '모집', v: `${monthDay(li.recruitEndDate)}까지` } : null,
        li.startDate ? { k: '시작', v: monthDay(li.startDate) } : null,
        max ? { k: '정원', v: `${max}명` } : null,
    ].filter(Boolean) as { k: string; v: string }[];

    const stats = [
        { value: max ? `${count}/${max}` : `${count}`, label: '멤버' },
        li.startDate ? { value: monthDay(li.startDate).replace('월 ', '.').replace('일', ''), label: '시작일' } : null,
        avg != null ? { value: `${avg}%`, label: '평균 달성' } : null,
    ].filter(Boolean) as { value: string; label: string }[];

    const top = [...members].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0));

    let i = 0;
    return (
        <CrewScreen
            onBack={actions?.handleGoBack}
            footer={
                <View style={styles.footer}>
                    <Press
                        scale={0.88}
                        haptic="select"
                        onPress={() => setFav((v) => !v)}
                        style={[styles.favBtn, S4.card, fav && styles.favBtnOn]}
                        accessibilityLabel="관심 크루"
                    >
                        {fav ? (
                            <Animated.View key="on" entering={ZoomIn.springify().damping(10).stiffness(260)}>
                                <Ionicons name="heart" size={22} color={V4.red} />
                            </Animated.View>
                        ) : (
                            <Ionicons name="heart-outline" size={22} color={V4.ink2} />
                        )}
                    </Press>
                    {isMember ? (
                        <Button
                            label="크루 대시보드 열기"
                            onPress={() => router.replace({ pathname: '/crew/DetailCrewScreen', params: { id: String(c.crewId ?? li.crewId) } })}
                            style={styles.joinBtn}
                        />
                    ) : (
                        <Button label="참여 신청하기" onPress={actions?.handleJoinCrew} style={styles.joinBtn} />
                    )}
                </View>
            }
        >
            <Animated.View entering={rise(i++)} style={styles.crowd}>
                <Supervisor config={RACERS[0]} size={80} interactive={false} />
                <Supervisor config={RACERS[3]} size={80} interactive={false} style={styles.crowdMid} />
                <Supervisor config={RACERS[1]} size={80} interactive={false} style={styles.crowdMid} />
            </Animated.View>

            <Animated.View entering={rise(i++)} style={styles.titleBlock}>
                {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
                <Text style={styles.title}>{name}</Text>
                {!!description && <Text style={styles.desc}>{description}</Text>}
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <StatTiles items={stats} />
            </Animated.View>

            {!!li.crewGoal && li.crewGoal !== name && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18}>
                        <SectionHead inCard title="함께 달릴 목표" />
                        <Text style={styles.goal}>{li.crewGoal}</Text>
                        <Text style={styles.goalSub}>들어오면 감독관이 이 목표에 맞춰 내 코스를 짜 줘요.</Text>
                    </Card>
                </Animated.View>
            )}

            {info.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18}>
                        <SectionHead inCard title="크루 안내" />
                        <View style={styles.dl}>
                            {info.map((r) => (
                                <View key={r.k} style={styles.dlRow}>
                                    <Text style={styles.dt}>{r.k}</Text>
                                    <Text style={styles.dd}>{r.v}</Text>
                                </View>
                            ))}
                        </View>
                    </Card>
                </Animated.View>
            )}

            {top.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18} style={styles.listCard}>
                        <SectionHead inCard title="멤버" right={top.length > 5 ? `${top.length}명` : undefined} />
                        {top.slice(0, 5).map((m, k) => (
                            <Row
                                key={m.id ?? k}
                                first={k === 0}
                                left={<MemberFace seed={m.id ?? m.name} me={!!m.isMe} size={44} />}
                                title={m.name ?? '멤버'}
                                sub={`달성 ${Math.round(m.progress ?? 0)}%`}
                            />
                        ))}
                    </Card>
                </Animated.View>
            )}
        </CrewScreen>
    );
}

const styles = StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: V4.page },

    crowd: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', paddingTop: 8, paddingBottom: 18 },
    crowdMid: { marginLeft: -16 },

    titleBlock: { paddingHorizontal: 4, gap: 6 },
    eyebrow: { ...T.bodyB, fontSize: 13.5, color: V4.ink2 },
    title: { ...T.title, fontSize: 26, lineHeight: 34, color: V4.ink },
    desc: { ...T.body, fontSize: 15, lineHeight: 22, color: V4.ink2 },

    goal: { ...T.bodyB, fontSize: 16, lineHeight: 23, color: V4.ink, marginTop: 6 },
    goalSub: { ...T.small, color: V4.ink3, marginTop: 6 },

    dl: { gap: 10, marginTop: 8 },
    dlRow: { flexDirection: 'row', alignItems: 'center' },
    dt: { width: 64, ...T.small, fontSize: 13.5, color: V4.ink3 },
    dd: { flex: 1, ...T.bodyB, color: V4.ink },

    listCard: { paddingBottom: 8 },

    footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    favBtn: {
        width: 56, height: 56, borderRadius: 28, backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center',
    },
    favBtnOn: { backgroundColor: V4.redSoft },
    joinBtn: { flex: 1, height: 56 },
});
