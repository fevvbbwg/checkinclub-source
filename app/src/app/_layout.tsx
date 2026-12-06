import '@/constants/patchRender';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import { SupervisorProvider } from "@/context/SupervisorContext";
import { V4 } from '@/constants/v4';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        'Mona': require('../../assets/font/mona/Mona12TextKR.ttf'),
        'WantedSans': require('../../assets/font/wanted/WantedSans-Regular.ttf'),
        'WantedSans-Medium': require('../../assets/font/wanted/WantedSans-Medium.ttf'),
        'WantedSans-SemiBold': require('../../assets/font/wanted/WantedSans-SemiBold.ttf'),
        'WantedSans-Bold': require('../../assets/font/wanted/WantedSans-Bold.ttf'),
    });

    // 글꼴이 오기 전에 그리면 시스템 글꼴 폭으로 잡힌 글자가 원티드 산스로 바뀌며 끝이 잘린다
    if (!fontsLoaded && !fontError) return null;

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider>
                <SupervisorProvider>
                    <RootStack />
                </SupervisorProvider>
            </ThemeProvider>
        </GestureHandlerRootView>
    );
}

// 테마가 바뀌면 이 컴포넌트가 다시 렌더되면서 화면 트리 전체가 새 팔레트로 다시 그려진다.
function RootStack() {
    const { isDark } = useTheme();

    return (
        // v4 는 회보라 바탕 위에 화면마다 자기 빛(Aura)을 얹는다 — 전역 그라디언트는 깔지 않는다
        <View style={{ flex: 1, backgroundColor: isDark ? '#0E0E10' : V4.bg }}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Stack
                key={isDark ? 'dark' : 'light'}
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: 'transparent' },
                }}
            >
                {/* 책장에서 책을 펼쳐 들어올 때는 책 장면이 전환을 대신한다 */}
                <Stack.Screen
                    name="report/[reportId]"
                    options={({ route }) => ({
                        ...((route.params as { from?: string } | undefined)?.from === 'book'
                            ? { animation: 'fade' as const, animationDuration: 220 }
                            : {}),
                    })}
                />
            </Stack>
        </View>
    );
}
