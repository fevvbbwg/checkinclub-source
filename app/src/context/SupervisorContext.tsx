import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { storage } from '@utils/storage';
import { DEFAULT_SUPERVISOR, SupervisorConfig } from '@components/supervisor/config';
import { SHAPES } from '@components/supervisor/shapes';

const KEY = 'supervisor.v1';

interface SupervisorContextType {
    supervisor: SupervisorConfig;
    /** 처음 꾸민 적이 있는지 — 없으면 기본 감독관을 보여주고 꾸미기를 권한다 */
    customized: boolean;
    save: (next: SupervisorConfig) => Promise<void>;
}

const SupervisorContext = createContext<SupervisorContextType | null>(null);

/** 저장된 값이 옛 버전이거나 깨져 있어도 기본값 위에 덮어 살린다 */
function sanitize(raw: any): SupervisorConfig {
    const merged = { ...DEFAULT_SUPERVISOR, ...(raw ?? {}) } as SupervisorConfig;
    if (!SHAPES[merged.shape]) merged.shape = DEFAULT_SUPERVISOR.shape;
    if (!/^#[0-9a-fA-F]{6}$/.test(merged.color)) merged.color = DEFAULT_SUPERVISOR.color;
    merged.name = String(merged.name ?? '').slice(0, 8) || DEFAULT_SUPERVISOR.name;
    return merged;
}

export function SupervisorProvider({ children }: { children: ReactNode }) {
    const [supervisor, setSupervisor] = useState<SupervisorConfig>(DEFAULT_SUPERVISOR);
    const [customized, setCustomized] = useState(false);

    useEffect(() => {
        storage.getItem(KEY)
            .then((v) => {
                if (!v) return;
                setSupervisor(sanitize(JSON.parse(v)));
                setCustomized(true);
            })
            .catch(() => {});
    }, []);

    const save = useCallback(async (next: SupervisorConfig) => {
        const clean = sanitize(next);
        setSupervisor(clean);
        setCustomized(true);
        await storage.setItem(KEY, JSON.stringify(clean));
    }, []);

    const value = useMemo(() => ({ supervisor, customized, save }), [supervisor, customized, save]);
    return <SupervisorContext.Provider value={value}>{children}</SupervisorContext.Provider>;
}

export function useSupervisor() {
    const ctx = useContext(SupervisorContext);
    if (!ctx) {
        // 감싸지 않은 곳(테스트 · 미리보기)에서도 터지지 않게 기본 감독관을 돌려준다
        return { supervisor: DEFAULT_SUPERVISOR, customized: false, save: async () => {} } as SupervisorContextType;
    }
    return ctx;
}
