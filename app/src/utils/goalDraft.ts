import { storage } from './storage';

const KEY = 'goal_draft';

/** 온보딩에서 고른 답. 로그인 뒤 첫 목표를 만들 때 미리 채워 준다 */
export interface GoalDraft {
    category: string;
    availableTime: string;
}

export const goalDraft = {
    async load(): Promise<GoalDraft | null> {
        try {
            const raw = await storage.getItem(KEY);
            return raw ? (JSON.parse(raw) as GoalDraft) : null;
        } catch {
            return null;
        }
    },
    async save(draft: GoalDraft): Promise<void> {
        await storage.setItem(KEY, JSON.stringify(draft)).catch(() => {});
    },
    async clear(): Promise<void> {
        await storage.removeItem(KEY).catch(() => {});
    },
};

/** 카테고리별 목표 문장 예시. 숫자와 기한이 들어간 문장을 보여 줘야 첫 입력부터 구체적으로 쓴다 */
export const GOAL_EXAMPLES: Record<string, string[]> = {
    건강: ['3개월 안에 5kg 감량하기', '매일 30분 걷기', '10km 마라톤 완주하기'],
    공부: ['토익 800점 넘기기', '하루 30쪽씩 전공서 읽기', '자격증 시험 합격하기'],
    개발: ['사이드 프로젝트 출시하기', '알고리즘 100문제 풀기', '포트폴리오 완성하기'],
    습관: ['매일 7시에 일어나기', '한 달에 책 2권 읽기', '하루 1번 일기 쓰기'],
};

export const DEFAULT_EXAMPLES = ['3개월 안에 5kg 감량하기', '토익 800점 넘기기', '매일 7시에 일어나기'];
