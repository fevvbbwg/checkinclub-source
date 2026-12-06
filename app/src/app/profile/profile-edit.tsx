import React, { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useEditProfile } from '@hooks/profile/useEditProfile';
import Aura from '@components/v4/Aura';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import ErrorState from '@components/v4/state/ErrorState';
import { L4, R4, T, V4 } from '@/constants/v4';
import IconButton from '@components/v4/IconButton';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';

type Field = 'nickname' | 'handle' | 'vehicle' | null;

const rise = (i: number) => FadeInDown.delay(80 + i * 60).springify().damping(18).stiffness(170);

function Need({ required }: { required: boolean }) {
    return (
        <View style={[styles.need, required && styles.needOn]}>
            <Text style={[styles.needText, required && styles.needTextOn]}>{required ? '필수' : '선택'}</Text>
        </View>
    );
}

/** 프로필 편집. 저장은 하단 버튼 하나 — 바뀐 게 있을 때만 빨갛게 켜진다. */
export default function ProfileEditScreen() {
    const insets = useSafeAreaInsets();
    const [focus, setFocus] = useState<Field>(null);
    const { supervisor } = useSupervisor();

    const {
        loading, error, loadProfile, saving,
        nickname, setNickname,
        userHandle, setUserHandle,
        vehicleName, setVehicleName,
        displayImageUri,
        hasChanges, pickImage, save,
    } = useEditProfile();

    if (loading) {
        return (
            <View style={[styles.root, styles.center]}>
                <ActivityIndicator color={V4.red} />
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.root}>
                <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                    <IconButton icon="chevron-back" onPress={() => router.back()} />
                    <Text style={styles.barTitle}>프로필 편집</Text>
                    <View style={styles.iconSlot} />
                </View>
                <ErrorState fill title="프로필을 불러오지 못했어요" onRetry={loadProfile} />
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <Aura height={insets.top + 280} />

            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                    <IconButton icon="chevron-back" onPress={() => router.back()} />
                    <Text style={styles.barTitle}>프로필 편집</Text>
                    <View style={styles.iconSlot} />
                </View>

                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.scroll}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* 사진 — 없으면 내 감독관이 대신 선다. 새로 고르면 살짝 튀어 들어온다 */}
                    <Animated.View entering={rise(0)} style={styles.photo}>
                        <Press onPress={pickImage} scale={0.95} style={styles.avatarWrap} accessibilityLabel="사진 변경">
                            {displayImageUri ? (
                                <Animated.View key={displayImageUri} entering={ZoomIn.springify().damping(14).stiffness(220)}>
                                    <Image source={{ uri: displayImageUri }} style={styles.avatar} />
                                </Animated.View>
                            ) : (
                                <Supervisor config={supervisor} size={AVATAR} interactive={false} />
                            )}
                        </Press>
                        <Press onPress={pickImage} scale={0.94} hitSlop={8}>
                            <Text style={styles.photoHint}>사진 변경</Text>
                        </Press>
                    </Animated.View>

                    <Animated.View entering={rise(1)} style={styles.block}>
                        <View style={styles.labelRow}>
                            <Text style={styles.label}>닉네임</Text>
                            <Need required />
                        </View>
                        <View style={[styles.field, focus === 'nickname' && styles.fieldFocus]}>
                            <TextInput
                                style={styles.input}
                                value={nickname}
                                onChangeText={setNickname}
                                placeholder="닉네임을 입력해 주세요"
                                placeholderTextColor={V4.ink4}
                                maxLength={20}
                                returnKeyType="next"
                                onFocus={() => setFocus('nickname')}
                                onBlur={() => setFocus(null)}
                            />
                            {focus === 'nickname' && <Text style={styles.counter}>{nickname.length}/20</Text>}
                        </View>
                    </Animated.View>

                    <Animated.View entering={rise(2)} style={styles.block}>
                        <View style={styles.labelRow}>
                            <Text style={styles.label}>핸들</Text>
                        </View>
                        <View style={[styles.field, focus === 'handle' && styles.fieldFocus]}>
                            <Text style={styles.at}>@</Text>
                            <TextInput
                                style={styles.input}
                                value={userHandle}
                                onChangeText={(v) => setUserHandle(v.replace(/[^a-zA-Z0-9_.]/g, ''))}
                                placeholder="handle"
                                placeholderTextColor={V4.ink4}
                                maxLength={30}
                                autoCapitalize="none"
                                returnKeyType="next"
                                onFocus={() => setFocus('handle')}
                                onBlur={() => setFocus(null)}
                            />
                        </View>
                        {focus === 'handle' && (
                            <Text style={styles.infoText}>영문, 숫자, 밑줄(_), 점(.)만 쓸 수 있어요.</Text>
                        )}
                    </Animated.View>

                    <Animated.View entering={rise(3)} style={styles.block}>
                        <View style={styles.labelRow}>
                            <Text style={styles.label}>차량 이름</Text>
                            <Need required={false} />
                        </View>
                        <View style={[styles.field, focus === 'vehicle' && styles.fieldFocus]}>
                            <TextInput
                                style={styles.input}
                                value={vehicleName}
                                onChangeText={setVehicleName}
                                placeholder="내 차량 이름을 정해 보세요"
                                placeholderTextColor={V4.ink4}
                                maxLength={30}
                                returnKeyType="done"
                                onFocus={() => setFocus('vehicle')}
                                onBlur={() => setFocus(null)}
                            />
                            {focus === 'vehicle' && <Text style={styles.counter}>{vehicleName.length}/30</Text>}
                        </View>
                    </Animated.View>
                </ScrollView>

                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    <Button
                        label="변경사항 저장"
                        loading={saving}
                        disabled={!hasChanges}
                        onPress={() => save(() => router.back())}
                    />
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const AVATAR = 104;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },
    center: { alignItems: 'center', justifyContent: 'center' },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
    iconSlot: { width: 40 },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, color: V4.ink },

    scroll: { paddingHorizontal: L4.pad, paddingTop: 12, paddingBottom: 24, gap: 22 },

    photo: { alignItems: 'center', gap: 12, paddingVertical: 8 },
    avatarWrap: { width: AVATAR, height: AVATAR },
    avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: V4.bg },
    photoHint: { ...T.bodyB, color: V4.ink },

    block: { gap: 10 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { ...T.bodyB, color: V4.ink },
    need: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R4.full },
    needOn: { backgroundColor: V4.redSoft },
    needText: { ...T.caption, fontSize: 11, color: V4.ink3 },
    needTextOn: { color: V4.red },

    field: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        height: 54, paddingHorizontal: 16,
        borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.bg,
        borderWidth: 1.5, borderColor: 'transparent',
    },
    // 입력 중인 칸만 빨간 테두리가 생긴다
    fieldFocus: { borderColor: V4.red },
    at: { ...T.body, color: V4.ink, marginRight: -8 },
    input: { flex: 1, ...T.body, color: V4.ink, padding: 0 },
    counter: { ...T.caption, color: V4.ink4 },

    infoText: { ...T.caption, color: V4.ink3, paddingHorizontal: 4 },

    footer: { paddingHorizontal: L4.pad, paddingTop: 12 },
});
