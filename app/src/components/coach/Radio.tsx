import React from 'react';
import { StyleSheet, View } from 'react-native';
import { V4 } from '@/constants/v4';

/** 목록에서 하나만 고르는 동그라미 */
export default function Radio({ on }: { on: boolean }) {
    return <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.dot} />}</View>;
}

const styles = StyleSheet.create({
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: V4.ink4, alignItems: 'center', justifyContent: 'center' },
    radioOn: { borderColor: V4.red },
    dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: V4.red },
});
