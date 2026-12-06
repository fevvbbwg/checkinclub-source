/**
 * 다크 모드. 화면 코드는 라이트 토큰(V4)만 쓰고, 그려지는 순간 이 표로 다크 색을 끼워 넣는다.
 * 토큰 값마다 짝이 하나라서 글자 · 바탕 구분 없이 같은 표를 쓴다 —
 * 먹색 알약은 다크에서 밝은 알약이 되고, 그 위 글자(V4.bg)는 어두워져서 대비가 그대로 유지된다.
 *
 * 빨강은 바꾸지 않는다. 빨강 위 흰 글자(V4.onRed, #FFFFFF)도 그대로 — 바탕 흰색(#FEFEFE)과 값이 다르다.
 *
 * 다크 쪽 값은 절대 표의 왼쪽(라이트 값)과 겹치면 안 된다. 같은 스타일이 안쪽 요소(Text → 네이티브 텍스트)로
 * 넘어가며 한 번 더 이 표를 지나가는데, 겹치면 두 번 바뀌어 엉뚱한 색이 된다.
 */
let darkActive = false;
let cache = new WeakMap<object, any>();

export function setDarkPalette(next: boolean) {
    if (darkActive !== next) {
        darkActive = next;
        cache = new WeakMap();
    }
}

export function isDarkPalette() {
    return darkActive;
}

const MAP: Record<string, string> = {
    // 바탕 · 면 · 선
    '#FEFEFE': '#18181B',
    '#F6F4F8': '#0B0B0D',
    '#F5F5F7': '#232327',
    '#EDEDF0': '#2E2E33',
    '#ECECEF': '#2A2A2F',
    // 연한 빨강 면은 어두운 바탕 위에서 빨강을 얇게 깐 막으로
    '#FFF0F1': 'rgba(255, 77, 94, 0.16)',
    '#FFE3E6': 'rgba(255, 77, 94, 0.28)',
    // 글자 단계
    '#111114': '#F4F4F6',
    '#3C3C43': '#D1D1D6',
    '#8A8A93': '#8E8E96',
    '#B8B8C0': '#5C5C64',
    // 테두리 · 막
    'rgba(0,0,0,0.08)': 'rgba(250,250,252,0.10)',
    'rgba(0,0,0,0.06)': 'rgba(250,250,252,0.08)',
};

const WHITE_RGBA = /^rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([0-9.]+)\s*\)$/;

function conv(value: string): string {
    const hit = MAP[value] || MAP[value.toUpperCase()];
    if (hit) return hit;
    // 반투명 흰 막(유리 대체 · 아이콘 버튼 바탕)은 같은 농도의 어두운 막으로
    const m = WHITE_RGBA.exec(value);
    if (m) return `rgba(28, 28, 31, ${m[1]})`;
    return value;
}

const STYLE_KEYS = [
    'color',
    'tintColor',
    'textDecorationColor',
    'backgroundColor',
    'borderColor',
    'borderTopColor',
    'borderBottomColor',
    'borderLeftColor',
    'borderRightColor',
    'borderStartColor',
    'borderEndColor',
    'shadowColor',
];

function remapObject(style: any) {
    let out: any = null;
    for (let i = 0; i < STYLE_KEYS.length; i += 1) {
        const key = STYLE_KEYS[i];
        const value = style[key];
        if (typeof value !== 'string') continue;
        const next = conv(value);
        if (next !== value) {
            if (!out) out = { ...style };
            out[key] = next;
        }
    }
    return out || style;
}

export function remapStyle(style: any): any {
    if (!darkActive || !style || typeof style !== 'object') return style;

    const cached = cache.get(style);
    if (cached !== undefined) return cached;

    let result: any = style;
    if (Array.isArray(style)) {
        let changed = false;
        const next = style.map((entry) => {
            const mapped = remapStyle(entry);
            if (mapped !== entry) changed = true;
            return mapped;
        });
        result = changed ? next : style;
    } else {
        result = remapObject(style);
    }

    cache.set(style, result);
    return result;
}

export function remapColorValue(value?: string | null, _surface = false) {
    if (!darkActive || typeof value !== 'string') return value;
    return conv(value);
}
