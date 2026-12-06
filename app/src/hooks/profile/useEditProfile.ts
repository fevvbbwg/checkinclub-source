import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import profileService from '@services/profileService';
import { ProfileResponse } from '../../types/profile';
import { resolveImageUrl } from '@utils/image';

export const useEditProfile = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [profile, setProfile] = useState<ProfileResponse | null>(null);

    const [nickname, setNickname] = useState('');
    const [userHandle, setUserHandle] = useState('');
    const [vehicleName, setVehicleName] = useState('');
    const [localImageUri, setLocalImageUri] = useState<string | null>(null);
    const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);

    const loadProfile = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await profileService.getMyProfile();
            setProfile(data);
            setNickname(data.nickname ?? '');
            setUserHandle((data.userHandle ?? '').replace(/^@/, ''));
            setVehicleName(data.vehicleName ?? '');
            setExistingImageUrl(resolveImageUrl(data.profileImageUrl) || null);
        } catch {
            setError('프로필을 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    const pickImage = useCallback(async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('권한 필요', '사진첩 접근 권한이 필요합니다.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
        });
        if (!result.canceled) {
            setLocalImageUri(result.assets[0].uri);
        }
    }, []);

    const save = useCallback(async (onSuccess: () => void) => {
        if (!nickname.trim()) {
            Alert.alert('입력 오류', '닉네임을 입력해주세요.');
            return;
        }
        try {
            setSaving(true);

            let profileImageUrl: string | null = null;
            if (localImageUri) {
                profileImageUrl = await profileService.uploadProfileImage(localImageUri);
            }

            const originalHandle = (profile?.userHandle ?? '').replace(/^@/, '');
            const updated = await profileService.updateProfile({
                nickname: nickname.trim(),
                userHandle: userHandle.trim() !== originalHandle ? userHandle.trim() || null : null,
                vehicleName: vehicleName.trim() !== (profile?.vehicleName ?? '') ? vehicleName.trim() || null : null,
                profileImageUrl,
            });

            setProfile(updated);
            setNickname(updated.nickname ?? '');
            setUserHandle((updated.userHandle ?? '').replace(/^@/, ''));
            setVehicleName(updated.vehicleName ?? '');
            setExistingImageUrl(resolveImageUrl(updated.profileImageUrl) || null);
            setLocalImageUri(null);

            Alert.alert('저장 완료', '프로필이 업데이트됐어요.', [
                { text: '확인', onPress: onSuccess },
            ]);
        } catch {
            Alert.alert('오류', '저장에 실패했어요. 다시 시도해주세요.');
        } finally {
            setSaving(false);
        }
    }, [nickname, userHandle, vehicleName, localImageUri, profile]);

    const displayImageUri = localImageUri ?? existingImageUrl ?? null;
    const avatarLetter = (profile?.nickname?.trim().charAt(0) || '?').toUpperCase();
    const hasChanges =
        nickname.trim() !== (profile?.nickname ?? '') ||
        userHandle.trim() !== (profile?.userHandle ?? '').replace(/^@/, '') ||
        vehicleName.trim() !== (profile?.vehicleName ?? '') ||
        localImageUri !== null;

    return {
        loading,
        error,
        loadProfile,
        saving,
        nickname, setNickname,
        userHandle, setUserHandle,
        vehicleName, setVehicleName,
        displayImageUri,
        avatarLetter,
        hasChanges,
        pickImage,
        save,
    };
};
