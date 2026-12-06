import React, { useEffect, useState } from 'react';
import Animated from 'react-native-reanimated';

import Screen from '@components/v4/Screen';
import profileService from '@services/profileService';
import { rise, SectionTitle, SettingRow, SettingsCard, StatusDot } from '@components/ui/profile/settings/SettingsKit';
import { V4 } from '@/constants/v4';

/** 로그아웃 · 탈퇴는 프로필과 개인정보 설정이 맡고, 여기선 계정 정보만 보여 준다 */
export default function AccountSettingsScreen() {
    const [email, setEmail] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        profileService.getMyProfile()
            .then((p) => { if (alive) setEmail(p.email || null); })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, []);

    const sub = email ?? (failed ? '이메일을 불러오지 못했어요' : '불러오는 중');

    return (
        <Screen showBack title="계정 관리">
            <Animated.View entering={rise(0)}>
                <SectionTitle title="기본 정보" />
            </Animated.View>
            <Animated.View entering={rise(1)}>
                <SettingsCard>
                    <SettingRow
                        first
                        title="계정 이메일"
                        sub={sub}
                        right={email ? <StatusDot text="등록됨" /> : failed ? <StatusDot text="확인 안 됨" color={V4.ink3} /> : undefined}
                    />
                </SettingsCard>
            </Animated.View>
        </Screen>
    );
}
