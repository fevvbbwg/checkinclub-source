import React, { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GoalResultStep from '@components/ui/goal/steps/GoalResultStep2';
import Aura from '@components/v4/Aura';
import IconButton from '@components/v4/IconButton';
import RedesignLoading from './RedesignLoading';
import { CandidateGroup } from '@/types/goal';
import actionService from '@services/ActionService';
import { L4, T, V4 } from '@/constants/v4';

interface Props {
    visible: boolean;
    goalId: number;
    goalTitle?: string;
    onClose: () => void;
    onSuccess?: () => void;
}

export default function GoalRedesignModal({ visible, goalId, goalTitle, onClose, onSuccess }: Props) {
    const insets = useSafeAreaInsets();
    const [candidates, setCandidates] = useState<CandidateGroup[]>([]);
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        if (!goalId) return;
        setLoading(true);
        try {
            let c = await actionService.getCandidates(goalId);
            if (!c || c.length === 0) c = await actionService.generateCandidates(goalId);
            setCandidates(Array.isArray(c) ? c : []);
        } catch {
            try {
                setCandidates(await actionService.generateCandidates(goalId));
            } catch {
                setCandidates([]);
            }
        } finally {
            setLoading(false);
        }
    }, [goalId]);

    useEffect(() => {
        if (visible) load();
    }, [visible, load]);

    const regenerate = async () => {
        setLoading(true);
        try {
            setCandidates(await actionService.generateCandidates(goalId));
        } catch {
        } finally {
            setLoading(false);
        }
    };

    const select = async (candidateGroupId: number) => {
        await actionService.selectCandidates(goalId, candidateGroupId);
        onSuccess?.();
        onClose();
    };

    const complete = () => {
        onSuccess?.();
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
            <View style={styles.root}>
                <Aura height={insets.top + 300} />
                {loading && candidates.length === 0 && <RedesignLoading />}

                <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                    <IconButton icon="close" onPress={onClose} />
                    <Text style={[styles.barTitle, loading && candidates.length === 0 && styles.barTitleLight]}>AI 코스 재설계</Text>
                    <View style={styles.iconSlot} />
                </View>

                {loading && candidates.length === 0 ? null : (
                    <ScrollView
                        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
                        showsVerticalScrollIndicator={false}
                    >
                        <GoalResultStep
                            goal={{ goalId }}
                            candidates={candidates}
                            loadingCandidates={loading}
                            handleSelectCandidates={select}
                            handleRegenerate={regenerate}
                            handleBack={onClose}
                            userContext={goalTitle ? `목표: ${goalTitle}` : ''}
                            onComplete={complete}
                        />
                    </ScrollView>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },

    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, zIndex: 30 },
    iconSlot: { width: 40 },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, color: V4.ink },
    barTitleLight: { color: V4.onRed },

    scroll: { paddingHorizontal: L4.pad, paddingTop: 8 },

});
