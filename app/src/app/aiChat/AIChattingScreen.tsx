import {Text, View} from "react-native";
import MainBottomNav from "@components/common/MainButtonNav";
import React from "react";
import AIChattingContainer from "@components/ui/aichat/AIChattingContainer";


const AIChattingScreen = () => {
    return (
        <View style={{ flex: 1 }}>
            <AIChattingContainer />
            <MainBottomNav currentTab="ai" />
        </View>
    )
}

export default AIChattingScreen;
