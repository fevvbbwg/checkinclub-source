import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import {
    rise,
    SectionTitle,
    SettingRow,
    SettingsCard,
    Toggle,
} from '@components/ui/profile/settings/SettingsKit';
import { R4, T, V4 } from '@/constants/v4';
import { submitDataRequest } from '@/services/reportService';

const SCOPES = [
    { key: 'public', label: '공개', desc: '모든 사람이 볼 수 있어요' },
    { key: 'crew', label: '크루 멤버만', desc: '크루 멤버가 볼 수 있어요' },
    { key: 'private', label: '비공개', desc: '나만 볼 수 있어요' },
] as const;

export default function PrivacySettingsScreen() {
    const [visibility, setVisibility] = useState<string>('public');
    const [feedPublic, setFeedPublic] = useState(true);
    const [statsPublic, setStatsPublic] = useState(true);
    const [crewPublic, setCrewPublic] = useState(true);
    const [allowMessage, setAllowMessage] = useState(true);
    const [requesting, setRequesting] = useState(false);
    const [requestMessage, setRequestMessage] = useState('');

    const requestData = async (type: 'EXPORT' | 'DELETE') => {
        if (requesting) return;
        setRequesting(true); setRequestMessage('');
        try {
            await submitDataRequest(type, type === 'EXPORT' ? '내 데이터 내보내기 요청' : '회원 탈퇴 및 데이터 삭제 요청');
            setRequestMessage(type === 'EXPORT' ? '내보내기 요청을 관리자에게 보냈어요.' : '회원 탈퇴 요청을 관리자에게 보냈어요.');
        } catch (error: any) {
            setRequestMessage(error?.response?.data?.message || '요청을 보내지 못했어요. 다시 시도해 주세요.');
        } finally { setRequesting(false); }
    };

    const confirmDelete = () => {
        if (Platform.OS === 'web') {
            if ((globalThis as any).confirm('계정 삭제 요청을 관리자에게 보낼까요?')) void requestData('DELETE');
            return;
        }
        Alert.alert('회원 탈퇴를 요청할까요?', '관리자가 계정과 기록을 삭제해요. 삭제한 기록은 되돌릴 수 없어요.', [
            { text: '취소', style: 'cancel' },
            { text: '요청하기', style: 'destructive', onPress: () => void requestData('DELETE') },
        ]);
    };

    return (
        <Screen showBack title="개인정보 설정">
            <Animated.View entering={rise(0)}>
                <SectionTitle title="프로필 공개 범위" />
            </Animated.View>
            {SCOPES.map((s, i) => (
                <Animated.View key={s.key} entering={rise(i + 1)}>
                    <ScopeCard
                        label={s.label}
                        desc={s.desc}
                        selected={visibility === s.key}
                        onPress={() => setVisibility(s.key)}
                    />
                </Animated.View>
            ))}

            <Animated.View entering={rise(4)}>
                <SectionTitle title="활동 공개 설정" />
            </Animated.View>
            <Animated.View entering={rise(4)}>
                <SettingsCard>
                    <SettingRow first title="활동 피드 공개" sub="내 체크인 활동을 공개" right={<Toggle value={feedPublic} onValueChange={setFeedPublic} />} />
                    <SettingRow title="통계 공개" sub="레이스 통계 및 기록 공개" right={<Toggle value={statsPublic} onValueChange={setStatsPublic} />} />
                    <SettingRow title="크루 목록 공개" sub="가입한 크루 공개" right={<Toggle value={crewPublic} onValueChange={setCrewPublic} />} />
                    <SettingRow title="메시지 허용" sub="다른 사용자가 메시지를 보낼 수 있어요" right={<Toggle value={allowMessage} onValueChange={setAllowMessage} />} />
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(5)}>
                <SectionTitle title="데이터 관리" />
            </Animated.View>
            <Animated.View entering={rise(5)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="내 데이터 내보내기 요청"
                        chevron
                        disabled={requesting}
                        onPress={() => void requestData('EXPORT')}
                    />
                    <SettingRow
                        title="회원 탈퇴 및 데이터 삭제 요청"
                        chevron
                        disabled={requesting}
                        onPress={confirmDelete}
                    />
                </SettingsCard>
                {!!requestMessage && <Text accessibilityRole="alert" style={styles.requestMessage}>{requestMessage}</Text>}
            </Animated.View>
        </Screen>
    );
}

/** 범위마다 카드 한 장. 고른 카드만 빨간 테두리와 채운 점이 붙는다 */
function ScopeCard({ label, desc, selected, onPress }: { label: string; desc: string; selected: boolean; onPress: () => void }) {
    return (
        <Card padding={0} style={[styles.scope, selected && styles.scopeOn]}>
            <Press
                scale={0.98}
                haptic="select"
                onPress={onPress}
                style={styles.scopeRow}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
            >
                <View style={styles.flex}>
                    <Text style={styles.title}>{label}</Text>
                    <Text style={styles.sub}>{desc}</Text>
                </View>
                <View style={[styles.radio, selected && styles.radioOn]}>
                    {selected && (
                        <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)} style={styles.radioDot} />
                    )}
                </View>
            </Press>
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    scope: { borderWidth: 1.5, borderColor: 'transparent', marginTop: -4 },
    scopeOn: { borderColor: V4.red },
    scopeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    title: { ...T.bodyB, color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 1 },
    radio: {
        width: 22, height: 22, borderRadius: R4.full, borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center',
    },
    radioOn: { borderColor: V4.red },
    radioDot: { width: 22, height: 22, borderRadius: R4.full, backgroundColor: V4.red },
    requestMessage: { ...T.small, color: V4.ink2, marginTop: 8, marginLeft: 4 },
});
