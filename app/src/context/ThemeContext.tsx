import React, {
    createContext, useContext, useEffect, useMemo, useState,
    ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { storage } from '@utils/storage';
import { setDarkPalette } from '@/constants/colorRemap';
import {
    ColorsLight, ColorsDark, AppColors,
    Spacing, Typography, Radius, Layout,
    getShadows, RacingTheme,
} from '@/constants/theme';

interface Theme {
    colors: AppColors;
    spacing: typeof Spacing;
    typography: typeof Typography;
    radius: typeof Radius;
    shadows: ReturnType<typeof getShadows>;
    layout: typeof Layout;
    racing: typeof RacingTheme;
    isDark: boolean;
}

interface ThemeContextType {
    theme: Theme;
    isDark: boolean;
    toggleTheme: () => void;
    setDark: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const system = useColorScheme();
    const [override, setOverride] = useState<boolean | null>(null);
    const isDark = override ?? system === 'dark';
    const colors = isDark ? ColorsDark : ColorsLight;

    setDarkPalette(isDark);

    useEffect(() => {
        (async () => {
            try {
                const saved = await storage.getItem?.('themeDark');
                if (saved === 'true') setOverride(true);
                else if (saved === 'false') setOverride(false);
            } catch {}
        })();
    }, []);

    const theme: Theme = useMemo(() => ({
        colors,
        spacing: Spacing,
        typography: Typography,
        radius: Radius,
        shadows: getShadows(colors),
        layout: Layout,
        racing: RacingTheme,
        isDark,
    }), [colors, isDark]);

    const setDark = (dark: boolean) => {
        setOverride(dark);
        try { storage.setItem?.('themeDark', String(dark)); } catch {}
    };
    const toggleTheme = () => setDark(!isDark);

    return (
        <ThemeContext.Provider value={{ theme, isDark, toggleTheme, setDark }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error('useTheme 는 반드시  ThemeProvider와 사용되어야 합니다.');
    return ctx;
}

export function useColors() {
    return useTheme().theme.colors;
}
