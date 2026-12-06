import { API_BASE_URL } from '@/services/api';
const BASE = API_BASE_URL;

// 스토리지(MinIO) 포트. 체크인 사진 URL이 절대경로로 저장되면서
// 업로드 당시의 랜 IP가 그대로 박히기 때문에, 지금 환경의 호스트로 갈아끼운다.
const STORAGE_PORT = process.env.EXPO_PUBLIC_STORAGE_PORT || '9000';

const ABSOLUTE = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/;

function apiHost(): string | null {
    const m = BASE.match(ABSOLUTE);
    return m ? m[2] : null;
}

export function resolveImageUrl(path?: string | null) {
    if (!path) return '';

    const m = path.match(ABSOLUTE);
    if (m) {
        const [, proto, host, port, rest] = m;
        const current = apiHost();
        if (port === STORAGE_PORT && current && host !== current) {
            return `${proto}://${current}:${port}${rest ?? ''}`;
        }
        return path;
    }

    return `${BASE}${path}`;
}
