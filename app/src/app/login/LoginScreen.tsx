import React from 'react';
import { StyleSheet, View } from 'react-native';
import AppLoadingScreen from '@components/common/AppLoadingScreen';
import { useLogin } from '@hooks/login/useLogin';
import LoginForm from '@components/ui/login/LoginForm';
import AuthScaffold from '@components/ui/auth/AuthScaffold';

export default function LoginScreen() {
    const login = useLogin();

    return (
        <View style={styles.root}>
            <AuthScaffold logoHero subtitle="AI 감독관이 목표 달성까지 함께 달려요!">
                <LoginForm {...login} onSubmit={login.handleLogin} />
            </AuthScaffold>

            {login.transitioning && (
                <View style={StyleSheet.absoluteFill}>
                    <AppLoadingScreen />
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
});
