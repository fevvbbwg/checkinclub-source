import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated from 'react-native-reanimated';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Button from '@components/v4/Button';
import ChikiSays from '@components/coach/ChikiSays';
import Radio from '@components/coach/Radio';
import { rise, SectionTitle, SettingRow, SettingsCard, Toggle } from '@components/ui/profile/settings/SettingsKit';
import type { CoachStyle } from '@/types/coach';
import { T, V4 } from '@/constants/v4';

// 미리 듣기 문장은 말투 예시일 뿐, 사용자 기록에서 나온 숫자가 아니다
const STYLES: { style: CoachStyle; label: string; sub: string; sample: string }[] = [
    { style: 'WARM', label: '다정하게', sub: '위로가 필요할 때 · 기본값', sample: '오늘도 바빴죠. 가장 가벼운 할 일 하나만 같이 해요.' },
    { style: 'FIRM', label: '단호하게', sub: '자꾸 미루는 편이면', sample: '어제도 미뤘어요. 오늘 첫 할 일은 꼭 끝내세요.' },
    { style: 'DATA', label: '데이터 중심', sub: '근거를 보고 움직이는 편이면', sample: '이번 주 완료 3개예요. 하나 더 하면 지난주를 넘어요.' },
];

export default function CoachStyleScreen() {
    const [saved, setSaved] = useState<CoachStyle | null>(null);
    const [style, setStyle] = useState<CoachStyle>('WARM');
    const [consent, setConsent] = useState<boolean | null>(null);
    const [learning, setLearning] = useState<boolean | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [consentError, setConsentError] = useState<string | null>(null);

    useFocusEffect(useCallback(() => {
        coachService.getStyle().then((s) => { setSaved(s); setStyle(s); }).catch(() => setSaved('WARM'));
        coachService.getConsent()
            .then((c) => { setConsent(c.trainingConsent); setLearning(c.chatLearning !== false); })
            .catch(() => { setConsent(false); setLearning(true); });
    }, []));

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            setSaved(await coachService.setStyle(style));
            if (router.canGoBack()) router.back();
            else router.replace('/coach' as any);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    // 스위치는 바로 반영하고, 실패하면 되돌린다
    const toggleConsent = async (next: boolean) => {
        setConsent(next);
        setConsentError(null);
        try {
            const result = await coachService.setConsent(next);
            setConsent(result.trainingConsent);
        } catch (e) {
            setConsent(!next);
            setConsentError(errorMessage(e, '바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        }
    };

    const toggleLearning = async (next: boolean) => {
        setLearning(next);
        setConsentError(null);
        try {
            const result = await coachService.setChatLearning(next);
            setLearning(result.chatLearning);
        } catch (e) {
            setLearning(!next);
            setConsentError(errorMessage(e, '바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        }
    };

    if (saved == null) {
        return <Screen showBack title="코칭 스타일"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    const current = STYLES.find((s) => s.style === style) ?? STYLES[0];

    return (
        <Screen showBack title="코칭 스타일">
            <Animated.View entering={rise(0)}>
                <ChikiSays label="미리 듣기" mood="happy" text={current.sample} />
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <SectionTitle icon="chatbubble-ellipses" title="체키의 말투" />
                <SettingsCard>
                    {STYLES.map((s, i) => {
                        const on = style === s.style;
                        return (
                            <SettingRow
                                key={s.style}
                                first={i === 0}
                                title={s.label}
                                sub={s.sub}
                                right={<Radio on={on} />}
                                onPress={() => setStyle(s.style)}
                            />
                        );
                    })}
                </SettingsCard>
                <Text style={styles.hint}>대화와 오늘의 브리핑 한마디에 바로 적용돼요</Text>
            </Animated.View>

            {!!error && <Text style={styles.error}>{error}</Text>}
            <Button label="이 스타일로 저장" icon="checkmark" onPress={save} loading={saving} disabled={style === saved} />

            <Animated.View entering={rise(2)}>
                <SectionTitle icon="shield-checkmark" title="AI와 내 기록" />
                <SettingsCard>
                    <SettingRow
                        first
                        title="AI 학습에 기록 쓰기"
                        sub="비식별 처리한 대화·브리핑 기록으로 체키를 더 낫게 만들어요. 끄면 지난 기록도 학습에서 빠져요."
                        right={consent == null
                            ? <ActivityIndicator size="small" color={V4.ink3} />
                            : <Toggle value={consent} onValueChange={toggleConsent} />}
                    />
                    <SettingRow
                        title="대화에서 배우기"
                        sub="대화에서 생활 리듬이나 선호를 기억해 다음 답변에 써요. 건강이나 돈 이야기는 기억하지 않아요."
                        right={learning == null
                            ? <ActivityIndicator size="small" color={V4.ink3} />
                            : <Toggle value={learning} onValueChange={toggleLearning} />}
                    />
                </SettingsCard>
                {!!consentError && <Text style={styles.error}>{consentError}</Text>}
                <Text style={styles.hint}>
                    기억한 내용은 '체키가 아는 나'에서 보고 지울 수 있어요. 학습 동의와 상관없이, 대화와 브리핑을 만들 때는 체키가 고른 근거 몇 줄이 외부 AI 모델로 전달돼요. 캘린더 일정 제목은 보내지 않아요.
                </Text>
            </Animated.View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    spinner: { marginTop: 80 },
    hint: { ...T.small, color: V4.ink3, marginTop: 8, marginHorizontal: 4 },
    error: { ...T.small, color: V4.red, textAlign: 'center' },
});
