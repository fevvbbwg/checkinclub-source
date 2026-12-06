import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import Animated from 'react-native-reanimated';

import Screen from '@components/v4/Screen';
import {
    rise,
    SectionTitle,
    SettingRow,
    SettingsCard,
    StatusDot,
    Toggle,
    Value,
} from '@components/ui/profile/settings/SettingsKit';
import notificationService, { NotificationSettings } from '@services/notificationService';
import { V4 } from '@/constants/v4';

const hourLabel = (h: number) => (h < 12 ? `오전 ${h === 0 ? 12 : h}시` : `오후 ${h === 12 ? 12 : h - 12}시`);

export default function NotificationSettingsScreen() {
    const [settings, setSettings] = useState<NotificationSettings | null>(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            setFailed(false);
            setSettings(await notificationService.getSettings());
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => { void load(); }, [load]);

    // 먼저 화면을 바꾸고, 저장이 실패하면 되돌린다
    const update = async (patch: Partial<Pick<NotificationSettings, 'checkinReminder' | 'reportAlert'>>) => {
        if (!settings || saving) return;
        const before = settings;
        setSettings({ ...settings, ...patch });
        setSaving(true);
        try {
            setSettings(await notificationService.updateSettings(patch));
        } catch {
            setSettings(before);
            Alert.alert('저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
        } finally {
            setSaving(false);
        }
    };

    if (!settings) {
        return (
            <Screen showBack title="알림 설정">
                {failed ? (
                    <SettingsCard>
                        <SettingRow first title="알림 설정을 불러오지 못했어요" sub="눌러서 다시 시도" onPress={load} />
                    </SettingsCard>
                ) : (
                    <View style={{ paddingTop: 40 }}><ActivityIndicator color={V4.red} /></View>
                )}
            </Screen>
        );
    }

    const slot = settings.reminderHour != null
        ? `${hourLabel(settings.reminderHour)} · ${settings.reminderBand ?? ''}`
        : null;

    return (
        <Screen showBack title="알림 설정">
            <Animated.View entering={rise(0)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="이 기기 푸시"
                        sub={settings.pushRegistered ? '알림이 휴대폰으로 와요' : '알림 권한을 켜면 휴대폰으로도 받아요. 알림함에는 그대로 쌓여요'}
                        right={settings.pushRegistered
                            ? <StatusDot text="연결됨" />
                            : <StatusDot text="꺼짐" color={V4.ink3} />}
                    />
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <SectionTitle title="체크인 알림" icon="alarm" />
            </Animated.View>
            <Animated.View entering={rise(1)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="체크인 리마인더"
                        sub="남은 체크인이 있을 때만, 하루 최대 3번"
                        right={<Toggle value={settings.checkinReminder} onValueChange={(v) => update({ checkinReminder: v })} />}
                    />
                    <SettingRow
                        title="내 시간대 알림"
                        sub={slot
                            ? '지난 리포트에서 체크인이 가장 많았던 시간대예요'
                            : '리포트에 기록이 쌓이면 잘 되는 시간대에 맞춰 보내요. 그 전엔 정오에 현황을 알려요'}
                        right={<Value text={slot ?? '정오 12시'} strong={!!slot} />}
                        disabled={!settings.checkinReminder}
                    />
                    <SettingRow title="모닝 브리핑" sub="오늘 할 체크인 개수" right={<Value text="오전 8시" />} disabled={!settings.checkinReminder} />
                    <SettingRow title="피트인 경고" sub="하나도 안 했을 때만" right={<Value text="오후 10시" />} disabled={!settings.checkinReminder} />
                </SettingsCard>
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <SectionTitle title="AI 리포트 알림" icon="document-text" />
            </Animated.View>
            <Animated.View entering={rise(2)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="리포트 알림"
                        sub="AI가 분석한 한 줄 요약을 보내요"
                        right={<Toggle value={settings.reportAlert} onValueChange={(v) => update({ reportAlert: v })} />}
                    />
                    <SettingRow title="주간 리포트 도착" sub="지난주 나의 유형과 처방" right={<Value text="월 오전 9시" />} disabled={!settings.reportAlert} />
                    <SettingRow title="중간 점검" sub="지난주와 이번 주 비교" right={<Value text="목 오후 8시" />} disabled={!settings.reportAlert} />
                    <SettingRow title="완주 리포트" sub="레이스가 끝나면" right={<Value text="완주 다음 날" />} disabled={!settings.reportAlert} />
                </SettingsCard>
            </Animated.View>
        </Screen>
    );
}
