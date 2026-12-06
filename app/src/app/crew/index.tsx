import React from 'react';
import { View } from 'react-native';

import DetailCrewView from '@components/ui/crew/DetailCrewView';
import { useMyCrew } from '@hooks/crew/useMyCrew';
import MainBottomNav from '@components/common/MainButtonNav';

export default function MyCrewScreen() {
    const crewLogic = useMyCrew();

    return (
        <View style={{ flex: 1 }}>
            <DetailCrewView {...crewLogic} />
            <MainBottomNav currentTab="crew" />
        </View>
    );
}
