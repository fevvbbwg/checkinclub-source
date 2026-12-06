import React from 'react';
import { useCrewJoin } from '@hooks/crew/useCrewJoin';
import CrewJoinForm from '@components/ui/crew/CrewJoinForm';

export default function CrewJoinScreen() {
    const joinLogic = useCrewJoin();

    return (
        <CrewJoinForm {...joinLogic} />
    );
}
