import React from 'react';
import { router } from 'expo-router';
import OnboardingFlow from '@components/ui/onboarding/OnboardingFlow';
import { storage } from '@utils/storage';
import { goalDraft, GoalDraft } from '@utils/goalDraft';

export default function OnboardingScreen() {
    const finish = async (draft: GoalDraft | null) => {
        if (draft) await goalDraft.save(draft);
        await storage.setHasSeenOnboarding();
        router.replace('/login/LoginScreen');
    };

    return <OnboardingFlow onFinish={finish} />;
}
