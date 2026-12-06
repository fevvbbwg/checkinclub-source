import React from 'react';
import { useFindCrew } from '@hooks/crew/useFindCrew';
import FindCrewView from '@components/ui/crew/CrewFindView';
import {View} from "react-native";
import MainBottomNav from "@components/common/MainButtonNav";


export default function FindCrewScreen() {
    const crewLogic = useFindCrew();

    return (
        <View style={{ flex: 1 }}>
            <FindCrewView {...crewLogic} />
            <MainBottomNav currentTab="crew" />
        </View>

    );
}
