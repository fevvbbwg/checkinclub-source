import React from 'react';
import { View } from 'react-native';
import DetailCrewView from '@components/ui/crew/DetailCrewView';
import { useMyCrew } from '@hooks/crew/useMyCrew';

export default function DetailCrewScreen() {
    const detailLogic = useMyCrew();

    return (
        <View style={{ flex: 1 }}>
            <DetailCrewView {...detailLogic} />
        </View>
    );
}
