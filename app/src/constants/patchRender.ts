import * as React from 'react';
import { isDarkPalette, remapColorValue, remapStyle } from './colorRemap';

/** 스타일 밖에서 색을 받는 속성 — 아이콘 color, SVG 칠, 유리 물듦 */
const COLOR_PROPS = ['color', 'tintColor', 'fill', 'stroke', 'stopColor', 'placeholderTextColor', 'tint'];

function patchProps(props: any) {
    if (!props || typeof props !== 'object') return props;

    const style = props.style;
    const next = remapStyle(style);
    let out: any = next === style ? null : { ...props, style: next };

    if (isDarkPalette()) {
        for (let i = 0; i < COLOR_PROPS.length; i += 1) {
            const key = COLOR_PROPS[i];
            const value = props[key];
            if (typeof value !== 'string') continue;
            // 블러 · 유리의 밝기 설정은 이름으로 온다
            const mapped = value === 'light' && (key === 'tint') ? 'dark' : remapColorValue(value);
            if (mapped !== value) {
                if (!out) out = { ...props };
                out[key] = mapped;
            }
        }
        if (props.colorScheme === 'light') {
            if (!out) out = { ...props };
            out.colorScheme = 'dark';
        }
    }

    return out || props;
}

function wrap(fn: any) {
    return function patched(this: any, type: any, props: any, ...rest: any[]) {
        return fn.call(this, type, patchProps(props), ...rest);
    };
}

function patchModule(mod: any, keys: string[]) {
    if (!mod || mod.__ccStylePatched) return;
    keys.forEach((key) => {
        if (typeof mod[key] === 'function') {
            try { mod[key] = wrap(mod[key]); } catch {}
        }
    });
    try { mod.__ccStylePatched = true; } catch {}
}

try { patchModule(require('react/jsx-runtime'), ['jsx', 'jsxs']); } catch {}
try { patchModule(require('react/jsx-dev-runtime'), ['jsxDEV']); } catch {}
patchModule(React as any, ['createElement']);

export {};
