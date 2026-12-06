import { useEffect, useState } from 'react';
import homeService from '@services/HomeService';

/** 내 차 레벨. 홈에서 받아 둔 값이 있으면 그걸 쓰고, 없을 때만 홈을 한 번 읽는다 */
export function useVehicleLevel(enabled = true) {
    const [level, setLevel] = useState<number | undefined>(homeService.peek()?.vehicleLevel);

    useEffect(() => {
        if (!enabled || level != null) return;
        let alive = true;
        homeService.getDashboard()
            .then((d) => { if (alive) setLevel(d.vehicleLevel); })
            .catch(() => {});
        return () => { alive = false; };
    }, [enabled, level]);

    return level;
}
