import { View } from "react-native";
import MainBottomNav from "@components/common/MainButtonNav";
import React from "react";
import DashboardContainer from "@components/ui/dashboard/DashboardContainer";
import { useDashboard } from "@hooks/dashboard/useDashboard";


const DashboardScreen = () => {
    const dashboardLogic = useDashboard();
    return (
        <View style={{ flex: 1 }}>
            <DashboardContainer {...dashboardLogic} />
            <MainBottomNav currentTab="dashboard" />
        </View>
    );
};

export default DashboardScreen;
