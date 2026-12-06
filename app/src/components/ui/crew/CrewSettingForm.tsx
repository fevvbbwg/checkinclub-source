import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, {
    FadeIn,
    FadeOut,
    LinearTransition,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { R4, Spring, T, V4 } from '@/constants/v4';
import { CrewScreen, fullImageUrl, MemberFace, Pill, rise } from './CrewKit';
import CrewNoticeTab2 from './CrewNoticeTab2';

interface CrewSettingsFormProps {
    crewId?: number;
    isLeader?: boolean;
    formState: {
        crewName: string; setCrewName: (val: string) => void;
        crewCategory: string; setCrewCategory: (val: string) => void;
        crewDescription: string; setCrewDescription: (val: string) => void;
        isPublic: boolean; setIsPublic: (val: boolean) => void;
    };
    members: any[];
    inviteState: {
        inviteCode: string;
        inviteLoading: boolean;
    };
    dangerButtonText: string;
    loading?: boolean;
    actions: {
        handleGoBack: () => void;
        handleUpdateCrewInfo: () => void;
        handleKickMember: (id: number, name: string) => void;
        handleDeleteCrew: () => void;
        handleCreateInviteCode: () => void;
        handleCopyInviteCode: () => void;
        handleShareInviteCode: () => void;
    };
}

type Section = 'info' | 'members' | 'invite' | 'notice';

/** 설정 한 줄. 누르면 아래로 펼쳐지고 화살표가 스프링으로 돌아 내려간다 */
function SettingRow({ title, sub, open, onPress, first }: {
    title: string; sub?: string; open: boolean; onPress: () => void; first?: boolean;
}) {
    const r = useSharedValue(open ? 1 : 0);
    useEffect(() => {
        r.value = withSpring(open ? 1 : 0, Spring.bouncy);
    }, [open, r]);
    const chev = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 90}deg` }] }));
    return (
        <Press
            scale={0.98}
            onPress={onPress}
            style={[styles.row, !first && styles.rowLine]}
            accessibilityState={{ expanded: open }}
        >
            <View style={styles.flex}>
                <Text style={styles.rowTitle}>{title}</Text>
                {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
            </View>
            <Animated.View style={chev}>
                <Ionicons name="chevron-forward" size={18} color={V4.ink} />
            </Animated.View>
        </Press>
    );
}

export default function CrewSettingsForm({
    crewId,
    isLeader = false,
    formState,
    members,
    inviteState,
    dangerButtonText,
    actions,
}: CrewSettingsFormProps) {
    const {
        crewName, setCrewName,
        crewCategory, setCrewCategory,
        crewDescription, setCrewDescription,
        isPublic, setIsPublic,
    } = formState;
    const [focus, setFocus] = useState<string | null>(null);
    const [open, setOpen] = useState<Section | null>(null);
    const toggle = (s: Section) => setOpen((p) => (p === s ? null : s));

    const field = (key: string, extra?: object) => [styles.field, extra, focus === key && styles.fieldFocus];
    const focusProps = (key: string) => ({ onFocus: () => setFocus(key), onBlur: () => setFocus(null) });

    const panel = (key: Section, body: React.ReactNode) =>
        open === key ? (
            <Animated.View key={key} entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={styles.panel}>
                {body}
            </Animated.View>
        ) : null;

    return (
        <CrewScreen title="크루 설정" onBack={actions.handleGoBack}>
            <Animated.View entering={rise(0)} layout={LinearTransition.springify().damping(20)}>
                <Card padding={18} style={styles.listCard}>
                    <SettingRow first title="크루 정보 수정" sub="이름 · 소개 · 공개 범위" open={open === 'info'} onPress={() => toggle('info')} />
                    {panel('info', (
                        <View style={styles.form}>
                            <View style={field('name')}>
                                <TextInput style={styles.input} value={crewName} onChangeText={setCrewName}
                                    placeholder="크루 이름" placeholderTextColor={V4.ink3} {...focusProps('name')} />
                            </View>
                            <View style={field('cat')}>
                                <TextInput style={styles.input} value={crewCategory} onChangeText={setCrewCategory}
                                    placeholder="크루 카테고리" placeholderTextColor={V4.ink3} {...focusProps('cat')} />
                            </View>
                            <View style={field('desc', styles.memo)}>
                                <TextInput style={[styles.input, styles.memoInput]} value={crewDescription} onChangeText={setCrewDescription}
                                    multiline placeholder="크루 소개" placeholderTextColor={V4.ink3} {...focusProps('desc')} />
                            </View>
                            <View style={styles.switchRow}>
                                <View style={styles.flex}>
                                    <Text style={styles.switchLabel}>공개 크루</Text>
                                    <Text style={styles.rowSub}>크루 찾기에 보이고 누구나 볼 수 있어요</Text>
                                </View>
                                <Switch
                                    value={isPublic}
                                    onValueChange={setIsPublic}
                                    trackColor={{ false: V4.surface2, true: V4.red }}
                                    ios_backgroundColor={V4.surface2}
                                />
                            </View>
                            <Button label="정보 수정하기" onPress={actions.handleUpdateCrewInfo} />
                        </View>
                    ))}

                    <SettingRow title="멤버 관리" sub={`멤버 ${members.length}명`} open={open === 'members'} onPress={() => toggle('members')} />
                    {panel('members', (
                        <View>
                            {members.map((member, i) => {
                                const leader = member.role === '리더';
                                return (
                                    <View key={member.id ?? i} style={[styles.memberRow, i > 0 && styles.rowLine]}>
                                        <MemberFace uri={fullImageUrl(member.profileImageUrl)} seed={member.id ?? member.name} size={40} />
                                        <Text style={styles.memberName} numberOfLines={1}>{member.name}</Text>
                                        <Pill label={member.role} tone={leader ? 'acc' : 'plain'} />
                                        {isLeader && !leader && !member.isMe ? (
                                            <Press scale={0.92} style={styles.kick} onPress={() => actions.handleKickMember(member.id, member.name)}>
                                                <Text style={styles.kickText}>강퇴</Text>
                                            </Press>
                                        ) : null}
                                    </View>
                                );
                            })}
                        </View>
                    ))}

                    <SettingRow title="멤버 초대" sub="초대코드를 만들어 공유해요" open={open === 'invite'} onPress={() => toggle('invite')} />
                    {panel('invite', (
                        <View style={styles.form}>
                            <Button
                                label={inviteState.inviteLoading ? '초대코드 만드는 중' : '초대코드 만들기'}
                                icon="key-outline"
                                variant="secondary"
                                onPress={actions.handleCreateInviteCode}
                                loading={inviteState.inviteLoading}
                                disabled={inviteState.inviteLoading}
                            />
                            {inviteState.inviteCode ? (
                                <Animated.View entering={FadeIn.duration(240)} style={styles.codeBox}>
                                    <Text style={styles.codeLabel}>만든 초대코드</Text>
                                    <Text style={styles.code} selectable>{inviteState.inviteCode}</Text>
                                    <View style={styles.codeActions}>
                                        <Press scale={0.94} style={styles.codeBtn} onPress={actions.handleCopyInviteCode}>
                                            <Ionicons name="copy-outline" size={15} color={V4.ink} />
                                            <Text style={styles.codeBtnText}>복사하기</Text>
                                        </Press>
                                        <Press scale={0.94} haptic="medium" style={[styles.codeBtn, styles.codeBtnRed]} onPress={actions.handleShareInviteCode}>
                                            <Ionicons name="share-outline" size={15} color={V4.onRed} />
                                            <Text style={[styles.codeBtnText, styles.codeBtnTextRed]}>공유하기</Text>
                                        </Press>
                                    </View>
                                </Animated.View>
                            ) : null}
                        </View>
                    ))}

                    {crewId ? (
                        <>
                            <SettingRow title="공지 관리" sub={isLeader ? '쓰기 · 고정 · 수정' : undefined} open={open === 'notice'} onPress={() => toggle('notice')} />
                            {panel('notice', <CrewNoticeTab2 crewId={crewId} isLeader={isLeader} />)}
                        </>
                    ) : null}
                </Card>
            </Animated.View>

            {/* 나가기 · 삭제는 빨간 면이 아니라 빨간 글자 — 실수로 누르기 쉬운 자리에 주목을 몰지 않는다 */}
            <Animated.View entering={rise(1)} layout={LinearTransition.springify().damping(20)}>
                <Press scale={0.97} haptic="medium" style={styles.danger} onPress={actions.handleDeleteCrew}>
                    <Text style={styles.dangerText}>{dangerButtonText}</Text>
                </Press>
            </Animated.View>
        </CrewScreen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    listCard: { paddingVertical: 6 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingVertical: 12 },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowTitle: { ...T.bodyB, fontSize: 16, lineHeight: 22, color: V4.ink },
    rowSub: { ...T.small, fontSize: 13, color: V4.ink3, marginTop: 2 },

    panel: { paddingBottom: 14 },
    form: { gap: 10 },
    field: {
        borderRadius: R4.md, backgroundColor: V4.surface,
        borderWidth: 1.5, borderColor: 'transparent',
        paddingHorizontal: 14, paddingVertical: 13,
    },
    // 입력 중인 칸만 테두리가 생긴다 — 회색 면에서 흰 면으로 떠오르듯
    fieldFocus: { backgroundColor: V4.bg, borderColor: V4.red },
    input: { ...T.body, color: V4.ink, padding: 0 },
    memo: { minHeight: 96 },
    memoInput: { minHeight: 68, textAlignVertical: 'top' },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
    switchLabel: { ...T.bodyB, color: V4.ink },

    memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    memberName: { flex: 1, ...T.bodyB, color: V4.ink },
    kick: {
        borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 7,
        borderWidth: 1, borderColor: V4.line,
    },
    kickText: { ...T.caption, color: V4.red },

    codeBox: { backgroundColor: V4.surface, borderRadius: R4.md, padding: 16, gap: 6 },
    codeLabel: { ...T.caption, color: V4.ink3 },
    code: { ...T.num, letterSpacing: 2, color: V4.ink },
    codeActions: { flexDirection: 'row', gap: 8, marginTop: 6 },
    codeBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: V4.bg, borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 9,
    },
    codeBtnRed: { backgroundColor: V4.red },
    codeBtnText: { ...T.caption, color: V4.ink },
    codeBtnTextRed: { color: V4.onRed },

    danger: { alignItems: 'center', justifyContent: 'center', height: 54 },
    dangerText: { ...T.btn, fontSize: 16, color: V4.red },
});
