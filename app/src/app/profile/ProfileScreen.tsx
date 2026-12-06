import React from 'react';
import { useProfile } from '@hooks/profile/useProfile';
import ProfileView from '@components/ui/profile/ProfileView';
import {View} from "react-native";
import MainBottomNav from "@components/common/MainButtonNav";

export default function ProfileScreen() {
    const profileLogic = useProfile();

    return (
        <View style={{ flex: 1 }}>
            <ProfileView {...profileLogic} />
            <MainBottomNav currentTab="profile" />
        </View>
    );
}
