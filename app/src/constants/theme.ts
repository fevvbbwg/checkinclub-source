import { Platform } from 'react-native';

export interface AppColors {
    primary: string;
    primaryDark: string;
    primaryGlow: string;
    primaryBorder: string;
    bg100: string;
    bg200: string;
    bg300: string;
    bg400: string;
    bg500: string;
    border100: string;
    border200: string;
    border300: string;
    text100: string;
    text200: string;
    text300: string;
    text400: string;
    text500: string;
    success: string;
    successBg: string;
    successBorder: string;
    warning: string;
    warningBg: string;
    warningBorder: string;
    info: string;
    infoBg: string;
    infoBorder: string;
    danger: string;
    dangerBg: string;
    dangerBorder: string;
    gaugeTrack: string;
    gaugeFill: string;
    overlay: string;
    overlayLight: string;
}

export const ColorsLight: AppColors = {
    primary: '#E8192C',
    primaryDark: '#C10F20',
    primaryGlow: 'rgba(232, 25, 44, 0.10)',
    primaryBorder: 'rgba(232, 25, 44, 0.26)',
    bg100: '#EFF2F9',
    bg200: '#E4E9F5',
    bg300: '#FFFFFF',
    bg400: '#F5F7FC',
    bg500: '#F5F7FC',
    border100: '#E5EAF3',
    border200: '#E5EAF3',
    border300: '#D5DDEC',
    text100: '#101B36',
    text200: '#3D4A68',
    text300: '#6B7897',
    text400: '#6B7897',
    text500: '#9AA5BD',
    success: '#18A65B',
    successBg: '#E6F7EE',
    successBorder: 'rgba(24, 166, 91, 0.24)',
    warning: '#E5860B',
    warningBg: '#FFF4E2',
    warningBorder: 'rgba(229, 134, 11, 0.24)',
    info: '#2B4FA8',
    infoBg: '#E8EEFB',
    infoBorder: 'rgba(43, 79, 168, 0.24)',
    danger: '#E8192C',
    dangerBg: '#FFECEE',
    dangerBorder: 'rgba(232, 25, 44, 0.24)',
    gaugeTrack: '#E4E9F5',
    gaugeFill: '#E8192C',
    overlay: 'rgba(16, 27, 54, 0.44)',
    overlayLight: 'rgba(16, 27, 54, 0.18)',
};

// 라이트와 같은 색조(웜 뉴트럴 + 브랜드 레드/블루), 명도만 내린 값
export const ColorsDark: AppColors = {
    primary: '#FF3D50',
    primaryDark: '#C10F20',
    primaryGlow: 'rgba(255, 61, 80, 0.16)',
    primaryBorder: 'rgba(255, 61, 80, 0.32)',
    bg100: '#0E1424',
    bg200: '#141C30',
    bg300: '#1A2136',
    bg400: '#212A42',
    bg500: '#212A42',
    border100: '#2A3350',
    border200: '#2A3350',
    border300: '#38436414',
    text100: '#EEF2FB',
    text200: '#C2CBDF',
    text300: '#94A0BC',
    text400: '#8390B0',
    text500: '#66718C',
    success: '#3ED47E',
    successBg: 'rgba(62, 212, 126, 0.14)',
    successBorder: 'rgba(62, 212, 126, 0.30)',
    warning: '#F5A93D',
    warningBg: 'rgba(245, 169, 61, 0.14)',
    warningBorder: 'rgba(245, 169, 61, 0.30)',
    info: '#7BA5F2',
    infoBg: 'rgba(123, 165, 242, 0.14)',
    infoBorder: 'rgba(123, 165, 242, 0.30)',
    danger: '#FF3D50',
    dangerBg: 'rgba(255, 61, 80, 0.14)',
    dangerBorder: 'rgba(255, 61, 80, 0.30)',
    gaugeTrack: '#232C46',
    gaugeFill: '#FF3D50',
    overlay: 'rgba(4, 8, 18, 0.62)',
    overlayLight: 'rgba(4, 8, 18, 0.32)',
};
export const Spacing = {
    xs: 4, sm: 8, md: 12, lg: 16,
    xl: 20, xxl: 24, xxxl: 32, huge: 48,
} as const;

export const Typography = {
    // 전부 픽셀 (docs/design/design_v3.md 4장)
    h1: { fontSize: 24, lineHeight: 32, fontWeight: '400' as const, letterSpacing: -1, fontFamily: 'Mona' },
    h2: { fontSize: 18, lineHeight: 26, fontWeight: '400' as const, letterSpacing: -0.4, fontFamily: 'Mona' },
    h3: { fontSize: 18, lineHeight: 26, fontWeight: '400' as const, letterSpacing: -0.4, fontFamily: 'Mona' },
    h4: { fontSize: 18, lineHeight: 26, fontWeight: '400' as const, letterSpacing: -0.4, fontFamily: 'Mona' },
    h5: { fontSize: 12, lineHeight: 18, fontWeight: '400' as const, fontFamily: 'Mona' },
    h6: { fontSize: 12, lineHeight: 18, fontWeight: '400' as const, fontFamily: 'Mona' },
    body: { fontSize: 12, fontWeight: '400' as const, lineHeight: 18, fontFamily: 'Mona' },
    bodyS: { fontSize: 12, fontWeight: '400' as const, lineHeight: 18, fontFamily: 'Mona' },
    caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 18, fontFamily: 'Mona' },
    label: { fontSize: 12, lineHeight: 18, fontWeight: '400' as const, letterSpacing: 0.4, fontFamily: 'Mona' },
} as const;

export const Radius = {
    xs: 6, sm: 8, md: 12, lg: 14,
    xl: 18, xxl: 18, hero: 24, full: 999,
} as const;

export const Glass = {
    hero: {
        backgroundColor: 'rgba(255, 255, 255, 0.72)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.90)',
        borderRadius: 24,
    },
    panel: {
        backgroundColor: 'rgba(255, 255, 255, 0.68)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.88)',
        borderRadius: 18,
    },
    tile: {
        backgroundColor: 'rgba(255, 255, 255, 0.62)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.84)',
        borderRadius: 14,
    },
    nav: {
        backgroundColor: 'rgba(255, 255, 255, 0.72)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.90)',
    },
    divider: '#E5EAF3',
} as const;

const SOFT_SHADOW = '#13285F';
const SOFT_SHADOW_DARK = '#01040C';
export const getShadows = (colors: AppColors) => {
    const soft = colors.bg100 === ColorsDark.bg100 ? SOFT_SHADOW_DARK : SOFT_SHADOW;
    return ({
    red: Platform.select({
        ios: {
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.3,
            shadowRadius: 14,
        },
        android: { elevation: 5 },
    }),
    redStrong: Platform.select({
        ios: {
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.4,
            shadowRadius: 18,
        },
        android: { elevation: 8 },
    }),
    card: Platform.select({
        ios: {
            shadowColor: soft,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.14,
            shadowRadius: 32,
        },
        android: { elevation: 3 },
    }),
    modal: Platform.select({
        ios: {
            shadowColor: soft,
            shadowOffset: { width: 0, height: -6 },
            shadowOpacity: 0.18,
            shadowRadius: 24,
        },
        android: { elevation: 12 },
    }),
    });
};

export const Layout = {
    screenPaddingH: Spacing.xl,
    cardPadding: Spacing.xxl,
    bottomTabHeight: Platform.select({ ios: 50, android: 80 }) ?? 0,
    maxContentWidth: 800,
} as const;

export const RacingTheme = {
    goalTypeColors: {
        TYPE_A: { color: '#2B4FA8', bg: '#E8EEFB', label: '수치 도달형' },
        TYPE_B: { color: '#127A46', bg: '#E3F6EC', label: '누적 산출형' },
        TYPE_C: { color: '#B36A04', bg: '#FFF3E0', label: '프로젝트형' },
        TYPE_D: { color: '#C10F20', bg: '#FFECEE', label: '습관 지속형' },
    },
    difficultyColors: {
        1: '#18A65B', 2: '#2B4FA8', 3: '#E5860B',
        4: '#E8192C', 5: '#C10F20',
    },
    energyColor: (energy: number) => {
        if (energy >= 70) return '#18A65B';
        if (energy >= 40) return '#E5860B';
        return '#E8192C';
    },
} as const;
