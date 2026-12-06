import profileService from '@services/profileService';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FeedActivity, ProfileResponse } from '../../types/profile';

const PROFILE_FALLBACK: ProfileResponse = {
    userId: 0,
    username: 'guest',
    nickname: 'Profile',
    email: '',
    profileImageUrl: null,
    userHandle: '@guest',
    vehicleLevel: 1,
    vehicleName: 'Starter',
    totalDistance: 0,
    currentStreak: 0,
    longestStreak: 0,
    energy: 0,
    currentXp: 0,
    maxXp: 1000,
    completedCheckinsCount: 0,
    activeGoalsCount: 0,
    completedGoalsCount: 0,
    stats: [
        { value: '0', label: 'Streak' },
        { value: '0', label: 'Check-ins' },
        { value: '0', label: 'Active Goals' },
        { value: '0', label: 'Completed Goals' },
    ],
    crews: [],
    mostActiveCrew: null,
};

export const useProfile = () => {
    const [activeTab, setActiveTab] = useState<'crew' | 'feed'>('crew');
    const [profile, setProfile] = useState<ProfileResponse>(PROFILE_FALLBACK);
    const [feedActivities, setFeedActivities] = useState<FeedActivity[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const loadProfile = useCallback(async () => {
        try {
            setLoading(true);
            setError(false);

            const [profileResult, feedResult] = await Promise.allSettled([
                profileService.getMyProfile(),
                profileService.getMyFeed(),
            ]);

            if (profileResult.status === 'fulfilled' && profileResult.value) {
                setProfile({
                    ...PROFILE_FALLBACK,
                    ...profileResult.value,
                    stats: profileResult.value.stats?.length
                        ? profileResult.value.stats
                        : PROFILE_FALLBACK.stats,
                    crews: profileResult.value.crews ?? [],
                });
            } else {
                setProfile(PROFILE_FALLBACK);
                setError(true);
            }

            if (feedResult.status === 'fulfilled') {
                setFeedActivities(feedResult.value ?? []);
            } else {
                setFeedActivities([]);
            }
        } catch (e) {
            setProfile(PROFILE_FALLBACK);
            setFeedActivities([]);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadProfile();
        }, [loadProfile])
    );

    return {
        activeTab,
        setActiveTab,
        profile,
        feedActivities,
        loading,
        error,
        loadProfile,
    };
};
