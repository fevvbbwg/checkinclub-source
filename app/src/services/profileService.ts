import { API_BASE_URL } from '@/services/api';
import api from './api';
import { FeedActivity, ProfileResponse } from '../types/profile';

const SERVER_BASE_URL = API_BASE_URL;

const getMyProfile = async (): Promise<ProfileResponse> => {
    try {
        const response = await api.get('/profile/me');
        return response.data.data;
    } catch (error) {
        console.log('프로필 정보를 불러오는데 실패했습니다:', error);
        throw error;
    }
};

const updateProfile = async (data: {
    nickname?: string | null;
    profileImageUrl?: string | null;
    userHandle?: string | null;
    vehicleName?: string | null;
}): Promise<ProfileResponse> => {
    const response = await api.patch('/profile/me', data);
    return response.data.data;
};

const uploadProfileImage = async (photoUri: string): Promise<string> => {
    const formData = new FormData();
    const filename = photoUri.split('/').pop();
    const match = /\.(\w+)$/.exec(filename || '');
    const type = match ? `image/${match[1]}` : 'image/jpeg';
    formData.append('file', { uri: photoUri, name: filename || `profile_${Date.now()}.jpg`, type } as any);

    const response = await api.post('/files/profile-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });

    const imagePath = response.data.data.imageUrl;
    return imagePath.startsWith('http') ? imagePath : `${SERVER_BASE_URL}${imagePath}`;
};

const getMyFeed = async (): Promise<FeedActivity[]> => {
    try {
        return [];
    } catch (error) {
        console.log('피드 정보를 불러오는데 실패했습니다:', error);
        throw error;
    }
};

const profileService = {
    getMyProfile,
    updateProfile,
    uploadProfileImage,
    getMyFeed,
};

export default profileService;