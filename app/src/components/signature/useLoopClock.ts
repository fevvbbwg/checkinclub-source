import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

/**
 * 화면이 보일 때만 흐르는 초 단위 시계. UI 스레드에서만 값이 바뀐다.
 * 동작 줄이기를 켰거나 화면을 떠나면 멈춰서 배터리를 쓰지 않는다.
 */
/** 이 화면이 지금 보이는지. 앱의 라우터 문맥을 그대로 쓴다 */
export function useScreenFocused() {
    const [focused, setFocused] = useState(true);
    useFocusEffect(useCallback(() => {
        setFocused(true);
        return () => setFocused(false);
    }, []));
    return focused;
}

export function useLoopClock(enabled = true, start = 1.3) {
    const t = useSharedValue(start);
    const reduced = useReducedMotion();
    const focused = useScreenFocused();
    const frame = useFrameCallback((f) => {
        // 프레임이 밀려도 한 번에 크게 건너뛰지 않게
        const dt = Math.min(f.timeSincePreviousFrame ?? 16, 50) / 1000;
        t.value += dt;
    }, false);

    useEffect(() => {
        frame.setActive(enabled && focused && !reduced);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, focused, reduced]);

    return t;
}
