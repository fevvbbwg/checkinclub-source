import React from 'react';
import { StyleProp, StyleSheet, TextStyle, View } from 'react-native';
import Animated, { withDelay, withTiming } from 'react-native-reanimated';
import { Ease } from '@/constants/v4';

/**
 * AI 가 지금 말하는 것처럼 단어가 하나씩 떠오른다.
 * 흐림에서 또렷해지는 대신 살짝 아래에서 올라오며 밝아진다 — RN 에선 글자 블러가 비싸다.
 */
export default function StreamText({
    text,
    style,
    boldStyle,
    delay = 0,
    step = 45,
    maxDuration = 1600,
}: {
    text: string;
    style?: StyleProp<TextStyle>;
    /** **굵게** 로 감싼 구간에 덧씌울 스타일 */
    boldStyle?: StyleProp<TextStyle>;
    delay?: number;
    step?: number;
    /** 글이 길어도 이 시간 안에 다 떠오른다 — 읽기를 기다리게 하면 안 된다 */
    maxDuration?: number;
}) {
    const lines = parse(text);
    const count = lines.reduce((s, l) => s + l.length, 0);
    const gap = Math.min(step, maxDuration / Math.max(count, 1));
    let n = 0;

    return (
        <View>
            {lines.map((words, li) => (
                <View key={li} style={styles.line}>
                    {words.map((w, wi) => {
                        const i = n++;
                        return (
                            <Animated.Text
                                key={`${li}-${wi}`}
                                entering={wordIn(delay + i * gap)}
                                style={[style, w.bold && [styles.bold, boldStyle]]}
                            >
                                {w.text}{wi < words.length - 1 && !words[wi + 1].glue ? ' ' : ''}
                            </Animated.Text>
                        );
                    })}
                    {words.length === 0 && <Animated.Text style={style}> </Animated.Text>}
                </View>
            ))}
        </View>
    );
}

/** 줄 → 단어. AI 답변에 섞여 오는 **굵게** 표시는 기호를 지우고 굵기로 바꾼다 */
function parse(text: string) {
    let bold = false;
    return text.split('\n').map((line) => {
        const out: { text: string; bold: boolean; glue: boolean }[] = [];
        line.split('**').forEach((seg, si) => {
            if (si > 0) bold = !bold;
            // '**피트인**해서' 처럼 표시가 단어 한가운데 걸리면 띄어 쓰지 않고 붙인다
            const prevEndsWord = si > 0 && out.length > 0 && !line.split('**')[si - 1].endsWith(' ');
            seg.split(' ').forEach((w, wi) => {
                if (!w) return;
                out.push({ text: w, bold, glue: wi === 0 && prevEndsWord && !seg.startsWith(' ') });
            });
        });
        return out;
    });
}

function wordIn(delay: number) {
    return () => {
        'worklet';
        return {
            initialValues: { opacity: 0, transform: [{ translateY: 6 }] },
            animations: {
                opacity: withDelay(delay, withTiming(1, { duration: 320, easing: Ease.out })),
                transform: [{ translateY: withDelay(delay, withTiming(0, { duration: 420, easing: Ease.out })) }],
            },
        };
    };
}

const styles = StyleSheet.create({
    line: { flexDirection: 'row', flexWrap: 'wrap' },
    bold: { fontFamily: 'WantedSans-SemiBold' },
});
