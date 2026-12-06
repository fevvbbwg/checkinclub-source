import React from 'react';
import { View } from 'react-native';
import CrewPreviewView from '@components/ui/crew/CrewPreviewView2';
import { useCrewPreview } from '@hooks/crew/useCrewPreview';

export default function CrewPreviewScreen() {
    const previewLogic = useCrewPreview();

    return (
        <View style={{ flex: 1 }}>
            <CrewPreviewView {...previewLogic} />
        </View>
    );
}
