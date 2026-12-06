import React from 'react';
import { useFindCrew } from '@hooks/crew/useFindCrew';
import CrewSearchView from '@components/ui/crew/CrewSearchView';

export default function SearchCrewScreen() {
    const crewLogic = useFindCrew();
    return <CrewSearchView {...crewLogic} />;
}
