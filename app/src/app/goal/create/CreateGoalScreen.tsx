import React from 'react';
import { useCreateGoal } from '@/hooks/goal/useCreateGoal';
import CreateGoalView from '@/components/ui/goal/CreateGoalView';

export default function CreateGoalScreen() {
    const goalLogic = useCreateGoal();
    return <CreateGoalView {...goalLogic} />;
}