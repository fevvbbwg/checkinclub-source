import React from 'react';
import { useCreateCrew } from '@hooks/crew/useCreateCrew';
import CreateCrewForm from '@components/ui/crew/CreateCrewForm';

export default function CreateCrewScreen() {

    const createCrewLogic = useCreateCrew();

    return (

        <CreateCrewForm {...createCrewLogic} />
    );
}
