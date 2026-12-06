import React from 'react';
import { View } from 'react-native';

import CrewSettingsForm from '@components/ui/crew/CrewSettingForm';
import { useCrewSettings } from '@hooks/crew/useCrewSetting';

export default function CrewSettingsScreen() {

    const settingsLogic = useCrewSettings();

    return (
        <View style={{ flex: 1 }}>
            <CrewSettingsForm {...settingsLogic} />
        </View>
    );
}
